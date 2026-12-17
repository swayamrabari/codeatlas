import {
  AskComposer,
  AskHeader,
  ChatMessages,
  DeleteChatDialog,
  RenameChatDialog,
} from '@/components/AskChatView';
import { useAskChat } from '@/hooks/useAskChat';

export default function Ask({ projectId, isPublic }) {
  const controller = useAskChat(projectId, isPublic);

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-background">
      <AskHeader controller={controller} />
      <ChatMessages controller={controller} />
      <AskComposer controller={controller} />
      <RenameChatDialog controller={controller} />
      <DeleteChatDialog controller={controller} />
    </div>
  );
}
