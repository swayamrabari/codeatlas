import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { projectAPI } from '../services/api';
import {
  buildProjectTabStateKey,
  usePersistentState,
} from '@/hooks/usePersistentState';
import {
  buildChatSnapshot,
  consumeChatStream,
  getChatListFromCache,
  mapStoredMessages,
  readStoredJson,
  setChatListOnCache,
} from '@/lib/askChat';

function useAskChatIdentity(projectId, isPublic) {
  const location = useLocation();
  const isPublicMode =
    typeof isPublic === 'boolean'
      ? isPublic
      : location.pathname.startsWith('/explore');
  const cacheScope = isPublicMode ? 'public' : 'private';

  const chatIdStorageKey = isPublicMode
    ? null
    : buildProjectTabStateKey(projectId, 'ask', 'chat-id');
  const chatTitleStorageKey = isPublicMode
    ? null
    : buildProjectTabStateKey(projectId, 'ask', 'chat-title');
  const draftStorageKey = isPublicMode
    ? null
    : buildProjectTabStateKey(projectId, 'ask', 'draft');
  const snapshotStorageKey = isPublicMode
    ? null
    : buildProjectTabStateKey(projectId, 'ask', 'snapshot');

  const [persistedChatId, setPersistedChatId] = usePersistentState(
    chatIdStorageKey,
    null,
  );
  const [persistedChatTitle, setPersistedChatTitle] = usePersistentState(
    chatTitleStorageKey,
    'New chat',
  );
  const [ephemeralChatId, setEphemeralChatId] = useState(null);
  const [ephemeralChatTitle, setEphemeralChatTitle] = useState('New chat');

  const currentChatId = isPublicMode ? ephemeralChatId : persistedChatId;
  const currentChatTitle = isPublicMode
    ? ephemeralChatTitle
    : persistedChatTitle;

  const [initialChatState] = useState(() => {
    if (isPublicMode) return { snapshot: null, hasSnapshot: false };

    const snapshot = readStoredJson(snapshotStorageKey);
    const hasSnapshot =
      snapshot?.chatId === persistedChatId &&
      Array.isArray(snapshot.messages) &&
      snapshot.messages.length > 0;

    return { snapshot, hasSnapshot };
  });
  const [messages, setMessages] = useState(() =>
    initialChatState.hasSnapshot
      ? mapStoredMessages(initialChatState.snapshot.messages)
      : [],
  );

  const setCurrentChatId = useCallback(
    (value) => {
      if (isPublicMode) {
        setEphemeralChatId(value);
        return;
      }
      setPersistedChatId(value);
    },
    [isPublicMode, setPersistedChatId],
  );

  const setCurrentChatTitle = useCallback(
    (value) => {
      if (isPublicMode) {
        setEphemeralChatTitle(value);
        return;
      }
      setPersistedChatTitle(value);
    },
    [isPublicMode, setPersistedChatTitle],
  );

  const [persistedQuestion, setPersistedQuestion] = usePersistentState(
    draftStorageKey,
    '',
  );
  const [ephemeralQuestion, setEphemeralQuestion] = useState('');
  const question = isPublicMode ? ephemeralQuestion : persistedQuestion;
  const setQuestion = useCallback(
    (value) => {
      if (isPublicMode) {
        setEphemeralQuestion(value);
        return;
      }
      setPersistedQuestion(value);
    },
    [isPublicMode, setPersistedQuestion],
  );

  return {
    isPublicMode,
    cacheScope,
    currentChatId,
    currentChatTitle,
    setCurrentChatId,
    setCurrentChatTitle,
    messages,
    setMessages,
    question,
    setQuestion,
    initialChatState,
    snapshotStorageKey,
  };
}

