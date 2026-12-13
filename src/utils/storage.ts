import { AppSettings, ChatSession } from '../types/chat';
import { DEFAULT_SETTINGS, createSeededChats } from '../constants/models';

const CHATS_KEY = 'aichat_sessions_v1';
const SETTINGS_KEY = 'aichat_settings_v1';
const SEEDED_KEY = 'aichat_seeded_v1';

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      backgroundMode: parsed.backgroundMode === 'pure' ? 'pure' : 'ambient',
      modelId: parsed.modelId === 'pro-4.0' || parsed.modelId === 'fast-3.5'
        ? parsed.modelId
        : DEFAULT_SETTINGS.modelId,
      systemInstruction:
        typeof parsed.systemInstruction === 'string' && parsed.systemInstruction.trim().length > 0
          ? parsed.systemInstruction
          : DEFAULT_SETTINGS.systemInstruction,
      userName:
        typeof parsed.userName === 'string' && parsed.userName.trim().length > 0
          ? parsed.userName
          : DEFAULT_SETTINGS.userName,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): boolean {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function loadChats(): ChatSession[] {
  try {
    const raw = localStorage.getItem(CHATS_KEY);
    const hasSeeded = localStorage.getItem(SEEDED_KEY) === 'true';

    if (!raw && !hasSeeded) {
      const seeded = createSeededChats();
      localStorage.setItem(CHATS_KEY, JSON.stringify(seeded));
      localStorage.setItem(SEEDED_KEY, 'true');
      return seeded;
    }

    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as ChatSession[];
  } catch {
    return [];
  }
}

export function saveChats(chats: ChatSession[]): void {
  try {
    localStorage.setItem(CHATS_KEY, JSON.stringify(chats));
    localStorage.setItem(SEEDED_KEY, 'true');
  } catch {
    // If localStorage quota is exceeded (e.g. large base64 images), retry without image previewUrl bloat
    try {
      const slim = chats.map((c) => ({
        ...c,
        messages: c.messages.map((m) => ({
          ...m,
          attachments: m.attachments?.map((a) =>
            a.kind === 'image' ? { ...a, data: '', previewUrl: undefined } : a
          ),
        })),
      }));
      localStorage.setItem(CHATS_KEY, JSON.stringify(slim));
    } catch {
      // Ignore persistent storage failure
    }
  }
}

export type ChatGroupLabel = 'Today' | 'Yesterday' | 'Previous 7 Days' | 'Older';

export interface GroupedChats {
  label: ChatGroupLabel;
  items: ChatSession[];
}

export function groupChatsByDate(chats: ChatSession[]): GroupedChats[] {
  const sorted = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOf7Days = startOfToday - 7 * 24 * 60 * 60 * 1000;

  const buckets: Record<ChatGroupLabel, ChatSession[]> = {
    Today: [],
    Yesterday: [],
    'Previous 7 Days': [],
    Older: [],
  };

  for (const chat of sorted) {
    if (chat.updatedAt >= startOfToday) {
      buckets.Today.push(chat);
    } else if (chat.updatedAt >= startOfYesterday) {
      buckets.Yesterday.push(chat);
    } else if (chat.updatedAt >= startOf7Days) {
      buckets['Previous 7 Days'].push(chat);
    } else {
      buckets.Older.push(chat);
    }
  }

  const order: ChatGroupLabel[] = ['Today', 'Yesterday', 'Previous 7 Days', 'Older'];
  return order
    .filter((label) => buckets[label].length > 0)
    .map((label) => ({ label, items: buckets[label] }));
}

export function deriveChatTitle(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New chat';
  if (cleaned.length <= 42) return cleaned;
  const sliced = cleaned.slice(0, 42);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 18 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function chatToMarkdown(chat: ChatSession): string {
  const lines: string[] = [
    `# ${chat.title}`,
    '',
    `*Exported on ${new Date().toLocaleString()}*`,
    '',
    '---',
    '',
  ];

  for (const msg of chat.messages) {
    const speaker = msg.role === 'user' ? '**You**' : '**Assistant**';
    lines.push(`### ${speaker}`);
    lines.push('');
    if (msg.attachments && msg.attachments.length > 0) {
      const names = msg.attachments.map((a) => `\`${a.name}\``).join(', ');
      lines.push(`*Attachments: ${names}*`);
      lines.push('');
    }
    lines.push(msg.content.trim());
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}
