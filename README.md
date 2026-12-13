# Nexora AI

Nexora AI is a ready-to-publish AI chat app (Option B: server-side Gemini key).

## ✅ What you need to do (one time only)

1. Upload this **entire project folder** to Vercel (do **not** upload only `dist`).
2. In Vercel: **Project Settings → Environment Variables** add:

   - **Name:** `GEMINI_API_KEY`
   - **Value:** your Gemini API key
   - **Environment:** Production

3. Click **Redeploy**.
4. Open your site. Nexora AI will work for everyone automatically.

After this, **no user needs to enter any API key**.

## Important

- Do **NOT** put the API key in frontend code.
- Do **NOT** use `VITE_` for this key.
- Do **NOT** upload only `dist/index.html` for public use. The backend `/api/chat` is required.
- Your Gemini key stays on the server (Vercel/Node), not in the browser.

## Vercel (recommended)

- Framework preset: **Vite**
- Build command: `npm run build`
- Output directory: `dist`
- Serverless function: `api/chat.mjs` (already included)

## Node server (alternative)

```bash
npm install
npm run build
GEMINI_API_KEY=your_key_here node server.mjs
```

The server runs on `PORT` (default `3000`).

## Local test

```bash
npm install
npm run build
node --env-file=.env.local server.mjs
```

Create `.env.local` from `.env.example` and set `GEMINI_API_KEY`.

## Notes

- Chat history is saved in each visitor's browser (localStorage).
- Public usage consumes your Gemini quota. Set quota/billing limits in Google AI Studio.
