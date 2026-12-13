import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import ambientBg from './assets/ambient-4k.jpg';
import { getModelById } from './constants/models';
import { getAccessMode, SetupRequiredError, streamGeminiResponse } from './services/gemini';
import {
  AccessMode,
  AppSettings,
  Attachment,
  ChatMessage,
  ChatSession,
  FeedbackRating,
  GeminiSignature,
  ModelId,
  ToastItem,
} from './types/chat';
import {
  deriveChatTitle,
  generateId,
  loadChats,
  loadSettings,
  saveChats,
  saveSettings,
} from './utils/storage';
import { ChatInput } from './components/ChatInput';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Header } from './components/Header';
import { MessageItem } from './components/MessageItem';
import { SettingsModal } from './components/SettingsModal';
import { ShareModal } from './components/ShareModal';
import { Sidebar } from './components/Sidebar';
import { WelcomeScreen } from './components/WelcomeScreen';

export function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [accessMode, setAccessMode] = useState<AccessMode>('checking');
  const [chats, setChats] = useState<ChatSession[]>(() => loadChats());
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [streamingState, setStreamingState] = useState<{
    chatId: string;
    messageId: string;
  } | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [pendingDeleteChat, setPendingDeleteChat] = useState<ChatSession | null>(null);
  const [confirmClearCurrent, setConfirmClearCurrent] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [showScrollButton, setShowScrollButton] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const shouldAutoScrollRef = useRef(true);
  const abortControllerRef = useRef<AbortController | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const pendingBufferRef = useRef('');
  const streamDoneRef = useRef(false);
  const activeStreamTargetRef = useRef<{ chatId: string; messageId: string } | null>(null);

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeChatId) ?? null,
    [chats, activeChatId]
  );

  const currentModel = useMemo(
    () => getModelById(settings.modelId),
    [settings.modelId]
  );

  const isStreaming = streamingState !== null;
  const isAmbient = settings.backgroundMode === 'ambient';

  // Persist chats in localStorage (debounced while streaming to keep typing smooth)
  const chatsRef = useRef(chats);
  chatsRef.current = chats;

  useEffect(() => {
    if (isStreaming) {
      const timer = window.setTimeout(() => saveChats(chatsRef.current), 400);
      return () => window.clearTimeout(timer);
    }
    saveChats(chats);
  }, [chats, isStreaming]);

  useEffect(() => {
    const flushOnUnload = () => saveChats(chatsRef.current);
    window.addEventListener('beforeunload', flushOnUnload);
    return () => window.removeEventListener('beforeunload', flushOnUnload);
  }, []);

  useEffect(() => {
    void getAccessMode().then(setAccessMode);
  }, []);

  // Toast helper
  const notify = useCallback(
    (message: string, tone: ToastItem['tone'] = 'neutral') => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 2400);
    },
    []
  );

  // Clean up timers and streams on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      if (typingTimerRef.current !== null) {
        window.clearInterval(typingTimerRef.current);
      }
    };
  }, []);

  // Scroll tracking
  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 120;
    shouldAutoScrollRef.current = nearBottom;
    setShowScrollButton(!nearBottom && el.scrollHeight > el.clientHeight + 200);
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    shouldAutoScrollRef.current = true;
    setShowScrollButton(false);
  }, []);

  // Auto-scroll when switching chats
  useEffect(() => {
    shouldAutoScrollRef.current = true;
    setShowScrollButton(false);
    const frame = window.requestAnimationFrame(() => {
      scrollToBottom('auto');
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeChatId, scrollToBottom]);

  // Auto-scroll as messages append/stream
  const activeMessages = activeChat?.messages ?? [];
  const lastMessageContent = activeMessages[activeMessages.length - 1]?.content ?? '';

  useEffect(() => {
    if (shouldAutoScrollRef.current && activeMessages.length > 0) {
      const el = scrollContainerRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }
  }, [activeMessages.length, lastMessageContent]);

  const appendToMessage = useCallback(
    (chatId: string, messageId: string, delta: string) => {
      if (!delta) return;
      setChats((prev) =>
        prev.map((chat) => {
          if (chat.id !== chatId) return chat;
          return {
            ...chat,
            updatedAt: Date.now(),
            messages: chat.messages.map((m) =>
              m.id === messageId ? { ...m, content: m.content + delta } : m
            ),
          };
        })
      );
    },
    []
  );

  const updateMessage = useCallback(
    (chatId: string, messageId: string, patch: Partial<ChatMessage>) => {
      setChats((prev) =>
        prev.map((chat) => {
          if (chat.id !== chatId) return chat;
          return {
            ...chat,
            updatedAt: Date.now(),
            messages: chat.messages.map((m) =>
              m.id === messageId ? { ...m, ...patch } : m
            ),
          };
        })
      );
    },
    []
  );

  const clearTypingLoop = useCallback(() => {
    if (typingTimerRef.current !== null) {
      window.clearInterval(typingTimerRef.current);
      typingTimerRef.current = null;
    }
  }, []);

  const stopGenerating = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    clearTypingLoop();
    pendingBufferRef.current = '';
    streamDoneRef.current = true;
    activeStreamTargetRef.current = null;
    setStreamingState(null);
  }, [clearTypingLoop]);

  const runAssistantStream = useCallback(
    async (
      chatId: string,
      assistantMessageId: string,
      historyMessages: ChatMessage[],
      modelId: ModelId
    ) => {
      // Cancel any previous active stream
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      clearTypingLoop();

      const controller = new AbortController();
      abortControllerRef.current = controller;
      pendingBufferRef.current = '';
      streamDoneRef.current = false;
      activeStreamTargetRef.current = { chatId, messageId: assistantMessageId };
      setStreamingState({ chatId, messageId: assistantMessageId });

      const model = getModelById(modelId);
      let signatures: GeminiSignature[] = [];
      const enqueue = (delta: string) => {
        if (!controller.signal.aborted) pendingBufferRef.current += delta;
      };

      // Smooth word-by-word draining loop for ChatGPT-like cadence
      typingTimerRef.current = window.setInterval(() => {
        const target = activeStreamTargetRef.current;
        if (!target) {
          clearTypingLoop();
          return;
        }

        const buf = pendingBufferRef.current;
        if (buf.length === 0) {
          if (streamDoneRef.current) {
            clearTypingLoop();
            if (signatures.length) {
              updateMessage(chatId, assistantMessageId, { geminiSignatures: signatures });
            }
            activeStreamTargetRef.current = null;
            setStreamingState(null);
          }
          return;
        }

        // Adapt drain speed gracefully so fast/large chunks stay crisp and never lag
        let takeCount = 1;
        if (buf.length > 400) takeCount = 10;
        else if (buf.length > 180) takeCount = 5;
        else if (buf.length > 60) takeCount = 3;
        else if (streamDoneRef.current) takeCount = 4;

        let idx = 0;
        let words = 0;
        while (idx < buf.length && words < takeCount) {
          // Consume non-whitespace then trailing whitespace as one visual token
          while (idx < buf.length && !/\s/.test(buf[idx])) idx++;
          while (idx < buf.length && /\s/.test(buf[idx])) idx++;
          words++;
        }

        const slice = buf.slice(0, Math.max(1, idx));
        pendingBufferRef.current = buf.slice(slice.length);
        appendToMessage(target.chatId, target.messageId, slice);
      }, 20);

      try {
        const mode = await getAccessMode();
        if (controller.signal.aborted) return;
        setAccessMode(mode);

        if (mode === 'unavailable') {
          throw new Error('Cannot reach the chat service. Check your connection and retry.');
        }

        if (mode === 'setup_required') {
          throw new SetupRequiredError(
            'Nexora AI setup is not complete yet. Add GEMINI_API_KEY in your hosting Environment Variables (server-side) and redeploy. After that, Nexora AI will work for everyone automatically.'
          );
        }

        signatures = await streamGeminiResponse({
          model: model.geminiModel,
          messages: historyMessages,
          systemInstruction: settings.systemInstruction,
          signal: controller.signal,
          onChunk: enqueue,
        });

        if (!controller.signal.aborted) streamDoneRef.current = true;
      } catch (err) {
        if (controller.signal.aborted) return;

        clearTypingLoop();
        pendingBufferRef.current = '';
        streamDoneRef.current = true;
        activeStreamTargetRef.current = null;
        setStreamingState(null);

        const isSetup = err instanceof SetupRequiredError;
        const message =
          isSetup
            ? err.message
            : err instanceof Error
            ? err.message
            : 'Something went wrong while generating a response.';
        updateMessage(chatId, assistantMessageId, {
          content: isSetup
            ? `## ${message}\n\n### One-time setup (Option B)\n1. Open your hosting dashboard (Vercel / Render / Railway / your server).\n2. Add Environment Variable:\n   - **Name:** \`GEMINI_API_KEY\`\n   - **Value:** your Gemini API key\n3. Redeploy the project.\n4. Refresh this page. After that, **everyone** can use Nexora AI without entering any key.\n\n> This is the only time setup is needed. Do not share your API key in chat or put it in frontend code.`
            : message,
          isError: !isSetup,
          isPreview: false,
        });
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
    [
      appendToMessage,
      clearTypingLoop,
      settings.systemInstruction,
      updateMessage,
    ]
  );

  const handleSendMessage = useCallback(
    (text: string, attachments: Attachment[] = []) => {
      const trimmed = text.trim();
      if (!trimmed && attachments.length === 0) return;
      if (isStreaming) return;

      const now = Date.now();
      const userMessage: ChatMessage = {
        id: generateId('msg'),
        role: 'user',
        content: trimmed,
        createdAt: now,
        attachments: attachments.length > 0 ? attachments : undefined,
      };

      const assistantMessage: ChatMessage = {
        id: generateId('msg'),
        role: 'assistant',
        content: '',
        createdAt: now + 1,
        modelId: settings.modelId,
      };

      let targetChatId = activeChatId;
      let historyForRequest: ChatMessage[] = [];

      if (!targetChatId || !chats.some((c) => c.id === targetChatId)) {
        targetChatId = generateId('chat');
        const newTitle = deriveChatTitle(
          trimmed || attachments[0]?.name || 'New chat'
        );
        const newChat: ChatSession = {
          id: targetChatId,
          title: newTitle,
          createdAt: now,
          updatedAt: now,
          modelId: settings.modelId,
          messages: [userMessage, assistantMessage],
        };
        setChats((prev) => [newChat, ...prev]);
        setActiveChatId(targetChatId);
        historyForRequest = [userMessage];
      } else {
        const existing = chats.find((c) => c.id === targetChatId)!;
        const shouldRetitle = existing.messages.length === 0;
        historyForRequest = [...existing.messages, userMessage];

        setChats((prev) =>
          prev.map((c) =>
            c.id === targetChatId
              ? {
                  ...c,
                  title: shouldRetitle
                    ? deriveChatTitle(trimmed || attachments[0]?.name || 'New chat')
                    : c.title,
                  updatedAt: now,
                  modelId: settings.modelId,
                  messages: [...c.messages, userMessage, assistantMessage],
                }
              : c
          )
        );
      }

      shouldAutoScrollRef.current = true;
      void runAssistantStream(
        targetChatId,
        assistantMessage.id,
        historyForRequest,
        settings.modelId
      );
    },
    [activeChatId, chats, isStreaming, runAssistantStream, settings.modelId]
  );

  const handleRegenerate = useCallback(
    (assistantMessageId: string) => {
      if (!activeChat) return;
      if (isStreaming) stopGenerating();

      const idx = activeChat.messages.findIndex((m) => m.id === assistantMessageId);
      if (idx === -1) return;

      const historyBefore = activeChat.messages.slice(0, idx);
      const hasUserBefore = historyBefore.some((m) => m.role === 'user');
      if (!hasUserBefore) return;

      const freshAssistant: ChatMessage = {
        id: generateId('msg'),
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
        modelId: settings.modelId,
      };

      setChats((prev) =>
        prev.map((c) =>
          c.id === activeChat.id
            ? {
                ...c,
                updatedAt: Date.now(),
                messages: [...historyBefore, freshAssistant],
              }
            : c
        )
      );

      shouldAutoScrollRef.current = true;
      void runAssistantStream(
        activeChat.id,
        freshAssistant.id,
        historyBefore,
        settings.modelId
      );
    },
    [activeChat, isStreaming, runAssistantStream, settings.modelId, stopGenerating]
  );

  const handleFeedback = useCallback(
    (messageId: string, rating: FeedbackRating) => {
      if (!activeChatId) return;
      updateMessage(activeChatId, messageId, { feedback: rating });
      if (rating === 'up') notify('Thanks for the feedback!');
      if (rating === 'down') notify('Feedback recorded.');
    },
    [activeChatId, notify, updateMessage]
  );

  const handleNewChat = useCallback(() => {
    if (isStreaming) stopGenerating();
    setActiveChatId(null);
  }, [isStreaming, stopGenerating]);

  const handleSelectChat = useCallback(
    (id: string) => {
      if (id === activeChatId) return;
      setActiveChatId(id);
    },
    [activeChatId]
  );

  const handleRenameChat = useCallback((id: string, title: string) => {
    setChats((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title } : c))
    );
  }, []);

  const handleConfirmDeleteChat = useCallback(() => {
    if (!pendingDeleteChat) return;
    const id = pendingDeleteChat.id;
    if (streamingState?.chatId === id) {
      stopGenerating();
    }
    setChats((prev) => prev.filter((c) => c.id !== id));
    if (activeChatId === id) {
      setActiveChatId(null);
    }
    setPendingDeleteChat(null);
    notify('Conversation deleted');
  }, [activeChatId, notify, pendingDeleteChat, stopGenerating, streamingState]);

  const handleConfirmClearCurrent = useCallback(() => {
    if (!activeChatId) {
      setConfirmClearCurrent(false);
      return;
    }
    if (streamingState?.chatId === activeChatId) {
      stopGenerating();
    }
    setChats((prev) => prev.filter((c) => c.id !== activeChatId));
    setActiveChatId(null);
    setConfirmClearCurrent(false);
    notify('Conversation cleared');
  }, [activeChatId, notify, stopGenerating, streamingState]);

  const handleConfirmClearAll = useCallback(() => {
    if (isStreaming) stopGenerating();
    setChats([]);
    setActiveChatId(null);
    setConfirmClearAll(false);
    notify('All conversations deleted');
  }, [isStreaming, notify, stopGenerating]);

  const applySettings = (next: AppSettings) => {
    setSettings(next);
    if (saveSettings(next)) return true;
    notify('Cannot save these settings. Allow browser storage or free up space.', 'error');
    return false;
  };

  const handleSelectModel = (modelId: ModelId) => {
    if (applySettings({ ...settings, modelId })) {
      notify(`Switched to ${getModelById(modelId).name}`);
    }
  };



  const latestAssistantId = useMemo(() => {
    for (let i = activeMessages.length - 1; i >= 0; i--) {
      if (activeMessages[i].role === 'assistant') return activeMessages[i].id;
    }
    return null;
  }, [activeMessages]);

  return (
    <div className="relative flex h-full w-full overflow-hidden bg-[#212121] text-[#ECECEC]">
      {/* 4K Ambient Abstract Background Layer */}
      <div
        className={`pointer-events-none fixed inset-0 z-0 overflow-hidden transition-opacity duration-500 ${
          isAmbient ? 'opacity-100' : 'opacity-0'
        }`}
        aria-hidden="true"
      >
        <img
          src={ambientBg}
          alt=""
          className="animate-ambient-drift h-full w-full object-cover object-center opacity-95"
        />
        {/* Subtle atmospheric mesh vignette for crisp contrast */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 80% 65% at 50% 45%, rgba(18,18,20,0.12) 0%, rgba(10,10,12,0.52) 100%)',
          }}
        />
      </div>

      {/* App Shell */}
      <div className="relative z-10 flex h-full w-full min-w-0">
        <Sidebar
          chats={chats}
          activeChatId={activeChatId}
          isOpen={sidebarOpen}
          isMobileOpen={mobileSidebarOpen}
          userName={settings.userName}
          accessMode={accessMode}
          backgroundMode={settings.backgroundMode}
          onToggleDesktop={() => setSidebarOpen((o) => !o)}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          onNewChat={handleNewChat}
          onSelectChat={handleSelectChat}
          onRenameChat={handleRenameChat}
          onRequestDeleteChat={(chat) => setPendingDeleteChat(chat)}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        {/* Main Chat Area */}
        <main
          className={`relative flex h-full min-w-0 flex-1 flex-col transition-colors duration-300 ${
            isAmbient ? 'glass-main' : 'bg-[#212121]'
          }`}
        >
          <Header
            sidebarOpen={sidebarOpen}
            selectedModelId={settings.modelId}
            hasMessages={activeMessages.length > 0}
            backgroundMode={settings.backgroundMode}
            onOpenSidebar={() => setSidebarOpen(true)}
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            onNewChat={handleNewChat}
            onSelectModel={handleSelectModel}
            onShareChat={() => setShareOpen(true)}
            onClearConversation={() => setConfirmClearCurrent(true)}
          />

          {/* Scrollable Conversation Canvas */}
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="chat-scroll relative flex flex-1 flex-col overflow-y-auto"
          >
            {activeMessages.length === 0 ? (
              <WelcomeScreen
                onSelectPrompt={(prompt) => handleSendMessage(prompt)}
                backgroundMode={settings.backgroundMode}
              />
            ) : (
              <div className="mx-auto w-full max-w-[768px] flex-1 px-4 pb-8 pt-2 sm:px-6">
                {activeMessages.map((msg) => (
                  <MessageItem
                    key={msg.id}
                    message={msg}
                    isStreaming={
                      streamingState?.chatId === activeChat?.id &&
                      streamingState?.messageId === msg.id
                    }
                    isLatestAssistant={msg.id === latestAssistantId}
                    backgroundMode={settings.backgroundMode}
                    onRegenerate={handleRegenerate}
                    onFeedback={handleFeedback}
                    onOpenSettings={undefined}
                    onNotify={notify}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Floating Scroll-to-Bottom Button */}
          {showScrollButton && activeMessages.length > 0 && (
            <div className="pointer-events-none absolute inset-x-0 bottom-[108px] z-20 flex justify-center">
              <button
                type="button"
                onClick={() => scrollToBottom('smooth')}
                aria-label="Scroll to bottom"
                className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.14] bg-[#2a2a2c]/95 text-[#ECECEC] shadow-lg backdrop-blur-md transition-transform hover:scale-105 hover:bg-[#363638]"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Floating Bottom Input Box */}
          <ChatInput
            isStreaming={isStreaming}
            modelName={currentModel.shortName}
            backgroundMode={settings.backgroundMode}
            onSend={handleSendMessage}
            onStop={stopGenerating}
            onNotify={notify}
          />
        </main>
      </div>

      {/* Modals */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        accessMode={accessMode}
        onClose={() => setSettingsOpen(false)}
        onChangeBackground={(backgroundMode) => applySettings({ ...settings, backgroundMode })}
        onSave={(next) => {
          if (!applySettings(next)) return;
          notify('Settings saved', 'success');
        }}
        onRequestClearAll={() => setConfirmClearAll(true)}
      />

      <ShareModal
        open={shareOpen}
        chat={activeChat}
        onClose={() => setShareOpen(false)}
        onNotify={notify}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteChat)}
        title="Delete chat?"
        description={
          pendingDeleteChat
            ? `This will permanently delete "${pendingDeleteChat.title}".`
            : ''
        }
        confirmLabel="Delete"
        destructive
        onConfirm={handleConfirmDeleteChat}
        onCancel={() => setPendingDeleteChat(null)}
      />

      <ConfirmDialog
        open={confirmClearCurrent}
        title="Clear conversation?"
        description="This will remove all messages in the current conversation from your local history."
        confirmLabel="Clear"
        destructive
        onConfirm={handleConfirmClearCurrent}
        onCancel={() => setConfirmClearCurrent(false)}
      />

      <ConfirmDialog
        open={confirmClearAll}
        title="Delete all chats?"
        description="This will permanently clear every saved conversation from your browser's local storage."
        confirmLabel="Delete all"
        destructive
        onConfirm={handleConfirmClearAll}
        onCancel={() => setConfirmClearAll(false)}
      />

      {/* Minimal Toast Notifications */}
      {toasts.length > 0 && (
        <div
          className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex flex-col items-center gap-2 px-4"
          aria-live="polite"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`animate-scale-in rounded-full border px-4 py-2 text-[13px] font-medium shadow-[0_12px_32px_rgba(0,0,0,0.45)] backdrop-blur-xl ${
                toast.tone === 'error'
                  ? 'border-red-500/35 bg-[#2a1717]/95 text-red-200'
                  : 'border-white/[0.12] bg-[#2a2a2c]/95 text-[#ECECEC]'
              }`}
            >
              {toast.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
