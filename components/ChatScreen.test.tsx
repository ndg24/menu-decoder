// @vitest-environment jsdom
//
// NOTE: This file asserts today's blocking request/response behavior
// (fetch -> res.json() -> render). The streaming-responses branch replaces
// ChatScreen's fetch handling with an SSE reader, so these fetch-mock
// assertions will need to be rewritten there (see plan for that branch).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { User } from 'firebase/auth';
import ChatScreen from './ChatScreen';

const { compressImageMock, signOutMock } = vi.hoisted(() => ({
  compressImageMock: vi.fn(),
  signOutMock: vi.fn(),
}));

vi.mock('@/lib/firebase-client', () => ({ auth: {} }));
vi.mock('firebase/auth', () => ({ signOut: signOutMock }));
vi.mock('@/lib/image-compress', () => ({ compressImage: compressImageMock }));

function makeUser(token = 'test-token'): User {
  return { getIdToken: vi.fn().mockResolvedValue(token) } as unknown as User;
}

async function renderReady() {
  render(<ChatScreen user={makeUser()} />);
  await waitFor(() => expect(screen.getByTestId('chat-empty-state')).toBeInTheDocument());
}

function jsonResponse(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

describe('ChatScreen', () => {
  beforeEach(() => {
    compressImageMock.mockReset();
    signOutMock.mockReset();
    vi.stubGlobal('fetch', vi.fn());
  });

  it('shows the empty-state placeholder before any message is sent', async () => {
    await renderReady();
    expect(screen.getByTestId('chat-empty-state')).toHaveTextContent('Take a photo of a menu');
  });

  it('sends the Authorization header using the token from user.getIdToken()', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      jsonResponse(200, { name: 'Miso', description: 'd', similar_to: [], flavor_tags: [], image_url: '' })
    );
    await renderReady();

    fireEvent.change(screen.getByTestId('input-bar-textarea'), { target: { value: 'what is miso?' } });
    fireEvent.click(screen.getByTestId('input-bar-send-button'));

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    const [, init] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(init.headers.Authorization).toBe('Bearer test-token');
  });

  it('text-send happy path: user bubble, typing indicator, then a single-dish ai bubble', async () => {
    let resolveFetch: (v: unknown) => void = () => {};
    (fetch as ReturnType<typeof vi.fn>).mockReturnValue(new Promise((resolve) => { resolveFetch = resolve; }));
    await renderReady();

    fireEvent.change(screen.getByTestId('input-bar-textarea'), { target: { value: 'what is miso?' } });
    fireEvent.click(screen.getByTestId('input-bar-send-button'));

    expect(await screen.findByText('what is miso?')).toBeInTheDocument();
    expect(screen.getByTestId('typing-indicator')).toBeInTheDocument();

    resolveFetch(jsonResponse(200, { name: 'Miso', description: 'Fermented soybean paste.', similar_to: ['soy sauce'], flavor_tags: ['umami'], image_url: '' }));

    expect(await screen.findByTestId('dish-card')).toBeInTheDocument();
    expect(screen.getByText('Miso')).toBeInTheDocument();
    expect(screen.queryByTestId('typing-indicator')).not.toBeInTheDocument();
  });

  it('image-send happy path: compresses the image, posts base64+mimeType, renders returned dishes', async () => {
    compressImageMock.mockResolvedValue({
      dataUrl: 'data:image/jpeg;base64,abc',
      base64: 'abc',
      mimeType: 'image/jpeg',
    });
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(
      jsonResponse(200, {
        dishes: [{ name: 'Pad Thai', description: 'd', similar_to: [], flavor_tags: [], image_url: '' }],
      })
    );
    await renderReady();

    const file = new File(['x'], 'menu.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByTestId('input-bar-file-input'), { target: { files: [file] } });

    expect(await screen.findByAltText('Menu photo')).toHaveAttribute('src', 'data:image/jpeg;base64,abc');
    expect(await screen.findByText('Pad Thai')).toBeInTheDocument();

    const [url, init] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe('/api/analyze-menu');
    expect(JSON.parse(init.body)).toEqual({ image: 'abc', mimeType: 'image/jpeg' });
  });

  it('shows a rate-limit error message on 429', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse(429, {}));
    await renderReady();

    fireEvent.change(screen.getByTestId('input-bar-textarea'), { target: { value: 'what is miso?' } });
    fireEvent.click(screen.getByTestId('input-bar-send-button'));

    expect(await screen.findByText("You've reached your daily limit. Come back tomorrow!")).toBeInTheDocument();
  });

  it('shows a food-guardrail error message on 400', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse(400, {}));
    await renderReady();

    fireEvent.change(screen.getByTestId('input-bar-textarea'), { target: { value: 'who is the president?' } });
    fireEvent.click(screen.getByTestId('input-bar-send-button'));

    expect(await screen.findByText('I can only help with food and menu questions!')).toBeInTheDocument();
  });

  it('shows a generic error message on 500', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse(500, {}));
    await renderReady();

    fireEvent.change(screen.getByTestId('input-bar-textarea'), { target: { value: 'what is miso?' } });
    fireEvent.click(screen.getByTestId('input-bar-send-button'));

    expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument();
  });

  it('shows the not_food_related copy when the API returns that error with a 200', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse(200, { error: 'not_food_related' }));
    await renderReady();

    fireEvent.change(screen.getByTestId('input-bar-textarea'), { target: { value: 'what is miso?' } });
    fireEvent.click(screen.getByTestId('input-bar-send-button'));

    expect(await screen.findByText('I can only help with food and menu questions!')).toBeInTheDocument();
  });

  it('shows the not_a_menu copy when analyze-menu returns that error', async () => {
    compressImageMock.mockResolvedValue({ dataUrl: 'data:image/jpeg;base64,abc', base64: 'abc', mimeType: 'image/jpeg' });
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse(200, { error: 'not_a_menu' }));
    await renderReady();

    const file = new File(['x'], 'menu.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByTestId('input-bar-file-input'), { target: { files: [file] } });

    expect(await screen.findByText("That doesn't look like a menu — want to try a clearer photo?")).toBeInTheDocument();
  });

  it('shows a connection error message when fetch throws', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('offline'));
    await renderReady();

    fireEvent.change(screen.getByTestId('input-bar-textarea'), { target: { value: 'what is miso?' } });
    fireEvent.click(screen.getByTestId('input-bar-send-button'));

    expect(await screen.findByText("Couldn't connect. Check your internet and try again.")).toBeInTheDocument();
  });

  it('shows an unreadable-image message and never calls fetch when compressImage rejects', async () => {
    compressImageMock.mockRejectedValue(new Error('bad image'));
    await renderReady();

    const file = new File(['x'], 'menu.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByTestId('input-bar-file-input'), { target: { files: [file] } });

    expect(await screen.findByText("Couldn't read that image. Try a different photo.")).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.queryByTestId('typing-indicator')).not.toBeInTheDocument();
  });
});
