import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  FileText,
  Mic,
  Paperclip,
  Square,
  X,
} from 'lucide-react';
import { Attachment, BackgroundMode } from '../types/chat';
import { formatFileSize, generateId } from '../utils/storage';

interface ChatInputProps {
  isStreaming: boolean;
  modelName: string;
  backgroundMode: BackgroundMode;
  onSend: (text: string, attachments: Attachment[]) => void;
  onStop: () => void;
  onNotify: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const MAX_FILE_SIZE = 8 * 1024 * 1024; // 8 MB
const MAX_TEXT_CHARS = 40000;

export const ChatInput: React.FC<ChatInputProps> = ({
  isStreaming,
  modelName,
  backgroundMode,
  onSend,
  onStop,
  onNotify,
}) => {
  const [value, setValue] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isListening, setIsListening] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const baseTextRef = useRef('');

  const isAmbient = backgroundMode === 'ambient';
  const canSend = (value.trim().length > 0 || attachments.length > 0) && !isStreaming;

  // Auto-expand textarea height smoothly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const next = Math.min(el.scrollHeight, 200);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > 200 ? 'auto' : 'hidden';
  }, [value]);

  // Cleanup speech recognition on unmount
  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const handleSubmit = () => {
    if (!canSend) return;
    if (isListening) {
      stopVoice();
    }
    onSend(value.trim(), attachments);
    setValue('');
    setAttachments([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      if (e.nativeEvent.isComposing) return;
      e.preventDefault();
      handleSubmit();
    }
  };

  const readFileAsAttachment = (file: File): Promise<Attachment | null> => {
    return new Promise((resolve) => {
      if (file.size > MAX_FILE_SIZE) {
        onNotify(`${file.name} exceeds the 8 MB limit.`, 'error');
        resolve(null);
        return;
      }

      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
          resolve({
            id: generateId('att'),
            name: file.name,
            mimeType: file.type || 'image/png',
            size: file.size,
            kind: 'image',
            data: base64,
            previewUrl: dataUrl,
          });
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
        return;
      }

      // Treat readable text/code/data files as text attachments
      const reader = new FileReader();
      reader.onload = () => {
        const raw = String(reader.result || '');
        const trimmed =
          raw.length > MAX_TEXT_CHARS
            ? `${raw.slice(0, MAX_TEXT_CHARS)}\n\n[Truncated after ${MAX_TEXT_CHARS.toLocaleString()} characters]`
            : raw;
        resolve({
          id: generateId('att'),
          name: file.name,
          mimeType: file.type || 'text/plain',
          size: file.size,
          kind: 'text',
          data: trimmed,
        });
      };
      reader.onerror = () => resolve(null);
      reader.readAsText(file);
    });
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const results = await Promise.all(files.map(readFileAsAttachment));
    const valid = results.filter((a): a is Attachment => a !== null);
    if (valid.length > 0) {
      setAttachments((prev) => [...prev, ...valid].slice(0, 6));
    }
    e.target.value = '';
    textareaRef.current?.focus();
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const stopVoice = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    setIsListening(false);
  };

  const toggleVoice = () => {
    if (isListening) {
      stopVoice();
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!Ctor) {
      onNotify('Voice dictation is not supported in this browser.', 'neutral');
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = navigator.language || 'en-US';
      baseTextRef.current = value.trim();

      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        const prefix = baseTextRef.current ? `${baseTextRef.current} ` : '';
        setValue(`${prefix}${transcript.trimStart()}`);
      };

      recognition.onerror = () => {
        setIsListening(false);
        recognitionRef.current = null;
        onNotify('Microphone input stopped. Check browser permissions.', 'neutral');
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
      textareaRef.current?.focus();
    } catch {
      setIsListening(false);
      onNotify('Unable to access microphone.', 'error');
    }
  };

  return (
    <div className="relative z-10 w-full shrink-0 px-3 pb-3 pt-2 sm:px-4">
      <div className="mx-auto w-full max-w-[768px]">
        <div
          className={`flex flex-col rounded-[26px] border transition-colors ${
            isAmbient
              ? 'glass-surface border-white/[0.11] shadow-[0_12px_40px_rgba(0,0,0,0.38)] focus-within:border-white/[0.2]'
              : 'border-white/[0.08] bg-[#2f2f2f] shadow-[0_8px_30px_rgba(0,0,0,0.28)] focus-within:border-white/[0.16]'
          }`}
        >
          {/* Attachment Preview Strip */}
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 px-4 pt-3.5">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="group relative flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#222224] pr-7 text-left"
                >
                  {att.kind === 'image' && att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      className="h-12 w-12 rounded-l-xl object-cover"
                    />
                  ) : (
                    <span className="ml-2 my-2 flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.08] text-[#d4d4d4]">
                      <FileText className="h-4 w-4" />
                    </span>
                  )}
                  <div className="min-w-0 py-1.5">
                    <p className="max-w-[140px] truncate text-[12px] font-medium text-[#ECECEC]">
                      {att.name}
                    </p>
                    <p className="text-[10.5px] text-[#8e8e8e]">
                      {formatFileSize(att.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeAttachment(att.id)}
                    aria-label={`Remove ${att.name}`}
                    className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/55 text-[#d4d4d4] transition-colors hover:bg-black hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Main Input Row */}
          <div className="flex items-end gap-1.5 px-2.5 py-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.txt,.md,.csv,.json,.js,.jsx,.ts,.tsx,.py,.html,.css,.sql,.yaml,.yml,.xml,.log"
              onChange={handleFilesSelected}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach file or image"
              aria-label="Attach file or image"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#c4c4c4] transition-colors hover:bg-white/[0.09] hover:text-[#ECECEC]"
            >
              <Paperclip className="h-[18px] w-[18px]" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={isListening ? 'Listening…' : `Message ${modelName}`}
              aria-label="Message input"
              className="chat-scroll max-h-[200px] min-h-[36px] flex-1 resize-none bg-transparent px-1.5 py-[7px] text-[15px] leading-[1.5] text-[#ECECEC] placeholder-[#9a9a9a] outline-none"
            />

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={toggleVoice}
                title={isListening ? 'Stop voice input' : 'Voice input'}
                aria-label={isListening ? 'Stop voice input' : 'Voice input'}
                aria-pressed={isListening}
                className={`relative flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                  isListening
                    ? 'bg-red-500/20 text-red-400'
                    : 'text-[#c4c4c4] hover:bg-white/[0.09] hover:text-[#ECECEC]'
                }`}
              >
                {isListening && (
                  <span
                    className="animate-mic-ring pointer-events-none absolute inset-0 rounded-full border border-red-400/60"
                    aria-hidden="true"
                  />
                )}
                <Mic className="relative h-[18px] w-[18px]" />
              </button>

              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStop}
                  title="Stop generating"
                  aria-label="Stop generating"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ECECEC] text-[#171717] transition-transform hover:scale-[1.03] hover:bg-white active:scale-95"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={!canSend}
                  title="Send message"
                  aria-label="Send message"
                  className={`flex h-9 w-9 items-center justify-center rounded-full transition-all ${
                    canSend
                      ? 'bg-[#ECECEC] text-[#171717] hover:scale-[1.03] hover:bg-white active:scale-95'
                      : 'bg-white/[0.14] text-[#1f1f1f]'
                  }`}
                >
                  <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.3} />
                </button>
              )}
            </div>
          </div>
        </div>

        <p className="mt-2 text-center text-[11.5px] leading-tight text-[#8e8e8e]">
          AI can make mistakes. Consider checking important information.
        </p>
      </div>
    </div>
  );
};
