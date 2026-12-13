import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Cpu,
  PanelLeft,
  Plus,
  Share,
  Trash2,
  Zap,
} from 'lucide-react';
import { AI_MODELS, getModelById } from '../constants/models';
import { AILogo } from './AILogo';
import { BackgroundMode, ModelId } from '../types/chat';

interface HeaderProps {
  sidebarOpen: boolean;
  selectedModelId: ModelId;
  hasMessages: boolean;
  backgroundMode: BackgroundMode;
  onOpenSidebar: () => void;
  onOpenMobileSidebar: () => void;
  onNewChat: () => void;
  onSelectModel: (modelId: ModelId) => void;
  onShareChat: () => void;
  onClearConversation: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  sidebarOpen,
  selectedModelId,
  hasMessages,
  backgroundMode,
  onOpenSidebar,
  onOpenMobileSidebar,
  onNewChat,
  onSelectModel,
  onShareChat,
  onClearConversation,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const currentModel = getModelById(selectedModelId);
  const isAmbient = backgroundMode === 'ambient';

  useEffect(() => {
    if (!menuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  return (
    <header className="relative z-20 flex h-14 shrink-0 items-center justify-between px-3 sm:px-4">
      {/* Left section: Sidebar trigger + Model Selector */}
      <div className="flex items-center gap-1">
        {/* Mobile menu button */}
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open sidebar"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#b4b4b4] transition-colors hover:bg-white/[0.08] hover:text-[#ECECEC] md:hidden"
        >
          <PanelLeft className="h-[18px] w-[18px]" />
        </button>

        {/* Desktop collapsed sidebar controls */}
        {!sidebarOpen && (
          <div className="hidden items-center gap-0.5 md:flex">
            <button
              type="button"
              onClick={onOpenSidebar}
              title="Open sidebar"
              aria-label="Open sidebar"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#b4b4b4] transition-colors hover:bg-white/[0.08] hover:text-[#ECECEC]"
            >
              <PanelLeft className="h-[18px] w-[18px]" />
            </button>
            <button
              type="button"
              onClick={onNewChat}
              title="New chat"
              aria-label="New chat"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#b4b4b4] transition-colors hover:bg-white/[0.08] hover:text-[#ECECEC]"
            >
              <Plus className="h-[19px] w-[19px]" />
            </button>
          </div>
        )}

        {/* Model Selector Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-haspopup="listbox"
            aria-expanded={menuOpen}
            className="inline-flex h-9 items-center gap-2 rounded-xl px-2.5 text-[15.5px] font-medium tracking-[-0.01em] text-[#ECECEC] transition-colors hover:bg-white/[0.07]"
          >
            <AILogo size={20} className="shrink-0" />
            <span>{currentModel.name}</span>
            <ChevronDown
              className={`h-4 w-4 text-[#9a9a9a] transition-transform duration-150 ${
                menuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {menuOpen && (
            <div
              role="listbox"
              aria-label="Select AI model"
              className={`animate-scale-in absolute left-0 top-full mt-1.5 w-[min(324px,calc(100vw-64px))] overflow-hidden rounded-2xl border border-white/[0.11] p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.55)] ${
                isAmbient
                  ? 'bg-[#232326]/95 backdrop-blur-2xl'
                  : 'bg-[#2b2b2b]'
              }`}
            >
              {AI_MODELS.map((model) => {
                const active = model.id === selectedModelId;
                return (
                  <button
                    key={model.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      onSelectModel(model.id);
                      setMenuOpen(false);
                    }}
                    className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      active ? 'bg-white/[0.08]' : 'hover:bg-white/[0.05]'
                    }`}
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-[#ECECEC]">
                      {model.id === 'pro-4.0' ? (
                        <Cpu className="h-4 w-4" />
                      ) : (
                        <Zap className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-[14px] font-medium text-[#ECECEC]">
                          {model.name}
                        </span>
                        {model.badge && (
                          <span className="rounded-full bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-medium text-[#a3a3a3]">
                            {model.badge}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[12.5px] leading-snug text-[#9a9a9a]">
                        {model.description}
                      </p>
                    </div>
                    <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center">
                      {active && <Check className="h-4 w-4 text-[#ECECEC]" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right section: Share & Clear Conversation */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onShareChat}
          disabled={!hasMessages}
          title="Share chat"
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.12] px-3.5 text-[13px] font-medium text-[#ECECEC] transition-colors hover:bg-white/[0.08] disabled:border-white/[0.06] disabled:text-[#666] disabled:hover:bg-transparent"
        >
          <Share className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Share</span>
        </button>

        <button
          type="button"
          onClick={onClearConversation}
          disabled={!hasMessages}
          title="Clear conversation"
          aria-label="Clear conversation"
          className="flex h-9 w-9 items-center justify-center rounded-full text-[#b4b4b4] transition-colors hover:bg-white/[0.08] hover:text-[#ECECEC] disabled:text-[#555] disabled:hover:bg-transparent"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
};
