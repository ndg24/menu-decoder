// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import InputBar from './InputBar';

const { useSpeechRecognitionMock } = vi.hoisted(() => ({ useSpeechRecognitionMock: vi.fn() }));

vi.mock('@/hooks/useSpeechRecognition', () => ({
  useSpeechRecognition: useSpeechRecognitionMock,
}));

describe('InputBar', () => {
  beforeEach(() => {
    useSpeechRecognitionMock.mockReset();
    useSpeechRecognitionMock.mockReturnValue({
      isListening: false,
      isSupported: false,
      interimText: '',
      start: vi.fn(),
      stop: vi.fn(),
    });
  });

  it('disables send when the text field is empty', () => {
    render(<InputBar onSendText={vi.fn()} onSendImage={vi.fn()} disabled={false} />);
    expect(screen.getByTestId('input-bar-send-button')).toBeDisabled();
  });

  it('enables send once text is entered, and disables it again while disabled=true', () => {
    const { rerender } = render(<InputBar onSendText={vi.fn()} onSendImage={vi.fn()} disabled={false} />);

    fireEvent.change(screen.getByTestId('input-bar-textarea'), { target: { value: 'what is miso?' } });
    expect(screen.getByTestId('input-bar-send-button')).not.toBeDisabled();

    rerender(<InputBar onSendText={vi.fn()} onSendImage={vi.fn()} disabled />);
    expect(screen.getByTestId('input-bar-send-button')).toBeDisabled();
  });

  it('truncates input at 300 characters', () => {
    render(<InputBar onSendText={vi.fn()} onSendImage={vi.fn()} disabled={false} />);

    const textarea = screen.getByTestId('input-bar-textarea') as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: 'a'.repeat(400) } });

    expect(textarea.value).toHaveLength(300);
  });

  it('shows the character counter only past 250 characters', () => {
    render(<InputBar onSendText={vi.fn()} onSendImage={vi.fn()} disabled={false} />);
    const textarea = screen.getByTestId('input-bar-textarea');

    fireEvent.change(textarea, { target: { value: 'a'.repeat(100) } });
    expect(screen.queryByText(/\/300/)).not.toBeInTheDocument();

    fireEvent.change(textarea, { target: { value: 'a'.repeat(260) } });
    expect(screen.getByText('260/300')).toBeInTheDocument();
  });

  it('sends and clears on Enter (no Shift)', () => {
    const onSendText = vi.fn();
    render(<InputBar onSendText={onSendText} onSendImage={vi.fn()} disabled={false} />);
    const textarea = screen.getByTestId('input-bar-textarea') as HTMLTextAreaElement;

    fireEvent.change(textarea, { target: { value: '  what is miso?  ' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

    expect(onSendText).toHaveBeenCalledWith('what is miso?');
    expect(textarea.value).toBe('');
  });

  it('does not send on Shift+Enter', () => {
    const onSendText = vi.fn();
    render(<InputBar onSendText={onSendText} onSendImage={vi.fn()} disabled={false} />);
    const textarea = screen.getByTestId('input-bar-textarea');

    fireEvent.change(textarea, { target: { value: 'what is miso?' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: true });

    expect(onSendText).not.toHaveBeenCalled();
  });

  it('calls onSendImage with the selected file and resets the input', () => {
    const onSendImage = vi.fn();
    render(<InputBar onSendText={vi.fn()} onSendImage={onSendImage} disabled={false} />);

    const file = new File(['x'], 'menu.jpg', { type: 'image/jpeg' });
    const fileInput = screen.getByTestId('input-bar-file-input') as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(onSendImage).toHaveBeenCalledWith(file);
    expect(fileInput.value).toBe('');
  });

  it('hides the mic button when speech recognition is unsupported', () => {
    render(<InputBar onSendText={vi.fn()} onSendImage={vi.fn()} disabled={false} />);
    expect(screen.queryByTestId('input-bar-mic-button')).not.toBeInTheDocument();
  });

  it('shows the mic button when speech recognition is supported', () => {
    useSpeechRecognitionMock.mockReturnValue({
      isListening: false,
      isSupported: true,
      interimText: '',
      start: vi.fn(),
      stop: vi.fn(),
    });
    render(<InputBar onSendText={vi.fn()} onSendImage={vi.fn()} disabled={false} />);
    expect(screen.getByTestId('input-bar-mic-button')).toBeInTheDocument();
  });

  it('calls start() when the mic button is clicked while not listening', () => {
    const start = vi.fn();
    useSpeechRecognitionMock.mockReturnValue({
      isListening: false,
      isSupported: true,
      interimText: '',
      start,
      stop: vi.fn(),
    });
    render(<InputBar onSendText={vi.fn()} onSendImage={vi.fn()} disabled={false} />);

    fireEvent.click(screen.getByTestId('input-bar-mic-button'));

    expect(start).toHaveBeenCalled();
  });

  it('calls stop() when the mic button is clicked while listening', () => {
    const stop = vi.fn();
    useSpeechRecognitionMock.mockReturnValue({
      isListening: true,
      isSupported: true,
      interimText: '',
      start: vi.fn(),
      stop,
    });
    render(<InputBar onSendText={vi.fn()} onSendImage={vi.fn()} disabled={false} />);

    fireEvent.click(screen.getByTestId('input-bar-mic-button'));

    expect(stop).toHaveBeenCalled();
  });
});
