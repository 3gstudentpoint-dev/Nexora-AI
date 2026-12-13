import { readFile } from 'node:fs/promises';
import { serve } from '@hono/node-server';
import { chat } from './backend/chat.mjs';
import { CHAT_PATH } from './shared/gemini.mjs';

// The Vite build is self-contained. Don't serve the source tree or local secret files.
const page = await readFile(new URL('./dist/index.html', import.meta.url), 'utf8');

serve({
  port: Number(process.env.PORT || 3000),
  fetch(request, { incoming }) {
    const path = new URL(request.url).pathname;
    if (path === CHAT_PATH) {
      return chat.fetch(request, { ip: incoming.socket.remoteAddress || 'unknown' });
    }
    if ((path === '/' || path === '/index.html') && ['GET', 'HEAD'].includes(request.method)) {
      return new Response(request.method === 'HEAD' ? null : page, {
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' },
      });
    }
    return new Response('Not found', { status: 404 });
  },
}, ({ port }) => console.log(`Chat server listening on port ${port}`));