import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import LogoIcon from '@/assets/logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import {
  ArrowDown,
  ArrowUp,
  History,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';

function RecentChatRow({ controller, item }) {
  const isBusy =
    controller.loadingChatId === item._id ||
    controller.deletingChatId === item._id;

  return (
    <div
      className={cn(
        'group flex w-full items-center gap-2 rounded-md px-3 py-1 text-left transition-colors hover:bg-accent',
        controller.currentChatId === item._id &&
          'bg-accent ring-1 ring-border/70',
        isBusy && 'opacity-70',
      )}
    >
      <button
        type="button"
        className="min-w-0 flex-1 text-left"
        onClick={() => controller.onOpenRecentChat(item._id)}
        disabled={isBusy}
      >
        <p className="line-clamp-1 text-sm font-medium text-foreground">
          {item.title || 'New chat'}
        </p>
      </button>

      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
        <Button
          size="icon"
          variant="ghost"
          type="button"
          className="h-7 w-7"
          onClick={() => controller.onStartRename(item)}
          disabled={isBusy}
          aria-label={`Rename chat "${item.title || 'New chat'}"`}
        >
          <Pencil className="size-3.5" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          type="button"
          className="h-7 w-7 text-destructive hover:text-destructive"
          onClick={() => controller.onRequestDelete(item)}
          disabled={isBusy}
          aria-label={`Delete chat "${item.title || 'New chat'}"`}
        >
          <Trash2 className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}

function RecentChatsList({ controller }) {
  if (controller.recentLoading) {
    return (
      <div className="grid min-h-48 place-items-center px-4 py-6 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <Spinner className="h-4 w-4" />
          Loading recent chats...
        </div>
      </div>
    );
  }

  if (controller.recentError) {
    return (
      <div className="grid min-h-48 place-items-center px-4 py-6 text-center text-sm text-destructive">
        {controller.recentError}
      </div>
    );
  }

  if (controller.recentChats.length === 0) {
    return (
      <div className="grid min-h-48 place-items-center px-4 py-6 text-center text-sm text-muted-foreground">
        No recent chats yet.
      </div>
    );
  }

  return (
    <div className="space-y-0.5">
      {controller.recentChats.map((item) => (
        <RecentChatRow key={item._id} controller={controller} item={item} />
      ))}
    </div>
  );
}

function RecentChatsPopover({ controller }) {
  return (
    <Popover
      open={controller.recentOpen}
      onOpenChange={controller.setRecentOpen}
    >
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" aria-label="Open chat history">
          <History className="size-4" />
          Recent
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-100 p-0" sideOffset={8}>
        <div className="border-b px-4 py-3">
          <p className="text-lg font-semibold">Recent Chats</p>
          <p className="text-sm text-muted-foreground">
            Your persisted chats for this project.
          </p>
        </div>

        <ScrollArea className="max-h-[50vh] p-1">
          <RecentChatsList controller={controller} />
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}

export function AskHeader({ controller }) {
  return (
    <section className="shrink-0 border-b bg-background/90 backdrop-blur">
      <div className="flex w-full items-center justify-between px-10 py-2">
        <p className="max-w-[70%] truncate text-sm font-semibold text-foreground/90">
          {controller.isPublicMode
            ? 'Public Demo Chat'
            : controller.currentChatTitle}
        </p>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            aria-label="Start a new chat"
            onClick={controller.onStartNewChat}
          >
            <Plus className="size-4" />
            New
          </Button>

          {!controller.isPublicMode ? (
            <RecentChatsPopover controller={controller} />
          ) : null}
        </div>
      </div>
    </section>
  );
}

function ChatMessage({ message }) {
  const isUser = message.role === 'user';
  const isStreaming = !isUser && !!message.streaming;
  const isEmpty = !message.content;

  return (
    <div
      className={cn('flex w-full items-start gap-3', isUser && 'justify-end')}
    >
      <div
        className={cn(isUser ? 'order-1 max-w-[85%]' : 'order-2 max-w-full')}
      >
        {isUser ? (
          <div className="whitespace-pre-wrap font-medium rounded-lg bg-secondary px-3 py-1.5 text-[14.5px] leading-6 text-foreground shadow-sm">
            {message.content}
          </div>
        ) : isEmpty && isStreaming ? (
          <div className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner className="h-4 w-4" />
            Getting answer...
          </div>
        ) : (
          <div className="docs-markdown text-sm font-medium">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {message.content}
            </ReactMarkdown>
          </div>
        )}
      </div>
    </div>
  );
}

export function ChatMessages({ controller }) {
  const { messages, cachedChatLoading, chatViewportRef } = controller;

  return (
    <section className="min-h-0 flex-1">
      <div ref={chatViewportRef} className="h-full w-full">
        <ScrollArea className="h-full w-full">
          <div
            className={cn(
              'mx-auto w-full max-w-3xl px-4 py-4',
              messages.length === 0 && 'flex flex-1 flex-col',
              messages.length > 0 && 'space-y-6',
            )}
          >
            {cachedChatLoading && messages.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center text-muted-foreground">
                <Spinner className="h-8 w-8" />
                <p className="text-sm font-medium">Restoring last chat…</p>
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
                <LogoIcon className="themed-svg h-16 w-16" />
                <h2 className="text-3xl font-semibold">
                  Ask me about your codebase.
                </h2>
              </div>
            ) : null}

            {messages.map((message) => (
              <ChatMessage key={message.id} message={message} />
            ))}
          </div>
        </ScrollArea>
      </div>
    </section>
  );
}

export function AskComposer({ controller }) {
  const {
    stickToBottom,
    messages,
    inputRef,
    question,
    setQuestion,
    onInputKeyDown,
    onSubmit,
    loading,
    error,
    chatLoadError,
    setStickToBottom,
    scrollToBottom,
  } = controller;
  const messageError = error || chatLoadError;

  return (
    <section className="relative shrink-0">
      {!stickToBottom && messages.length > 0 ? (
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Jump to latest message"
          className="absolute left-1/2 -top-11.5 z-20 h-9 w-9 -translate-x-1/2 rounded-md border-border/70 bg-background/90 shadow-sm backdrop-blur"
          onClick={() => {
            setStickToBottom(true);
            scrollToBottom('smooth');
          }}
        >
          <ArrowDown className="size-4" />
        </Button>
      ) : null}

      <div className="mx-auto w-full max-w-200 px-4 pb-4">
        <form onSubmit={onSubmit} className="mx-auto w-full">
          <div className="bg-secondary/70 flex w-full flex-col items-end rounded-2xl border-2 border-border/80 shadow-sm backdrop-blur transition-colors focus-within:border-border">
            <label htmlFor="ask-question" className="sr-only">
              Ask a question about your codebase
            </label>
            <textarea
              id="ask-question"
              ref={inputRef}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={onInputKeyDown}
              placeholder="Ask me about your codebase..."
              disabled={loading}
              maxLength={2000}
              rows={1}
              style={{ minHeight: '20px' }}
              className="flex w-full resize-none rounded-2xl border-0 bg-transparent p-4 pb-2 text-[14.5px] font-semibold shadow-none outline-none placeholder:text-muted-foreground focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-50"
            />
            <div className="flex w-full items-end justify-between px-3 pb-3 pl-4">
              <div className="flex justify-center">
                <p className="text-xs text-muted-foreground/60">
                  {messageError ? (
                    <span className="text-destructive">{messageError}</span>
                  ) : (
                    'Press Enter to send, Shift+Enter for a new line.'
                  )}
                </p>
              </div>
              <Button
                type="submit"
                size="icon"
                disabled={loading || !question.trim()}
                aria-label="Send question"
              >
                {loading ? (
                  <Spinner className="size-5" />
                ) : (
                  <ArrowUp className="size-4.5" />
                )}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}

export function RenameChatDialog({ controller }) {
  if (controller.isPublicMode) return null;

  return (
    <Dialog
      open={!!controller.editingChatId}
      onOpenChange={(open) => {
        if (!open) controller.onCancelRename();
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Rename Chat</DialogTitle>
          <DialogDescription>
            Enter a new title for this chat.
          </DialogDescription>
        </DialogHeader>
        <Input
          autoFocus
          value={controller.editingTitle}
          onChange={(event) => controller.setEditingTitle(event.target.value)}
          placeholder="Chat title"
          disabled={controller.renaming}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              controller.onSaveRename();
            }
          }}
        />

        <DialogFooter>
          <Button
            variant="outline"
            onClick={controller.onCancelRename}
            disabled={controller.renaming}
          >
            Cancel
          </Button>
          <Button
            onClick={controller.onSaveRename}
            disabled={controller.renaming || !controller.editingTitle.trim()}
          >
            {controller.renaming ? (
              <Spinner className="mr-2 h-4 w-4" />
            ) : null}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteChatDialog({ controller }) {
  if (controller.isPublicMode) return null;

  return (
    <Dialog
      open={controller.deleteDialogOpen}
      onOpenChange={controller.setDeleteDialogOpen}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Delete Chat</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete "
            {controller.deleteTargetChat?.title || 'this chat'}"? <br />
            This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              controller.setDeleteDialogOpen(false);
            }}
            disabled={!!controller.deletingChatId}
          >
            Cancel
          </Button>
          <Button
            variant="destructiveoutline"
            onClick={controller.onConfirmDelete}
            disabled={!!controller.deletingChatId}
          >
            {controller.deletingChatId ? (
              <Spinner className="mr-2 h-4 w-4" />
            ) : null}
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
