import React, { useEffect, useState } from 'react';
import {
  Check,
  Cpu,
  Monitor,
  RotateCcw,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { AI_MODELS, APP_NAME, DEFAULT_SYSTEM_INSTRUCTION } from '../constants/models';
import { AccessMode, AppSettings, BackgroundMode, ModelId } from '../types/chat';
import ambientBg from '../assets/ambient-4k.jpg';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  accessMode: AccessMode;
  onClose: () => void;
  onSave: (next: AppSettings) => void;
  onChangeBackground: (mode: BackgroundMode) => void;
  onRequestClearAll: () => void;
}

type SettingsTab = 'general' | 'api' | 'profile';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  accessMode,
  onClose,
  onSave,
  onChangeBackground,
  onRequestClearAll,
}) => {
  const [tab, setTab] = useState<SettingsTab>('api');
  const [draft, setDraft] = useState<AppSettings>(settings);

  useEffect(() => {
    if (open) {
      setDraft(settings);
    }
    // Only sync draft when modal opens so live background previews don't overwrite unsaved edits
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const updateBackground = (mode: BackgroundMode) => {
    setDraft((prev) => ({ ...prev, backgroundMode: mode }));
    // Apply background mode immediately without committing unrelated draft fields
    onChangeBackground(mode);
  };

  const updateModel = (modelId: ModelId) => {
    setDraft((prev) => ({ ...prev, modelId }));
  };

  const handleSave = () => {
    onSave({
      ...draft,
      apiKey: '',
      userName: draft.userName.trim() || 'Alex Morgan',
      systemInstruction: draft.systemInstruction.trim() || DEFAULT_SYSTEM_INSTRUCTION,
    });
    onClose();
  };

  const navItems: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'api', label: 'AI Model', icon: <Cpu className="h-4 w-4" /> },
    { id: 'general', label: 'Appearance', icon: <Monitor className="h-4 w-4" /> },
    { id: 'profile', label: 'Profile & Data', icon: <User className="h-4 w-4" /> },
  ];

  const status = {
    checking: {
      title: 'Connecting to Nexora AI...',
      body: 'Checking the server connection. If this takes long, refresh the page.',
      tone: 'text-amber-200/90',
      dot: 'bg-amber-400/80',
    },
    hosted: {
      title: 'Nexora AI is ready',
      body: 'The Gemini API key is configured on the server. Visitors can chat without entering any key.',
      tone: 'text-emerald-200/90',
      dot: 'bg-emerald-400',
    },
    setup_required: {
      title: 'One-time setup required',
      body: 'Add GEMINI_API_KEY in your hosting Environment Variables (server-side) and redeploy. After that, Nexora AI will work for everyone automatically.',
      tone: 'text-rose-200/90',
      dot: 'bg-rose-400/80',
    },
    unavailable: {
      title: 'Connection unavailable',
      body: 'Nexora AI could not reach the server right now. Check your connection and try again.',
      tone: 'text-amber-200/90',
      dot: 'bg-amber-400/80',
    },
  }[accessMode];

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="animate-scale-in flex max-h-[88vh] w-full max-w-[660px] flex-col overflow-hidden rounded-2xl border border-white/[0.11] bg-[#212121] shadow-[0_28px_80px_rgba(0,0,0,0.65)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <h2 id="settings-modal-title" className="text-[17px] font-semibold text-[#ECECEC]">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9a9a9a] transition-colors hover:bg-white/[0.08] hover:text-[#ECECEC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          {/* Side Tabs */}
          <nav
            className="flex shrink-0 gap-1 border-b border-white/[0.08] p-2 sm:w-[190px] sm:flex-col sm:border-b-0 sm:border-r sm:p-3.5"
            aria-label="Settings sections"
          >
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex min-w-0 flex-1 items-center justify-center rounded-xl py-2 text-[11.5px] font-medium transition-colors sm:flex-none sm:justify-start sm:gap-2.5 sm:px-3 sm:text-[13.5px] ${
                    active
                      ? 'bg-white/[0.1] text-[#ECECEC]'
                      : 'text-[#a3a3a3] hover:bg-white/[0.05] hover:text-[#ECECEC]'
                  }`}
                >
                  <span className="hidden sm:inline-flex">{item.icon}</span>
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Panel Content */}
          <div className="chat-scroll flex-1 overflow-y-auto p-5 sm:p-6">
            {tab === 'api' && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-white/[0.1] bg-white/[0.035] p-4">
                  <div className="flex items-start gap-3">
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${status.dot}`} />
                    <div>
                      <p className={`text-[13.5px] font-medium ${status.tone}`}>{status.title}</p>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-[#b4b4b4]">{status.body}</p>
                      {accessMode === 'setup_required' && (
                        <div className="mt-3 rounded-xl border border-white/[0.08] bg-black/20 px-3 py-2.5 font-mono text-[11.5px] text-[#d4d4d4]">
                          GEMINI_API_KEY=your_key_here
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-[13.5px] font-medium text-[#ECECEC]">
                    Default Model
                  </label>
                  <div className="mt-2.5 grid grid-cols-1 gap-2">
                    {AI_MODELS.map((model) => {
                      const active = draft.modelId === model.id;
                      return (
                        <button
                          key={model.id}
                          type="button"
                          onClick={() => updateModel(model.id)}
                          className={`flex items-start justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors ${
                            active
                              ? 'border-white/30 bg-white/[0.08]'
                              : 'border-white/[0.09] bg-[#1a1a1a] hover:border-white/20 hover:bg-white/[0.04]'
                          }`}
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="text-[13.5px] font-medium text-[#ECECEC]">
                                {model.name}
                              </span>
                              <span className="font-mono text-[11px] text-[#8e8e8e]">
                                {model.geminiModel}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[12px] text-[#9a9a9a]">
                              {model.description}
                            </p>
                          </div>
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              active
                                ? 'border-[#ECECEC] bg-[#ECECEC] text-[#171717]'
                                : 'border-white/25'
                            }`}
                          >
                            {active && <Check className="h-3 w-3" strokeWidth={2.8} />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="system-instruction"
                      className="text-[13.5px] font-medium text-[#ECECEC]"
                    >
                      System Instruction
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          systemInstruction: DEFAULT_SYSTEM_INSTRUCTION,
                        }))
                      }
                      className="inline-flex items-center gap-1 text-[11.5px] text-[#9a9a9a] hover:text-[#ECECEC]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset default
                    </button>
                  </div>
                  <textarea
                    id="system-instruction"
                    rows={5}
                    value={draft.systemInstruction}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, systemInstruction: e.target.value }))
                    }
                    className="chat-scroll mt-2 w-full resize-y rounded-xl border border-white/[0.12] bg-[#171717] p-3 text-[12.5px] leading-relaxed text-[#dedede] outline-none transition-colors focus:border-white/35"
                  />
                </div>
              </div>
            )}

            {tab === 'general' && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-[13.5px] font-medium text-[#ECECEC]">
                    Background Theme
                  </h3>
                  <p className="mt-1 text-[12.5px] text-[#8e8e8e]">
                    Switch between the minimalist 4K glassmorphic wallpaper and classic solid charcoal dark mode.
                  </p>

                  <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {/* 4K Ambient Glass */}
                    <button
                      type="button"
                      onClick={() => updateBackground('ambient')}
                      className={`group flex flex-col overflow-hidden rounded-2xl border text-left transition-all ${
                        draft.backgroundMode === 'ambient'
                          ? 'border-white/40 ring-1 ring-white/25'
                          : 'border-white/[0.1] hover:border-white/25'
                      }`}
                    >
                      <div className="relative h-24 w-full overflow-hidden bg-[#111]">
                        <img
                          src={ambientBg}
                          alt="4K Ambient Glass preview"
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 bg-[#19191b]/45 backdrop-blur-[3px]" />
                        <div className="absolute inset-x-3 bottom-3 flex flex-col gap-1.5">
                          <div className="ml-auto h-2.5 w-2/3 rounded-full bg-white/20" />
                          <div className="h-2.5 w-4/5 rounded-full bg-white/12" />
                        </div>
                      </div>
                      <div className="flex items-center justify-between bg-[#191919] px-3.5 py-2.5">
                        <div>
                          <div className="text-[13px] font-medium text-[#ECECEC]">
                            4K Ambient Glass
                          </div>
                          <div className="text-[11px] text-[#8e8e8e]">
                            Subtle mesh + 24px blur
                          </div>
                        </div>
                        {draft.backgroundMode === 'ambient' && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#ECECEC] text-[#171717]">
                            <Check className="h-3 w-3" strokeWidth={2.8} />
                          </span>
                        )}
                      </div>
                    </button>

                    {/* Pure ChatGPT Dark */}
                    <button
                      type="button"
                      onClick={() => updateBackground('pure')}
                      className={`group flex flex-col overflow-hidden rounded-2xl border text-left transition-all ${
                        draft.backgroundMode === 'pure'
                          ? 'border-white/40 ring-1 ring-white/25'
                          : 'border-white/[0.1] hover:border-white/25'
                      }`}
                    >
                      <div className="relative flex h-24 w-full overflow-hidden">
                        <div className="h-full w-1/4 bg-[#171717] border-r border-white/[0.06]" />
                        <div className="relative flex-1 bg-[#212121]">
                          <div className="absolute inset-x-3 bottom-3 flex flex-col gap-1.5">
                            <div className="ml-auto h-2.5 w-2/3 rounded-full bg-[#2f2f2f]" />
                            <div className="h-2.5 w-4/5 rounded-full bg-white/10" />
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between bg-[#191919] px-3.5 py-2.5">
                        <div>
                          <div className="text-[13px] font-medium text-[#ECECEC]">
                            Pure ChatGPT Dark
                          </div>
                          <div className="text-[11px] text-[#8e8e8e]">
                            Classic #212121 charcoal
                          </div>
                        </div>
                        {draft.backgroundMode === 'pure' && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#ECECEC] text-[#171717]">
                            <Check className="h-3 w-3" strokeWidth={2.8} />
                          </span>
                        )}
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {tab === 'profile' && (
              <div className="space-y-6">
                <div>
                  <label
                    htmlFor="profile-name"
                    className="text-[13.5px] font-medium text-[#ECECEC]"
                  >
                    Display Name
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    maxLength={40}
                    value={draft.userName}
                    onChange={(e) => setDraft((prev) => ({ ...prev, userName: e.target.value }))}
                    placeholder="Your name"
                    className="mt-2 w-full rounded-xl border border-white/[0.12] bg-[#171717] px-3.5 py-2.5 text-[13.5px] text-[#ECECEC] placeholder-[#5e5e5e] outline-none transition-colors focus:border-white/35"
                  />
                </div>

                <div className="border-t border-white/[0.08] pt-5">
                  <h3 className="text-[13.5px] font-medium text-[#ECECEC]">
                    Chat History
                  </h3>
                  <p className="mt-1 text-[12.5px] text-[#8e8e8e]">
                    All conversations are saved locally in your browser. Deleting them cannot be undone.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onRequestClearAll();
                    }}
                    className="mt-3 inline-flex items-center gap-2 rounded-full border border-red-500/35 bg-red-500/10 px-4 py-2 text-[13px] font-medium text-red-300 transition-colors hover:bg-red-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete all chats
                  </button>
                </div>

                <div className="border-t border-white/[0.08] pt-5">
                  <p className="text-[12px] text-[#8e8e8e]">
                    {APP_NAME} uses the server&apos;s Gemini key (Option B). Visitors never need to enter an API key.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-white/[0.14] px-4 py-2 text-[13px] font-medium text-[#ECECEC] transition-colors hover:bg-white/[0.07]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="rounded-full bg-[#ECECEC] px-5 py-2 text-[13px] font-medium text-[#171717] transition-colors hover:bg-white"
          >
            Save changes
          </button>
        </div>
      </div>
    </div>
  );
};
