import assert from 'node:assert/strict';
import { test } from 'node:test';
import handler from '../api/chat.mjs';
import { CHAT_PATH, GEMINI_MODELS, MAX_CHAT_BYTES } from '../shared/gemini.mjs';

const origin = 'https://chat.example';
const secret = 'test-only-not-a-real-key';
const turn = {
  model: GEMINI_MODELS.fast,
  input: [{ type: 'user_input', content: [{ type: 'text', text: 'Hello!' }] }],
  system_instruction: 'Answer briefly.',
};

function request(body, headers = {}) {
  return handler.fetch(new Request(origin + CHAT_PATH, {
    method: body ? 'POST' : 'GET',
    headers: { origin, 'content-type': 'application/json', ...headers },
    body: body && JSON.stringify(body),
  }));
}

test('the public access check exposes only a boolean and never calls Google', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected API call'));
  delete process.env.GEMINI_API_KEY;
  assert.deepEqual(await (await request()).json(), { configured: false });
  assert.equal((await request(turn)).status, 503);
  process.env.GEMINI_API_KEY = secret;
  const response = await request();
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.deepEqual(await response.json(), { configured: true });
  assert.equal(fetch.mock.callCount(), 0);
});

test('only Google receives the server key; streamed responses contain just the allowed deltas', async (t) => {
  process.env.GEMINI_API_KEY = secret;
  const upstream = t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/interactions?alt=sse');
    assert.equal(init.headers['x-goog-api-key'], secret);
    assert.equal(init.redirect, 'error');
    assert.deepEqual(JSON.parse(init.body), {
      ...turn, generation_config: { max_output_tokens: 8192 }, store: false, stream: true,
    });
    const frames = [
      { event_type: 'interaction.created', interaction: { id: secret } },
      { event_type: 'step.delta', delta: { type: 'thought_signature', signature: 'opaque' } },
      { event_type: 'step.delta', delta: { type: 'text', text: 'Hello', metadata: secret } },
      { event_type: 'step.delta', delta: { type: 'text', text: ' world' } },
    ];
    const bytes = new TextEncoder().encode(frames.map((e) => `data: ${JSON.stringify(e)}`).join('\r\n\r\n'));
    return new Response(new ReadableStream({
      start(controller) {
        for (let i = 0; i < bytes.length; i += 7) controller.enqueue(bytes.slice(i, i + 7));
        controller.close();
      },
    }), { headers: { 'x-private': secret } });
  });
  const response = await request(turn, { 'x-goog-api-key': 'ignored-client-header' });
  assert.equal(response.status, 200);
  assert.equal(upstream.mock.callCount(), 1);
  assert.match(response.headers.get('content-type'), /text\/event-stream/);
  assert.equal(response.headers.get('x-private'), null);
  const stream = await response.text();
  assert.ok(!stream.includes(secret));
  assert.match(stream, /opaque.*\n\n.*Hello.*\n\n.*world/);
});

test('invalid or oversized requests cannot spend the site quota', async (t) => {
  process.env.GEMINI_API_KEY = secret;
  const fetch = t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected API call'));
  assert.equal((await request(turn, { origin: 'https://another.example' })).status, 403);
  assert.equal((await request(turn, { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await request({ ...turn, model: 'not-a-chat-model' })).status, 400);
  assert.equal((await request({ ...turn, tools: [] })).status, 400);
  assert.equal((await request({ ...turn, apiKey: 'unexpected' })).status, 400);
  assert.equal((await request(turn, { 'content-length': String(MAX_CHAT_BYTES + 1) })).status, 413);
  assert.equal(fetch.mock.callCount(), 0);
});

test('neither upstream HTTP errors nor in-stream errors expose provider details', async (t) => {
  process.env.GEMINI_API_KEY = secret;
  const upstream = t.mock.method(globalThis, 'fetch', async () => new Response(secret, { status: 403 }));
  const response = await request(turn);
  assert.equal(response.status, 502);
  assert.ok(!(await response.text()).includes(secret));
  upstream.mock.mockImplementation(async () => new Response(`event: error\ndata: {"error":{"message":"${secret}"}}\n\n`));
  const stream = await (await request(turn)).text();
  assert.match(stream, /"event_type":"error"/);
  assert.ok(!stream.includes(secret));
});

test('a burst is rate limited before making further upstream calls', async (t) => {
  process.env.GEMINI_API_KEY = secret;
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 502 }));
  const headers = { 'x-vercel-forwarded-for': '192.0.2.1' };
  for (let i = 0; i < 12; i++) await request(turn, headers);
  const limited = await request(turn, headers);
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  assert.equal(fetch.mock.callCount(), 12);
});