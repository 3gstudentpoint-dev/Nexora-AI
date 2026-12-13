import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { ChatSession } from '../types/chat';
import { chatToMarkdown } from '../utils/storage';

interface ShareModalProps {
  open: boolean;
  chat: ChatSession | null;
  onClose: () => void;
  onNotify: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  open,
  chat,
  onClose,
  onNotify,
}) => {
  const [copied, setCopied] = useState(false);

  const markdown = useMemo(() => (chat ? chatToMarkdown(chat) : ''), [chat]);

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !chat) return null;

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = markdown;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    onNotify('Conversation copied as Markdown', 'success');
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = chat.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'conversation';
    a.href = url;
    a.download = `${slug}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify('Downloaded Markdown transcript', 'success');
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="animate-scale-in w-full max-w-[480px] overflow-hidden rounded-2xl border border-white/[0.11] bg-[#212121] shadow-[0_24px_64px_rgba(0,0,0,0.6)]">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <h2 id="share-modal-title" className="text-[16px] font-semibold text-[#ECECEC]">
            Share chat
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9a9a9a] transition-colors hover:bg-white/[0.08] hover:text-[#ECECEC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          <p className="text-[13.5px] leading-relaxed text-[#a8a8a8]">
            Export <span className="font-medium text-[#ECECEC]">{chat.title}</span> ({chat.messages.length}{' '}
            {chat.messages.length === 1 ? 'message' : 'messages'}) as a formatted Markdown transcript to share anywhere.
          </p>

          <div className="chat-scroll mt-4 max-h-52 overflow-y-auto rounded-xl border border-white/[0.08] bg-[#161616] p-3.5 font-mono text-[11.5px] leading-relaxed text-[#b4b4b4]">
            <pre className="whitespace-pre-wrap break-words">{markdown}</pre>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-2 rounded-full border border-white/[0.14] px-4 py-2 text-[13px] font-medium text-[#ECECEC] transition-colors hover:bg-white/[0.07]"
            >
              <Download className="h-3.5 w-3.5" />
              Download .md
            </button>
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center gap-2 rounded-full bg-[#ECECEC] px-4 py-2 text-[13px] font-medium text-[#171717] transition-colors hover:bg-white"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Markdown
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
