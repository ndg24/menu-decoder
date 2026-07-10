// @vitest-environment jsdom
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

type SSEEvent = { event: string; data: unknown };

function sseFrame(evt: SSEEvent): Uint8Array {
  return new TextEncoder().encode(`event: ${evt.event}\ndata: ${JSON.stringify(evt.data)}\n\n`);
}

/** An SSE-shaped fetch Response whose frames are pushed on demand via .send()/.close(). */
function makeSSEResponse() {
  let controllerRef!: ReadableStreamDefaultController<Uint8Array>;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controllerRef = controller;
    },
  });
  return {
    response: { ok: true, status: 200, body: stream },
    send(evt: SSEEvent) {
      controllerRef.enqueue(sseFrame(evt));
    },
    close() {
      controllerRef.close();
    },
  };
}

function immediateSSEResponse(events: SSEEvent[]) {
  const { response, send, close } = makeSSEResponse();
  for (const evt of events) send(evt);
  close();
  return response;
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
      immediateSSEResponse([
        { event: 'dish', data: { name: 'Miso', description: 'd', similar_to: [], flavor_tags: [], image_url: '' } },
        { event: 'done', data: {} },
      ])
    );
    await renderReady();

    fireEvent.change(screen.getByTestId('input-bar-textarea'), { target: { value: 'what is miso?' } });
    fireEvent.click(screen.getByTestId('input-bar-send-button'));

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    const [, init] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(init.headers.Authorization).toBe('Bearer test-token');
  });

  it('text-send happy path: user bubble, typing indicator, then the streamed dish appears', async () => {
    const { response, send, close } = makeSSEResponse();
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(response);
    await renderReady();

    fireEvent.change(screen.getByTestId('input-bar-textarea'), { target: { value: 'what is miso?' } });
    fireEvent.click(screen.getByTestId('input-bar-send-button'));

    expect(await screen.findByText('what is miso?')).toBeInTheDocument();
    expect(screen.getByTestId('typing-indicator')).toBeInTheDocument();
    expect(screen.queryByTestId('dish-card')).not.toBeInTheDocument();

    send({ event: 'dish', data: { name: 'Miso', description: 'Fermented soybean paste.', similar_to: ['soy sauce'], flavor_tags: ['umami'], image_url: '' } });

    expect(await screen.findByTestId('dish-card')).toBeInTheDocument();
    expect(screen.getByText('Miso')).toBeInTheDocument();

    send({ event: 'done', data: {} });
    close();

    await waitFor(() => expect(screen.queryByTestId('typing-indicator')).not.toBeInTheDocument());
  });

  it('image-send happy path: compresses the image, posts base64+mimeType, and dish cards appear one at a time', async () => {
    compressImageMock.mockResolvedValue({
      dataUrl: 'data:image/jpeg;base64,abc',
      base64: 'abc',
      mimeType: 'image/jpeg',
    });
    const { response, send, close } = makeSSEResponse();
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(response);
    await renderReady();

    const file = new File(['x'], 'menu.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByTestId('input-bar-file-input'), { target: { files: [file] } });

    expect(await screen.findByAltText('Menu photo')).toHaveAttribute('src', 'data:image/jpeg;base64,abc');

    send({ event: 'dish', data: { name: 'Pad Thai', description: 'd1', similar_to: [], flavor_tags: [], image_url: '' } });
    expect(await screen.findByText('Pad Thai')).toBeInTheDocument();
    expect(screen.getAllByTestId('dish-card')).toHaveLength(1);

    send({ event: 'dish', data: { name: 'Tom Yum', description: 'd2', similar_to: [], flavor_tags: [], image_url: '' } });
    await waitFor(() => expect(screen.getAllByTestId('dish-card')).toHaveLength(2));
    expect(screen.getByText('Tom Yum')).toBeInTheDocument();

    send({ event: 'done', data: { count: 2 } });
    close();

    const [url, init] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe('/api/analyze-menu');
    expect(JSON.parse(init.body)).toEqual({ image: 'abc', mimeType: 'image/jpeg' });
  });

  it('shows a rate-limit error message on 429 (a plain, non-streamed response)', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse(429, {}));
    await renderReady();

    fireEvent.change(screen.getByTestId('input-bar-textarea'), { target: { value: 'what is miso?' } });
    fireEvent.click(screen.getByTestId('input-bar-send-button'));

    expect(await screen.findByText("You've reached your daily limit. Come back tomorrow!")).toBeInTheDocument();
  });

  it('shows a food-guardrail error message on 400 (a plain, non-streamed response)', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse(400, {}));
    await renderReady();

    fireEvent.change(screen.getByTestId('input-bar-textarea'), { target: { value: 'who is the president?' } });
    fireEvent.click(screen.getByTestId('input-bar-send-button'));

    expect(await screen.findByText('I can only help with food and menu questions!')).toBeInTheDocument();
  });

  it('shows a generic error message on 500 (a plain, non-streamed response)', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(jsonResponse(500, {}));
    await renderReady();

    fireEvent.change(screen.getByTestId('input-bar-textarea'), { target: { value: 'what is miso?' } });
    fireEvent.click(screen.getByTestId('input-bar-send-button'));

    expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument();
  });

  it('shows the not_food_related copy when ask-dish streams that event', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(immediateSSEResponse([{ event: 'not_food_related', data: {} }]));
    await renderReady();

    fireEvent.change(screen.getByTestId('input-bar-textarea'), { target: { value: 'what is miso?' } });
    fireEvent.click(screen.getByTestId('input-bar-send-button'));

    expect(await screen.findByText('I can only help with food and menu questions!')).toBeInTheDocument();
    expect(screen.queryByTestId('dish-card')).not.toBeInTheDocument();
  });

  it('shows the not_a_menu copy when analyze-menu streams that event', async () => {
    compressImageMock.mockResolvedValue({ dataUrl: 'data:image/jpeg;base64,abc', base64: 'abc', mimeType: 'image/jpeg' });
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(immediateSSEResponse([{ event: 'not_a_menu', data: {} }]));
    await renderReady();

    const file = new File(['x'], 'menu.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByTestId('input-bar-file-input'), { target: { files: [file] } });

    expect(await screen.findByText("That doesn't look like a menu — want to try a clearer photo?")).toBeInTheDocument();
  });

  it('shows the generic error copy when the stream emits an in-band error event', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue(immediateSSEResponse([{ event: 'error', data: { message: 'boom' } }]));
    await renderReady();

    fireEvent.change(screen.getByTestId('input-bar-textarea'), { target: { value: 'what is miso?' } });
    fireEvent.click(screen.getByTestId('input-bar-send-button'));

    expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument();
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
