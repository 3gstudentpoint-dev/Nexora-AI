export const GEMINI_MODELS = /** @type {const} */ ({
  fast: 'gemini-3.5-flash-lite',
  pro: 'gemini-3.8-flash',
});

export const MAX_CHAT_BYTES = 4 * 1024 * 1024;
export const CHAT_PATH = '/api/chat';

/**
 * @param {{model: string, input: unknown[], system_instruction?: string}} turn
 * @param {string} key
 * @param {AbortSignal} signal
 */
export function requestGemini({ model, input, system_instruction }, key, signal) {
  return fetch('https://generativelanguage.googleapis.com/v1beta/interactions?alt=sse', {
    method: 'POST',
    redirect: 'error',
    headers: {
      Accept: 'text/event-stream',
      'Content-Type': 'application/json',
      'x-goog-api-key': key,
    },
    body: JSON.stringify({
      model,
      input,
      system_instruction,
      generation_config: { max_output_tokens: 8192 },
      store: false,
      stream: true,
    }),
    signal,
  });
}

/** @param {string} block */
export function parseEvent(block) {
  const lines = block.split(/\r?\n/);
  const data = lines
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trimStart())
    .join('\n').trim();
  if (!data || data === '[DONE]') return;

  try {
    const event = JSON.parse(data);
    event.event_type ??= lines.find((line) => line.startsWith('event:'))?.slice(6).trim();
    return event;
  } catch {
    throw new Error('The Gemini response could not be read. Please retry.');
  }
}

/**
 * @typedef {{type: 'text', text: string} | {type: 'thought_signature', signature: string} | {type: 'error', message: string}} Delta
 * @param {string} block
 * @param {TransformStreamDefaultController<Delta>} controller
 */
function emitDeltas(block, controller) {
  const event = parseEvent(block);
  if (!event) return;
  const { event_type, step, delta, interaction } = event;
  if (event_type === 'error' || event.error || interaction?.status === 'failed') {
    const message = event.error?.message ?? interaction?.error?.message;
    controller.enqueue({ type: 'error', message: typeof message === 'string' ? message : '' });
    return;
  }
  if (event_type === 'step.start' && step?.type === 'model_output') {
    for (const part of step.content ?? []) {
      if (part.type === 'text' && typeof part.text === 'string') {
        controller.enqueue({ type: 'text', text: part.text });
      }
    }
    return;
  }
  const item = event_type === 'step.start' ? step : event_type === 'step.delta' ? delta : null;
  if (item?.type === 'text' && typeof item.text === 'string') {
    controller.enqueue({ type: 'text', text: item.text });
  } else if ((item?.type === 'thought_signature' || item?.type === 'thought') &&
             typeof item.signature === 'string' && item.signature) {
    controller.enqueue({ type: 'thought_signature', signature: item.signature });
  }
}

/** @returns {TransformStream<Uint8Array, Delta>} */
export function geminiDeltas() {
  const decoder = new TextDecoder();
  let pending = '';
  return new TransformStream({
    transform(bytes, controller) {
      const blocks = (pending + decoder.decode(bytes, { stream: true })).split(/\r?\n\r?\n/);
      pending = blocks.pop() ?? '';
      for (const block of blocks) emitDeltas(block, controller);
    },
    flush(controller) {
      emitDeltas(pending + decoder.decode(), controller);
    },
  });
}