function useAskChatQueries(projectId, isPublicMode, cacheScope, currentChatId) {
  const queryClient = useQueryClient();

  const {
    data: chatsRes,
    isLoading: recentLoading,
    error: queryError,
  } = useQuery({
    queryKey: ['projectChats', projectId, cacheScope],
    queryFn: () => projectAPI.listProjectChats(projectId),
    enabled: !!projectId && !isPublicMode,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const recentError =
    !isPublicMode &&
    (queryError?.message || (queryError ? 'Failed to load recent chats.' : ''));
  const recentChats = Array.isArray(chatsRes?.data) ? chatsRes.data : [];

  const {
    data: cachedChatRes,
    isLoading: cachedChatLoading,
    error: cachedChatError,
  } = useQuery({
    queryKey: ['projectChat', projectId, currentChatId, cacheScope],
    queryFn: () => projectAPI.getProjectChat(projectId, currentChatId),
    enabled: !!projectId && !!currentChatId && !isPublicMode,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const chatLoadError =
    cachedChatError && !isPublicMode ? 'Failed to load chat.' : '';

  const upsertRecentChat = useCallback(
    (chat) => {
      if (!chat?._id) return;

      queryClient.setQueryData(
        ['projectChats', projectId, cacheScope],
        (previous) => {
          const previousChats = getChatListFromCache(previous);
          const withoutCurrent = previousChats.filter(
            (item) => item._id !== chat._id,
          );
          const updated = [chat, ...withoutCurrent]
            .sort(
              (a, b) =>
                new Date(b.lastMessageAt || b.updatedAt || 0).getTime() -
                new Date(a.lastMessageAt || a.updatedAt || 0).getTime(),
            )
            .slice(0, 60);

          return setChatListOnCache(previous, updated);
        },
      );
    },
    [projectId, queryClient, cacheScope],
  );

  return {
    queryClient,
    recentLoading,
    recentError,
    recentChats,
    cachedChatRes,
    cachedChatLoading,
    chatLoadError,
    upsertRecentChat,
  };
}

function useAskChatViewport({ question }) {
  const [stickToBottom, setStickToBottom] = useState(true);
  const inputRef = useRef(null);
  const chatViewportRef = useRef(null);

  const resizeInput = useCallback(() => {
    const element = inputRef.current;
    if (!element) return;
    element.style.height = '0px';
    element.style.height = `${Math.min(element.scrollHeight, 160)}px`;
  }, []);

  useEffect(() => {
    resizeInput();
  }, [question, resizeInput]);

  useEffect(() => {
    const viewport = chatViewportRef.current?.querySelector(
      '[data-slot="scroll-area-viewport"]',
    );
    if (!viewport) return;

    const onScroll = () => {
      const distanceFromBottom =
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
      setStickToBottom(distanceFromBottom < 80);
    };

    onScroll();
    viewport.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      viewport.removeEventListener('scroll', onScroll);
    };
  }, []);

  const scrollToBottom = useCallback((behavior = 'smooth') => {
    const viewport = chatViewportRef.current?.querySelector(
      '[data-slot="scroll-area-viewport"]',
    );
    if (!viewport) return;
    viewport.scrollTo({ top: viewport.scrollHeight, behavior });
  }, []);

  return {
    inputRef,
    chatViewportRef,
    stickToBottom,
    setStickToBottom,
    resizeInput,
    scrollToBottom,
  };
}

function useAskTyping(setMessages) {
  const streamBufferRef = useRef('');
  const streamTimerRef = useRef(null);
  const streamMessageIdRef = useRef('');

  const appendToStreamingMessage = useCallback(
    (messageId, text) => {
      if (!messageId || !text) return;

      setMessages((previous) =>
        previous.map((message) =>
          message.id === messageId
            ? { ...message, content: message.content + text }
            : message,
        ),
      );
    },
    [setMessages],
  );

  const stopTypingAnimation = useCallback(
    ({ flush = false } = {}) => {
      if (streamTimerRef.current) {
        clearTimeout(streamTimerRef.current);
        streamTimerRef.current = null;
      }

      if (flush && streamBufferRef.current && streamMessageIdRef.current) {
        appendToStreamingMessage(
          streamMessageIdRef.current,
          streamBufferRef.current,
        );
      }

      streamBufferRef.current = '';
    },
    [appendToStreamingMessage],
  );

  const startTypingAnimation = useCallback(
    (messageId) => {
      stopTypingAnimation();
      streamMessageIdRef.current = messageId;

      const tick = () => {
        if (!streamMessageIdRef.current) return;

        const pending = streamBufferRef.current;
        if (pending.length > 0) {
          const step =
            pending.length > 180
              ? 12
              : pending.length > 100
                ? 8
                : pending.length > 40
                  ? 4
                  : 1;
          const next = pending.slice(0, step);
          streamBufferRef.current = pending.slice(step);
          appendToStreamingMessage(streamMessageIdRef.current, next);
        }

        streamTimerRef.current = window.setTimeout(tick, 20);
      };

      tick();
    },
    [appendToStreamingMessage, stopTypingAnimation],
  );

  const finalizeStreamingMessage = useCallback(
    (messageId) => {
      stopTypingAnimation({ flush: true });
      streamMessageIdRef.current = '';
      setMessages((previous) =>
        previous.map((message) =>
          message.id === messageId
            ? { ...message, streaming: false }
            : message,
        ),
      );
    },
    [stopTypingAnimation, setMessages],
  );

  const resetTyping = useCallback(() => {
    streamBufferRef.current = '';
    streamMessageIdRef.current = '';
    stopTypingAnimation();
  }, [stopTypingAnimation]);

  return {
    streamBufferRef,
    streamMessageIdRef,
    stopTypingAnimation,
    startTypingAnimation,
    finalizeStreamingMessage,
    resetTyping,
  };
}

function useAskChatPersistence({
  isPublicMode,
  currentChatId,
  currentChatTitle,
  messages,
  loading,
  snapshotStorageKey,
  stopTypingAnimation,
}) {
  useEffect(() => {
    if (isPublicMode) return;

    if (!currentChatId || messages.length === 0) {
      if (snapshotStorageKey) {
        try {
          window.localStorage.removeItem(snapshotStorageKey);
        } catch {
          // Ignore storage errors.
        }
      }
      return;
    }

    const hasStreaming = messages.some((message) => message.streaming);
    if (loading || hasStreaming) return;

    const snapshot = {
      chatId: currentChatId,
      title: currentChatTitle || 'New chat',
      messages: buildChatSnapshot(messages),
      updatedAt: Date.now(),
    };

    if (snapshotStorageKey) {
      try {
        window.localStorage.setItem(
          snapshotStorageKey,
          JSON.stringify(snapshot),
        );
      } catch {
        // Ignore storage errors.
      }
    }
  }, [
    currentChatId,
    currentChatTitle,
    isPublicMode,
    loading,
    messages,
    snapshotStorageKey,
  ]);

  useEffect(() => {
    return () => {
      stopTypingAnimation();
    };
  }, [stopTypingAnimation]);
}

function useAskChatStream({
  projectId,
  isPublicMode,
  cacheScope,
  currentChatId,
  messages,
  history,
  setMessages,
  setCurrentChatId,
  setCurrentChatTitle,
  upsertRecentChat,
  queryClient,
  question,
  setQuestion,
  setStickToBottom,
  startTypingAnimation,
  finalizeStreamingMessage,
  streamBufferRef,
  justSentMessageRef,
  setError,
}) {
  const [loading, setLoading] = useState(false);

  const submitQuestion = async (value) => {
    const trimmed = value.trim();
    if (!trimmed || loading) return;

    setError('');
    setQuestion('');
    setStickToBottom(true);

    const userMessageId = crypto.randomUUID();
    const assistantMessageId = crypto.randomUUID();

    setMessages((previous) => [
      ...previous,
      { id: userMessageId, role: 'user', content: trimmed },
    ]);

    setMessages((previous) => [
      ...previous,
      {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        citations: [],
        streaming: true,
      },
    ]);

    setLoading(true);
    startTypingAnimation(assistantMessageId);

    try {
      const response = isPublicMode
        ? await projectAPI.askPublicProjectQuestionStream(
            projectId,
            trimmed,
            history,
          )
        : await projectAPI.askProjectQuestionStream(
            projectId,
            trimmed,
            history,
            currentChatId,
          );

      await consumeChatStream(response, {
        onDelta: (text) => {
          streamBufferRef.current += text;
        },
        onCitations: (citations) => {
          setMessages((previous) =>
            previous.map((message) =>
              message.id === assistantMessageId
                ? {
                    ...message,
                    citations: Array.isArray(citations) ? citations : [],
                  }
                : message,
            ),
          );
        },
        onDone: (data) => {
          if (isPublicMode || !data.chat?._id) return;

          justSentMessageRef.current = true;
          setCurrentChatId(data.chat._id);
          setCurrentChatTitle(data.chat.title || 'New chat');
          upsertRecentChat(data.chat);

          const completeChat = {
            ...data.chat,
            messages: messages.map((message) => ({
              role: message.role,
              content: message.content,
              citations: message.citations,
              createdAt: message.createdAt || new Date().toISOString(),
            })),
          };

          queryClient.setQueryData(
            ['projectChat', projectId, data.chat._id, cacheScope],
            { data: completeChat },
          );
        },
        onError: (message) => {
          setError(message || 'Failed to get answer. Please try again.');
        },
      });
    } catch (requestError) {
      const apiError = requestError?.response?.data?.error;
      setError(apiError || 'Failed to get answer. Please try again.');
    } finally {
      finalizeStreamingMessage(assistantMessageId);
      setLoading(false);
    }
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    await submitQuestion(question);
  };

  const onInputKeyDown = async (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      await submitQuestion(question);
    }
  };

  return { loading, onSubmit, onInputKeyDown };
}

function useOpenRecentChat({
  projectId,
  cacheScope,
  renaming,
  stopTypingAnimation,
  streamBufferRef,
  streamMessageIdRef,
  suppressNextAutoScrollRef,
  setCurrentChatId,
  setCurrentChatTitle,
  setMessages,
  setQuestion,
  setRecentOpen,
  setStickToBottom,
  setError,
  upsertRecentChat,
  queryClient,
}) {
  const [loadingChatId, setLoadingChatId] = useState('');

  const onOpenRecentChat = useCallback(
    async (
      chatId,
      { closeRecent = true, silent = false, instantScroll = false } = {},
    ) => {
      if (!chatId || loadingChatId || renaming) return;

      setLoadingChatId(chatId);
      setError('');
      stopTypingAnimation();
      streamBufferRef.current = '';
      streamMessageIdRef.current = '';
      try {
        const response = await queryClient.ensureQueryData({
          queryKey: ['projectChat', projectId, chatId, cacheScope],
          queryFn: () => projectAPI.getProjectChat(projectId, chatId),
          staleTime: 5 * 60 * 1000,
          gcTime: 30 * 60 * 1000,
        });
        const chat = response?.data?.data || response?.data;
        if (!chat?._id) return;

        if (instantScroll) {
          suppressNextAutoScrollRef.current = true;
        }
        setCurrentChatId(chat._id);
        setCurrentChatTitle(chat.title || 'New chat');
        setMessages(mapStoredMessages(chat.messages));
        setQuestion('');
        if (closeRecent) setRecentOpen(false);
        setStickToBottom(true);
        upsertRecentChat(chat);
      } catch (requestError) {
        if (silent) {
          setCurrentChatId(null);
          setCurrentChatTitle('New chat');
          setMessages([]);
        } else {
          const apiError = requestError?.response?.data?.error;
          setError(apiError || 'Failed to load chat. Please try again.');
        }
      } finally {
        setLoadingChatId('');
      }
    },
    [
      loadingChatId,
      renaming,
      projectId,
      stopTypingAnimation,
      setCurrentChatId,
      setCurrentChatTitle,
      setQuestion,
      upsertRecentChat,
      queryClient,
      cacheScope,
      streamBufferRef,
      streamMessageIdRef,
      suppressNextAutoScrollRef,
      setMessages,
      setRecentOpen,
      setStickToBottom,
      setError,
    ],
  );

  return { loadingChatId, onOpenRecentChat };
}

function useChatRename({
  projectId,
  cacheScope,
  currentChatId,
  queryClient,
  upsertRecentChat,
  setCurrentChatTitle,
  setError,
}) {
  const [editingChatId, setEditingChatId] = useState('');
  const [editingTitle, setEditingTitle] = useState('');
  const [renaming, setRenaming] = useState(false);

  const onStartRename = (chat) => {
    setEditingChatId(chat._id);
    setEditingTitle(chat.title || '');
  };

  const onCancelRename = () => {
    setEditingChatId('');
    setEditingTitle('');
  };

  const onSaveRename = async () => {
    const title = editingTitle.replace(/\s+/g, ' ').trim();
    if (!editingChatId || !title || renaming) return;

    setRenaming(true);
    try {
      const response = await projectAPI.renameProjectChat(
        projectId,
        editingChatId,
        title,
      );
      const updated = response?.data?.data || response?.data;
      if (updated?._id) {
        queryClient.invalidateQueries({
          queryKey: ['projectChat', projectId, editingChatId, cacheScope],
        });
        upsertRecentChat(updated);
        if (updated._id === currentChatId) {
          setCurrentChatTitle(updated.title || 'New chat');
        }
      }
      onCancelRename();
    } catch (requestError) {
      const apiError = requestError?.response?.data?.error;
      setError(apiError || 'Failed to rename chat.');
    } finally {
      setRenaming(false);
    }
  };

  return {
    editingChatId,
    editingTitle,
    setEditingTitle,
    renaming,
    onStartRename,
    onCancelRename,
    onSaveRename,
  };
}

function useChatDelete({
  projectId,
  cacheScope,
  currentChatId,
  setCurrentChatId,
  setCurrentChatTitle,
  setMessages,
  stopTypingAnimation,
  streamBufferRef,
  streamMessageIdRef,
  setError,
  queryClient,
  editingChatId,
  onCancelRename,
}) {
  const [deletingChatId, setDeletingChatId] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteTargetChat, setDeleteTargetChat] = useState(null);

  const onRequestDelete = (chat) => {
    setDeleteTargetChat(chat);
    setDeleteDialogOpen(true);
  };

  const onConfirmDelete = async () => {
    const chatId = deleteTargetChat?._id;
    if (!chatId || deletingChatId) return;

    setDeletingChatId(chatId);
    setError('');
    try {
      await projectAPI.deleteProjectChat(projectId, chatId);

      queryClient.removeQueries({
        queryKey: ['projectChat', projectId, chatId, cacheScope],
      });

      queryClient.setQueryData(
        ['projectChats', projectId, cacheScope],
        (previous) => {
          const previousChats = getChatListFromCache(previous);
          const updated = previousChats.filter((item) => item._id !== chatId);
          return setChatListOnCache(previous, updated);
        },
      );

      if (editingChatId === chatId) {
        onCancelRename();
      }

      if (currentChatId === chatId) {
        streamBufferRef.current = '';
        streamMessageIdRef.current = '';
        stopTypingAnimation();
        setMessages([]);
        setCurrentChatId(null);
        setCurrentChatTitle('New chat');
      }
    } catch (requestError) {
      const apiError = requestError?.response?.data?.error;
      setError(apiError || 'Failed to delete chat.');
    } finally {
      setDeletingChatId('');
      setDeleteDialogOpen(false);
      setDeleteTargetChat(null);
    }
  };

  return {
    deletingChatId,
    deleteDialogOpen,
    setDeleteDialogOpen,
    deleteTargetChat,
    onRequestDelete,
    onConfirmDelete,
  };
}

export function useAskChat(projectId, isPublic) {
  const identity = useAskChatIdentity(projectId, isPublic);
  const {
    isPublicMode,
    cacheScope,
    currentChatId,
    currentChatTitle,
    setCurrentChatId,
    setCurrentChatTitle,
    messages,
    setMessages,
    question,
    setQuestion,
    initialChatState,
    snapshotStorageKey,
  } = identity;

  const queryState = useAskChatQueries(
    projectId,
    isPublicMode,
    cacheScope,
    currentChatId,
  );
  const viewport = useAskChatViewport({ question });
  const { stickToBottom, scrollToBottom } = viewport;
  const typing = useAskTyping(setMessages);
  const justSentMessageRef = useRef(false);
  const suppressNextAutoScrollRef = useRef(initialChatState.hasSnapshot);
  const [recentOpen, setRecentOpen] = useState(false);
  const [error, setError] = useState('');

  const history = useMemo(
    () =>
      messages
        .filter(
          (message) => message.role === 'user' || message.role === 'assistant',
        )
        .map((message) => ({
          role: message.role,
          content: message.content,
        }))
        .slice(-8),
    [messages],
  );

  const stream = useAskChatStream({
    projectId,
    isPublicMode,
    cacheScope,
    currentChatId,
    messages,
    history,
    setMessages,
    setCurrentChatId,
    setCurrentChatTitle,
    upsertRecentChat: queryState.upsertRecentChat,
    queryClient: queryState.queryClient,
    question,
    setQuestion,
    setStickToBottom: viewport.setStickToBottom,
    startTypingAnimation: typing.startTypingAnimation,
    finalizeStreamingMessage: typing.finalizeStreamingMessage,
    streamBufferRef: typing.streamBufferRef,
    justSentMessageRef,
    setError,
  });

  const renameState = useChatRename({
    projectId,
    cacheScope,
    currentChatId,
    queryClient: queryState.queryClient,
    upsertRecentChat: queryState.upsertRecentChat,
    setCurrentChatTitle,
    setError,
  });

  const openState = useOpenRecentChat({
    projectId,
    cacheScope,
    renaming: renameState.renaming,
    stopTypingAnimation: typing.stopTypingAnimation,
    streamBufferRef: typing.streamBufferRef,
    streamMessageIdRef: typing.streamMessageIdRef,
    suppressNextAutoScrollRef,
    setCurrentChatId,
    setCurrentChatTitle,
    setMessages,
    setQuestion,
    setRecentOpen,
    setStickToBottom: viewport.setStickToBottom,
    setError,
    upsertRecentChat: queryState.upsertRecentChat,
    queryClient: queryState.queryClient,
  });

  const deleteState = useChatDelete({
    projectId,
    cacheScope,
    currentChatId,
    setCurrentChatId,
    setCurrentChatTitle,
    setMessages,
    stopTypingAnimation: typing.stopTypingAnimation,
    streamBufferRef: typing.streamBufferRef,
    streamMessageIdRef: typing.streamMessageIdRef,
    setError,
    queryClient: queryState.queryClient,
    editingChatId: renameState.editingChatId,
    onCancelRename: renameState.onCancelRename,
  });

  useAskChatPersistence({
    isPublicMode,
    currentChatId,
    currentChatTitle,
    messages,
    loading: stream.loading,
    snapshotStorageKey,
    stopTypingAnimation: typing.stopTypingAnimation,
  });

  const cachedChatRes = queryState.cachedChatRes;
  const upsertRecentChat = queryState.upsertRecentChat;

  useEffect(() => {
    if (isPublicMode || !cachedChatRes?.data || !currentChatId) return;

    const cachedChat = cachedChatRes.data?.data || cachedChatRes.data;
    if (!cachedChat?._id || cachedChat._id !== currentChatId) return;

    if (justSentMessageRef.current) {
      justSentMessageRef.current = false;
      return;
    }

    suppressNextAutoScrollRef.current = true;
    setCurrentChatTitle(cachedChat.title || 'New chat');
    setMessages(mapStoredMessages(cachedChat.messages));
    upsertRecentChat(cachedChat);
  }, [
    cachedChatRes,
    upsertRecentChat,
    currentChatId,
    isPublicMode,
    setCurrentChatTitle,
    setMessages,
  ]);

  useEffect(() => {
    if (!viewport.stickToBottom) return;
    const shouldUseAuto = suppressNextAutoScrollRef.current || stream.loading;
    suppressNextAutoScrollRef.current = false;
    viewport.scrollToBottom(shouldUseAuto ? 'auto' : 'smooth');
  }, [
    messages,
    stream.loading,
    viewport.stickToBottom,
    viewport.scrollToBottom,
  ]);

  const onStartNewChat = () => {
    typing.resetTyping();
    setMessages([]);
    setCurrentChatId(null);
    setCurrentChatTitle('New chat');
    renameState.onCancelRename();
    setError('');
    setQuestion('');
    requestAnimationFrame(() => {
      viewport.inputRef.current?.focus();
      viewport.resizeInput();
      viewport.scrollToBottom('auto');
    });
  };

  return {
    isPublicMode,
    currentChatId,
    currentChatTitle,
    messages,
    cachedChatLoading: queryState.cachedChatLoading,
    question,
    setQuestion,
    loading: stream.loading,
    error,
    chatLoadError: queryState.chatLoadError,
    recentOpen,
    setRecentOpen,
    recentLoading: queryState.recentLoading,
    recentError: queryState.recentError,
    recentChats: queryState.recentChats,
    loadingChatId: openState.loadingChatId,
    deletingChatId: deleteState.deletingChatId,
    editingChatId: renameState.editingChatId,
    editingTitle: renameState.editingTitle,
    setEditingTitle: renameState.setEditingTitle,
    renaming: renameState.renaming,
    deleteDialogOpen: deleteState.deleteDialogOpen,
    setDeleteDialogOpen: deleteState.setDeleteDialogOpen,
    deleteTargetChat: deleteState.deleteTargetChat,
    stickToBottom: viewport.stickToBottom,
    setStickToBottom: viewport.setStickToBottom,
    inputRef: viewport.inputRef,
    chatViewportRef: viewport.chatViewportRef,
    scrollToBottom: viewport.scrollToBottom,
    onSubmit: stream.onSubmit,
    onInputKeyDown: stream.onInputKeyDown,
    onStartNewChat,
    onOpenRecentChat: openState.onOpenRecentChat,
    onStartRename: renameState.onStartRename,
    onCancelRename: renameState.onCancelRename,
    onSaveRename: renameState.onSaveRename,
    onRequestDelete: deleteState.onRequestDelete,
    onConfirmDelete: deleteState.onConfirmDelete,
  };
}
