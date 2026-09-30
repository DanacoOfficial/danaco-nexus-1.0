import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, type StreamEvent } from './api/client';

export interface AnswerState {
  status: 'idle' | 'streaming' | 'done' | 'failed' | 'stopped';
  text: string;
  model?: string;
  /** Number of the model attempt; above 0 after a fallback. */
  attempt: number;
  conversationId?: string;
  messageId?: string;
  /** Failure before the stream (ApiError) or reported by an `error` event (its code). */
  error?: unknown;
  streamError?: { code: string; title: string; retryable: boolean };
}

/** The failure of an answer as ApiError, so stream `error` codes translate like HTTP problems. */
export function answerError(state: AnswerState): unknown {
  return state.streamError
    ? new ApiError({ type: 'about:blank', status: 0, ...state.streamError })
    : state.error;
}

const idle: AnswerState = { status: 'idle', text: '', attempt: 0 };

/**
 * Consumes a streamed answer into React state. `stop` aborts the request, which also stops the
 * model on the server (docs/streaming.md).
 */
export function useAnswer() {
  const [state, setState] = useState<AnswerState>(idle);
  const controller = useRef<AbortController | undefined>(undefined);

  useEffect(() => () => controller.current?.abort(), []);

  const start = useCallback(
    async (open: (signal: AbortSignal) => AsyncIterable<StreamEvent>): Promise<AnswerState> => {
      controller.current?.abort();
      const current = new AbortController();
      controller.current = current;
      let next: AnswerState = { ...idle, status: 'streaming' };
      setState(next);
      const update = (patch: Partial<AnswerState>) => {
        next = { ...next, ...patch };
        if (controller.current === current) setState(next);
      };
      try {
        for await (const event of open(current.signal)) {
          if (event.event === 'meta') {
            update({
              model: event.data.model,
              attempt: event.data.attempt,
              conversationId: event.data.conversationId ?? next.conversationId,
            });
          } else if (event.event === 'delta') {
            update({ text: next.text + event.data.text });
          } else if (event.event === 'done') {
            update({ status: 'done', messageId: event.data.messageId });
          } else {
            update({ status: 'failed', streamError: event.data });
          }
        }
        if (next.status === 'streaming')
          update({ status: current.signal.aborted ? 'stopped' : 'failed' });
      } catch (error) {
        update(current.signal.aborted ? { status: 'stopped' } : { status: 'failed', error });
      }
      return next;
    },
    [],
  );

  const stop = useCallback(() => controller.current?.abort(), []);
  const reset = useCallback(() => {
    controller.current?.abort();
    setState(idle);
  }, []);

  return { state, start, stop, reset };
}
