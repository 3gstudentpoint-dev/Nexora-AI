import { chat } from '../backend/chat.mjs';

export default {
  /** @param {Request} request */
  fetch(request) {
    const ip = request.headers.get('x-vercel-forwarded-for') ?? request.headers.get('x-real-ip');
    return chat.fetch(request, { ip: ip || 'unknown' });
  },
};