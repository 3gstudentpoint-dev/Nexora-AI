import React, { useEffect } from 'react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="animate-scale-in w-full max-w-[400px] rounded-2xl border border-white/[0.1] bg-[#242424] p-6 shadow-[0_24px_64px_rgba(0,0,0,0.6)]">
        <h2 id="confirm-dialog-title" className="text-[17px] font-semibold text-[#ECECEC]">
          {title}
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed text-[#b4b4b4]">{description}</p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-white/[0.14] px-4 py-2 text-[13.5px] font-medium text-[#ECECEC] transition-colors hover:bg-white/[0.07]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-full px-4 py-2 text-[13.5px] font-medium transition-colors ${
              destructive
                ? 'bg-[#e03e3e] text-white hover:bg-[#c83232]'
                : 'bg-[#ECECEC] text-[#171717] hover:bg-white'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
