import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import { GEMINI_MODELS, MAX_CHAT_BYTES, geminiDeltas, requestGemini } from '../shared/gemini.mjs';

const text = z.strictObject({ type: z.literal('text'), text: z.string().min(1) });
const image = z.strictObject({
  type: z.literal('image'),
  mime_type: z.enum(['image/png', 'image/jpeg', 'image/webp', 'image/heic', 'image/heif']),
  data: z.string().min(1).regex(/^[A-Za-z0-9+/]+={0,2}$/),
});

// Only accept the turns the chat UI can create. Never forward arbitrary Google API options.
const turnSchema = z.strictObject({
  model: z.enum(GEMINI_MODELS),
  system_instruction: z.string().max(8000).optional(),
  input: z.array(z.discriminatedUnion('type', [
    z.strictObject({
      type: z.literal('user_input'),
      content: z.array(z.discriminatedUnion('type', [text, image])).min(1).max(20),
    }),
    z.strictObject({ type: z.literal('model_output'), content: z.array(text).length(1) }),
    z.strictObject({ type: z.literal('thought'), signature: z.string().min(1).max(262144) }),
  ])).min(1).max(300),
});

// Best-effort burst protection per running instance, not a project-wide billing limit.
const requests = new Map();
let windowEnds = 0;
let total = 0;

/** @param {string} ip */
function rateLimited(ip) {
  const now = Date.now();
  if (now >= windowEnds) {
    requests.clear();
    total = 0;
    windowEnds = now + 60_000;
  }
  const count = requests.get(ip) ?? 0;
  if (count >= 12 || total >= 120) return true;
  requests.set(ip, count + 1);
  total++;
  return false;
}

/** @type {Hono<{Bindings: { ip: string }}>} */
export const chat = new Hono();

chat.use('*', async (c, next) => {
  c.header('Cache-Control', 'private, no-store, no-transform');
  c.header('X-Content-Type-Options', 'nosniff');
  await next();
});

chat.get('*', (c) => c.json({ configured: Boolean(process.env.GEMINI_API_KEY?.trim()) }));

chat.post('*',
  async (c, next) => {
    const origin = c.req.header('origin');
    const site = c.req.header('sec-fetch-site');
    const host = new URL(c.req.url).host;
    const otherOrigin = origin && origin !== `https://${host}` && origin !== `http://${host}`;
    if ((site && site !== 'same-origin') || otherOrigin) {
      return c.json({ error: 'origin' }, 403);
    }
    if (c.req.header('content-type')?.split(';')[0].trim() !== 'application/json') {
      return c.json({ error: 'content_type' }, 415);
    }
    if (rateLimited(c.env.ip)) {
      c.header('Retry-After', String(Math.max(1, Math.ceil((windowEnds - Date.now()) / 1000))));
      return c.json({ error: 'busy' }, 429);
    }
    await next();
  },
  bodyLimit({ maxSize: MAX_CHAT_BYTES, onError: (c) => c.json({ error: 'size' }, 413) }),
  async (c) => {
    const key = process.env.GEMINI_API_KEY?.trim();
    if (!key) return c.json({ error: 'unavailable' }, 503);

    const result = turnSchema.safeParse(await c.req.json().catch(() => null));
    if (!result.success || result.data.input.at(-1)?.type !== 'user_input') {
      return c.json({ error: 'invalid_turn' }, 400);
    }
    let length = 0;
    for (const step of result.data.input) {
      if (step.type === 'thought') continue;
      for (const part of step.content) if (part.type === 'text') length += part.text.length;
    }
    if (length > 120_000) return c.json({ error: 'size' }, 413);

    const signal = AbortSignal.any([c.req.raw.signal, AbortSignal.timeout(110_000)]);
    const response = await requestGemini(result.data, key, signal);
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      if (response.status === 429) return c.json({ error: 'busy' }, 429);
      if (response.status === 404) return c.json({ error: 'model' }, 404);
      return c.json({ error: 'unavailable' }, 502);
    }

    // Relay text and opaque conversation signatures, never provider headers or error details.
    const encoder = new TextEncoder();
    const output = response.body.pipeThrough(geminiDeltas()).pipeThrough(new TransformStream({
      transform(delta, controller) {
        const event = delta.type === 'error' ? { event_type: 'error' } : { event_type: 'step.delta', delta };
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      },
    }));
    c.header('Content-Type', 'text/event-stream; charset=utf-8');
    return c.body(output);
  },
);

chat.all('*', (c) => c.json({ error: 'method' }, 405, { Allow: 'GET, POST' }));
chat.onError((_error, c) => c.json({ error: 'unavailable' }, 502));