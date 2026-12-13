import { CHAT_PATH, MAX_CHAT_BYTES, geminiDeltas } from '../../shared/gemini.mjs';
import type { AIModel } from '../constants/models';
import type { AccessMode, ChatMessage, GeminiSignature } from '../types/chat';

type TextContent = { type: 'text'; text: string };
type UserContent = TextContent | { type: 'image'; mime_type: string; data: string };
type OutputStep =
  | { type: 'thought'; signature: string }
  | { type: 'model_output'; content: TextContent[] };
type InputStep = OutputStep | { type: 'user_input'; content: UserContent[] };

type ResolvedMode = Exclude<AccessMode, 'checking'>;

export interface StreamGeminiOptions {
  model: AIModel['geminiModel'];
  messages: ChatMessage[];
  systemInstruction: string;
  signal: AbortSignal;
  onChunk: (textDelta: string) => void;
}

export class SetupRequiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SetupRequiredError';
  }
}

async function checkAccess(): Promise<ResolvedMode> {
  if (!/^https?:$/.test(location.protocol) || window.origin === 'null') {
    return 'setup_required';
  }
  try {
    const response = await fetch(CHAT_PATH, {
      cache: 'no-store',
      mode: 'same-origin',
      redirect: 'error',
      signal: AbortSignal.timeout?.(8000),
    });
    const json = response.headers.get('content-type')?.includes('application/json');
    // Static upload / SPA fallback means the backend API route is missing.
    if (response.status === 404 || response.status === 405 || (response.ok && !json)) {
      await response.body?.cancel();
      return 'setup_required';
    }
    if (!response.ok) return 'unavailable';
    const status = await response.json();
    if (status?.configured === true) return 'hosted';
    return 'setup_required';
  } catch {
    // Transient network issue: let the caller retry the check.
    return 'unavailable';
  }
}

// The sidebar and a message sent immediately on load must use the same check.
let accessCheck: Promise<ResolvedMode> | undefined;
export function getAccessMode() {
  return (accessCheck ??= checkAccess().then((mode) => {
    if (mode === 'unavailable') accessCheck = undefined;
    return mode;
  }));
}

function buildInput(messages: ChatMessage[]): InputStep[] {
  const input: InputStep[] = [];
  const addOutput = (text: string) => {
    if (text) input.push({ type: 'model_output', content: [{ type: 'text', text }] });
  };

  for (const msg of messages) {
    if (msg.isError || msg.isPreview) continue;
    if (msg.role === 'assistant') {
      if (!msg.content) continue;
      // Replay opaque signatures in order without storing a second copy of the answer.
      let start = 0;
      for (const { offset, signature } of msg.geminiSignatures ?? []) {
        addOutput(msg.content.slice(start, offset));
        input.push({ type: 'thought', signature });
        start = offset;
      }
      addOutput(msg.content.slice(start));
      continue;
    }

    const content: UserContent[] = [];
    for (const att of msg.attachments ?? []) {
      if (!att.data) continue;
      if (att.kind === 'image') {
        content.push({ type: 'image', mime_type: att.mimeType, data: att.data });
      } else {
        content.push({
          type: 'text',
          text: `[Attached file: ${att.name}]\n\`\`\`\n${att.data}\n\`\`\``,
        });
      }
    }
    if (msg.content.trim()) content.push({ type: 'text', text: msg.content });
    if (!content.length) continue;

    const previous = input[input.length - 1];
    if (previous?.type === 'user_input') {
      previous.content.push(...content);
    } else {
      input.push({ type: 'user_input', content });
    }
  }

  if (input[input.length - 1]?.type !== 'user_input') {
    throw new Error('Please enter a message or attach the file again.');
  }
  return input;
}

function hostedError(status: number): string {
  if (status === 413) return 'This chat is too large. Try a new chat or a smaller attachment.';
  if (status === 400) return 'Check the message length and image format, then try again.';
  if (status === 429) return 'Too many requests. Please wait a minute and retry.';
  if (status === 404) return 'This model is unavailable. Select another model, then click Retry.';
  if (status === 503) {
    return 'Nexora AI setup is incomplete. Add GEMINI_API_KEY in your hosting Environment Variables and redeploy.';
  }
  return 'The chat service is temporarily unavailable. Please retry in a moment.';
}

export async function streamGeminiResponse({
  model,
  messages,
  systemInstruction,
  signal,
  onChunk,
}: StreamGeminiOptions): Promise<GeminiSignature[]> {
  const turn = { model, input: buildInput(messages), system_instruction: systemInstruction.trim() || undefined };
  const body = JSON.stringify(turn);
  if (new Blob([body]).size > MAX_CHAT_BYTES) throw new Error(hostedError(413));
  const response = await fetch(CHAT_PATH, {
    method: 'POST',
    mode: 'same-origin',
    redirect: 'error',
    headers: { Accept: 'text/event-stream', 'Content-Type': 'application/json' },
    body,
    signal,
  });
  if (response.status === 503) {
    throw new SetupRequiredError(
      'Nexora AI setup is incomplete. Add GEMINI_API_KEY in your hosting Environment Variables (server-side) and redeploy.'
    );
  }
  if (!response.ok) throw new Error(hostedError(response.status));
  if (!response.body) {
    throw new Error('Streaming response body is unavailable in this browser.');
  }

  const signatures: GeminiSignature[] = [];
  let textLength = 0;
  const reader = response.body.pipeThrough(geminiDeltas()).getReader();
  try {
    while (true) {
      const { value: delta, done } = await reader.read();
      if (done) break;
      if (delta.type === 'error') {
        await reader.cancel();
        throw new Error(hostedError(502));
      }
      if (delta.type === 'thought_signature') {
        signatures.push({ offset: textLength, signature: delta.signature });
      } else {
        textLength += delta.text.length;
        onChunk(delta.text);
      }
    }
  } finally {
    reader.releaseLock();
  }

  if (!textLength) throw new Error('Gemini returned an empty response. Please try again.');
  return signatures;
}
