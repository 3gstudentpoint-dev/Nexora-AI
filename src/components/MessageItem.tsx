import React, { useState, memo } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FileText,
  KeyRound,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { BackgroundMode, ChatMessage, FeedbackRating } from '../types/chat';
import { formatFileSize } from '../utils/storage';
import { AILogo } from './AILogo';
import { MarkdownRenderer } from './MarkdownRenderer';

interface MessageItemProps {
  message: ChatMessage;
  isStreaming: boolean;
  isLatestAssistant: boolean;
  backgroundMode: BackgroundMode;
  onRegenerate: (messageId: string) => void;
  onFeedback: (messageId: string, rating: FeedbackRating) => void;
  onOpenSettings?: () => void;
  onNotify: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}

export const MessageItem: React.FC<MessageItemProps> = memo(
  ({
    message,
    isStreaming,
    isLatestAssistant,
    backgroundMode,
    onRegenerate,
    onFeedback,
    onOpenSettings,
    onNotify,
  }) => {
    const [copied, setCopied] = useState(false);
    const isAmbient = backgroundMode === 'ambient';

    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(message.content);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = message.content;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      onNotify('Copied to clipboard');
      window.setTimeout(() => setCopied(false), 1800);
    };

    if (message.role === 'user') {
      const hasAttachments = message.attachments && message.attachments.length > 0;
      return (
        <div className="animate-fade-up flex w-full justify-end py-3">
          <div className="flex max-w-[85%] flex-col items-end gap-2 sm:max-w-[78%]">
            {hasAttachments && (
              <div className="flex flex-wrap justify-end gap-2">
                {message.attachments!.map((att) =>
                  att.kind === 'image' && att.previewUrl ? (
                    <div
                      key={att.id}
                      className="overflow-hidden rounded-2xl border border-white/[0.1] bg-[#1f1f1f]"
                    >
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        className="max-h-56 max-w-[260px] object-cover"
                      />
                    </div>
                  ) : (
                    <div
                      key={att.id}
                      className="flex items-center gap-2.5 rounded-xl border border-white/[0.1] bg-[#262626] px-3 py-2 text-left"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.08] text-[#d4d4d4]">
                        <FileText className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="max-w-[180px] truncate text-[12.5px] font-medium text-[#ECECEC]">
                          {att.name}
                        </p>
                        <p className="text-[11px] text-[#8e8e8e]">
                          {formatFileSize(att.size)}
                        </p>
                      </div>
                    </div>
                  )
                )}
              </div>
            )}

            {message.content.trim().length > 0 && (
              <div
                className={`rounded-3xl px-5 py-2.5 text-[15.5px] leading-[1.6] text-[#ECECEC] ${
                  isAmbient
                    ? 'border border-white/[0.07] bg-[#2f2f2f]/85 backdrop-blur-md'
                    : 'bg-[#2f2f2f]'
                }`}
              >
                <p className="whitespace-pre-wrap break-words">{message.content}</p>
              </div>
            )}
          </div>
        </div>
      );
    }

    // Assistant message
    const showEmptyThinking = isStreaming && message.content.length === 0;

    return (
      <div className="group animate-fade-up flex w-full items-start gap-3.5 py-4 sm:gap-4">
        <div
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[#ECECEC] ${
            message.isError
              ? 'border-red-500/35 bg-red-500/10 text-red-300'
              : isAmbient
              ? 'border-white/[0.14] bg-white/[0.05]'
              : 'border-white/[0.12] bg-[#212121]'
          }`}
        >
          {message.isError ? (
            <AlertCircle className="h-4 w-4" />
          ) : (
            <AILogo size={18} />
          )}
        </div>

        <div className="min-w-0 flex-1">
          {message.isError ? (
            <div className="rounded-2xl border border-red-500/25 bg-red-500/[0.08] px-4 py-3 text-[14px] text-red-200">
              <p className="leading-relaxed">{message.content}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onRegenerate(message.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/25 bg-red-500/10 px-3 py-1.5 text-[12.5px] font-medium text-red-100 transition-colors hover:bg-red-500/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry
                </button>
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-[12.5px] font-medium text-[#ECECEC] transition-colors hover:bg-white/[0.1]"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Open Settings
                  </button>
                )}
              </div>
            </div>
          ) : showEmptyThinking ? (
            <div className="flex h-7 items-center" aria-label="Generating response">
              <span className="streaming-dot animate-cursor-pulse !ml-0" />
            </div>
          ) : (
            <>
              {message.isPreview && !isStreaming && (
                <div className="mb-3 inline-flex flex-wrap items-center gap-2 rounded-full border border-amber-400/20 bg-amber-400/[0.07] px-3 py-1 text-[11.5px] text-amber-100/90">
                  <span>Setup required</span>
                  {onOpenSettings && (
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="font-medium text-[#ECECEC] underline decoration-white/30 underline-offset-2 transition-colors hover:decoration-white"
                    >
                      Open Settings
                    </button>
                  )}
                </div>
              )}

              <div className="relative">
                <MarkdownRenderer content={message.content} />
                {isStreaming && (
                  <span
                    className="streaming-dot animate-cursor-pulse"
                    aria-hidden="true"
                  />
                )}
              </div>

              {/* Action bar under completed AI messages */}
              {!isStreaming && message.content.length > 0 && (
                <div
                  className={`mt-2.5 flex items-center gap-0.5 text-[#9a9a9a] transition-opacity duration-150 ${
                    isLatestAssistant
                      ? 'opacity-100'
                      : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={handleCopy}
                    title="Copy response"
                    aria-label="Copy response"
                    className="flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-white/[0.08] hover:text-[#ECECEC]"
                  >
                    {copied ? (
                      <Check className="h-[15px] w-[15px] text-emerald-400" />
                    ) : (
                      <Copy className="h-[15px] w-[15px]" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onRegenerate(message.id)}
                    title="Regenerate response"
                    aria-label="Regenerate response"
                    className="flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-white/[0.08] hover:text-[#ECECEC]"
                  >
                    <RotateCcw className="h-[15px] w-[15px]" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onFeedback(
                        message.id,
                        message.feedback === 'up' ? null : 'up'
                      )
                    }
                    title="Good response"
                    aria-label="Good response"
                    aria-pressed={message.feedback === 'up'}
                    className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-white/[0.08] ${
                      message.feedback === 'up'
                        ? 'text-emerald-400'
                        : 'hover:text-[#ECECEC]'
                    }`}
                  >
                    <ThumbsUp className="h-[15px] w-[15px]" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onFeedback(
                        message.id,
                        message.feedback === 'down' ? null : 'down'
                      )
                    }
                    title="Bad response"
                    aria-label="Bad response"
                    aria-pressed={message.feedback === 'down'}
                    className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-white/[0.08] ${
                      message.feedback === 'down'
                        ? 'text-rose-400'
                        : 'hover:text-[#ECECEC]'
                    }`}
                  >
                    <ThumbsDown className="h-[15px] w-[15px]" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  }
);

MessageItem.displayName = 'MessageItem';
