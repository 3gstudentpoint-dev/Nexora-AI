import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  MessageSquare,
  PanelLeftClose,
  Pencil,
  Plus,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { AccessMode, BackgroundMode, ChatSession } from '../types/chat';
import { groupChatsByDate } from '../utils/storage';
import { AILogo } from './AILogo';

interface SidebarProps {
  chats: ChatSession[];
  activeChatId: string | null;
  isOpen: boolean;
  isMobileOpen: boolean;
  userName: string;
  accessMode: AccessMode;
  backgroundMode: BackgroundMode;
  onToggleDesktop: () => void;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  onRenameChat: (id: string, title: string) => void;
  onRequestDeleteChat: (chat: ChatSession) => void;
  onOpenSettings: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const Sidebar: React.FC<SidebarProps> = ({
  chats,
  activeChatId,
  isOpen,
  isMobileOpen,
  userName,
  accessMode,
  backgroundMode,
  onToggleDesktop,
  onCloseMobile,
  onNewChat,
  onSelectChat,
  onRenameChat,
  onRequestDeleteChat,
  onOpenSettings,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const editInputRef = useRef<HTMLInputElement | null>(null);

  const groups = useMemo(() => groupChatsByDate(chats), [chats]);
  const isAmbient = backgroundMode === 'ambient';
  const accessLabel = {
    checking: 'Connecting...',
    hosted: 'Nexora ready',
    unavailable: 'Connection unavailable',
    setup_required: 'Setup required',
  }[accessMode];

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  const startRename = (chat: ChatSession, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(chat.id);
    setDraftTitle(chat.title);
  };

  const commitRename = () => {
    if (!editingId) return;
    const trimmed = draftTitle.trim();
    if (trimmed) {
      onRenameChat(editingId, trimmed);
    }
    setEditingId(null);
    setDraftTitle('');
  };

  const cancelRename = () => {
    setEditingId(null);
    setDraftTitle('');
  };

  const renderContent = (mobile: boolean) => (
    <div
      className={`flex h-full w-[260px] flex-col border-r border-white/[0.06] ${
        isAmbient ? 'glass-sidebar' : 'bg-[#171717]'
      }`}
    >
      {/* Top Controls */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-1 px-3">
        <div className="flex min-w-0 items-center gap-2" aria-label="Nexora AI">
          <AILogo size={24} className="shrink-0" />
          <span className="bg-gradient-to-r from-[#C85CF2] via-[#8F8BF5] to-[#14C9F3] bg-clip-text text-[14.5px] font-semibold tracking-[-0.01em] text-transparent">
            Nexora AI
          </span>
        </div>

        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={mobile ? onCloseMobile : onToggleDesktop}
            title={mobile ? 'Close sidebar' : 'Close sidebar'}
            aria-label="Close sidebar"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#b4b4b4] transition-colors hover:bg-white/[0.08] hover:text-[#ECECEC]"
          >
            {mobile ? <X className="h-[18px] w-[18px]" /> : <PanelLeftClose className="h-[18px] w-[18px]" />}
          </button>

          <button
            type="button"
            onClick={() => {
              onNewChat();
              if (mobile) onCloseMobile();
            }}
            title="New chat"
            aria-label="New chat"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#b4b4b4] transition-colors hover:bg-white/[0.08] hover:text-[#ECECEC]"
          >
            <Plus className="h-[18px] w-[18px]" strokeWidth={2} />
          </button>
        </div>
      </div>

      {/* Grouped Chat History */}
      <div className="sidebar-scroll flex-1 overflow-y-auto px-2 pb-3 pt-1">
        {groups.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <MessageSquare className="mb-2.5 h-5 w-5 text-[#666]" />
            <p className="text-[13px] text-[#8e8e8e]">No conversations yet</p>
            <p className="mt-0.5 text-[12px] text-[#6b6b6b]">Start a new chat to begin</p>
          </div>
        ) : (
          <div className="space-y-5">
            {groups.map((group) => (
              <div key={group.label}>
                <h3 className="px-2.5 pb-1.5 pt-1 text-[11.5px] font-medium tracking-wide text-[#8e8e8e]">
                  {group.label}
                </h3>
                <ul className="space-y-0.5">
                  {group.items.map((chat) => {
                    const isActive = chat.id === activeChatId;
                    const isEditing = editingId === chat.id;

                    return (
                      <li key={chat.id}>
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            if (isEditing) return;
                            onSelectChat(chat.id);
                            if (mobile) onCloseMobile();
                          }}
                          onKeyDown={(e) => {
                            if (isEditing) return;
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSelectChat(chat.id);
                              if (mobile) onCloseMobile();
                            }
                          }}
                          className={`group relative flex h-9 w-full items-center rounded-lg px-2.5 text-[13.5px] transition-colors ${
                            isActive
                              ? 'bg-white/[0.1] text-[#ECECEC]'
                              : 'text-[#d4d4d4] hover:bg-white/[0.06] hover:text-[#ECECEC]'
                          }`}
                        >
                          {isEditing ? (
                            <div
                              className="flex w-full items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                ref={editInputRef}
                                type="text"
                                value={draftTitle}
                                onChange={(e) => setDraftTitle(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') commitRename();
                                  if (e.key === 'Escape') cancelRename();
                                }}
                                onBlur={commitRename}
                                maxLength={80}
                                className="w-full min-w-0 rounded border border-white/25 bg-[#262626] px-1.5 py-0.5 text-[13px] text-[#ECECEC] outline-none focus:border-white/50"
                              />
                              <button
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  commitRename();
                                }}
                                aria-label="Save title"
                                className="rounded p-1 text-[#b4b4b4] hover:bg-white/10 hover:text-white"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <>
                              <span className="sidebar-item-mask flex-1 overflow-hidden whitespace-nowrap pr-2">
                                {chat.title}
                              </span>
                              <div
                                className={`ml-auto flex shrink-0 items-center gap-0.5 transition-opacity ${
                                  isActive
                                    ? 'opacity-100'
                                    : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => startRename(chat, e)}
                                  title="Rename"
                                  aria-label={`Rename ${chat.title}`}
                                  className="rounded-md p-1 text-[#a3a3a3] transition-colors hover:bg-white/[0.1] hover:text-[#ECECEC]"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onRequestDeleteChat(chat);
                                  }}
                                  title="Delete"
                                  aria-label={`Delete ${chat.title}`}
                                  className="rounded-md p-1 text-[#a3a3a3] transition-colors hover:bg-red-500/15 hover:text-red-400"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom User Profile & Settings */}
      <div className="shrink-0 border-t border-white/[0.06] p-2">
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            if (mobile) onCloseMobile();
          }}
          className="group flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white/[0.07]"
          aria-label="Open settings"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#3a3a3c] text-[12px] font-semibold text-[#ECECEC] ring-1 ring-white/10">
            {getInitials(userName)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13.5px] font-medium text-[#ECECEC]">
              {userName}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-[#8e8e8e]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  accessMode === 'hosted'
                    ? 'bg-emerald-400'
                    : accessMode === 'checking'
                    ? 'bg-amber-400/80'
                    : 'bg-rose-400/80'
                }`}
              />
              <span className="truncate">{accessLabel}</span>
            </div>
          </div>
          <Settings className="h-4 w-4 shrink-0 text-[#8e8e8e] transition-transform duration-200 group-hover:rotate-45 group-hover:text-[#ECECEC]" />
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden h-full shrink-0 overflow-hidden transition-[width] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] md:block ${
          isOpen ? 'w-[260px]' : 'w-0'
        }`}
        aria-label="Chat history sidebar"
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Slide-over Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="animate-fade-in fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full shadow-2xl" aria-label="Mobile navigation">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
