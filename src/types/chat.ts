export type Role = 'user' | 'assistant';

export type FeedbackRating = 'up' | 'down' | null;

export type BackgroundMode = 'ambient' | 'pure';

export type AccessMode = 'checking' | 'hosted' | 'setup_required' | 'unavailable';

export type ModelId = 'pro-4.0' | 'fast-3.5';

export interface GeminiSignature {
  offset: number;
  signature: string;
}

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'text';
  /** Base64 data (without data: prefix) for images, or raw text content for text files */
  data: string;
  /** Data URL for rendering image thumbnails */
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  createdAt: number;
  attachments?: Attachment[];
  feedback?: FeedbackRating;
  modelId?: ModelId;
  geminiSignatures?: GeminiSignature[];
  isError?: boolean;
  isPreview?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  modelId: ModelId;
}

export interface AppSettings {
  apiKey: string;
  modelId: ModelId;
  backgroundMode: BackgroundMode;
  userName: string;
  systemInstruction: string;
}

export interface PromptSuggestion {
  id: string;
  title: string;
  subtitle: string;
  prompt: string;
  icon: 'code' | 'mail' | 'compass' | 'chart';
}

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'neutral' | 'success' | 'error';
}
