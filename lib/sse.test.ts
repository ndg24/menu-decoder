import { describe, it, expect } from 'vitest';
import { createSSEStream } from './sse';

type TestEvent = { event: 'dish'; data: { name: string } } | { event: 'error'; data: { message: string } };

async function readAllText(res: Response): Promise<string> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let text = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
  }
  return text;
}

describe('createSSEStream', () => {
  it('sets the correct SSE headers', () => {
    const res = createSSEStream<TestEvent>(async () => {}, () => ({ event: 'error', data: { message: 'x' } }));
    expect(res.headers.get('Content-Type')).toBe('text/event-stream');
    expect(res.headers.get('Cache-Control')).toBe('no-cache, no-transform');
  });

  it('formats each sent event as an "event:"/"data:" frame separated by a blank line', async () => {
    const res = createSSEStream<TestEvent>(
      async (send) => {
        send({ event: 'dish', data: { name: 'Pad Thai' } });
        send({ event: 'dish', data: { name: 'Tom Yum' } });
      },
      () => ({ event: 'error', data: { message: 'x' } })
    );

    const text = await readAllText(res);

    expect(text).toBe(
      'event: dish\ndata: {"name":"Pad Thai"}\n\n' +
      'event: dish\ndata: {"name":"Tom Yum"}\n\n'
    );
  });

  it('emits the onError event and still closes the stream when the producer throws', async () => {
    const res = createSSEStream<TestEvent>(
      async (send) => {
        send({ event: 'dish', data: { name: 'Pad Thai' } });
        throw new Error('boom');
      },
      () => ({ event: 'error', data: { message: 'Stream failed unexpectedly.' } })
    );

    const text = await readAllText(res);

    expect(text).toBe(
      'event: dish\ndata: {"name":"Pad Thai"}\n\n' +
      'event: error\ndata: {"message":"Stream failed unexpectedly."}\n\n'
    );
  });
});
