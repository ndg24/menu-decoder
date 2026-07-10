interface SSEEventBase {
  event: string;
  data: unknown;
}

export function createSSEStream<E extends SSEEventBase>(
  producer: (send: (evt: E) => void) => Promise<void>,
  onError: (error: unknown) => E
): Response {
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (evt: E) => {
        controller.enqueue(encoder.encode(`event: ${evt.event}\ndata: ${JSON.stringify(evt.data)}\n\n`));
      };

      try {
        await producer(send);
      } catch (error) {
        send(onError(error));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
