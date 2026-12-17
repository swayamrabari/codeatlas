import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Ban,
  BrainCircuit,
  FileText,
  FolderKanban,
  Mail,
  MessageCircleWarning,
  MessageSquareText,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import Header from '@/components/Header';
import { adminAPI } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const numberFormatter = new Intl.NumberFormat();

function formatNumber(value) {
  if (typeof value !== 'number') return '0';
  return numberFormatter.format(value);
}

function formatDateTime(iso) {
  if (!iso) return 'Not available';
  return new Date(iso).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatCard({ label, value, helper, icon: Icon, accentClass = '' }) {
  return (
    <Card className="gap-4">
      <CardHeader className="pb-0">
        <CardDescription className="text-xs uppercase tracking-wide">
          {label}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex items-end justify-between gap-4">
        <div>
          <p className="text-3xl font-bold text-foreground leading-none">
            {formatNumber(value)}
          </p>
          <p className="text-xs text-muted-foreground mt-2">{helper}</p>
        </div>
        <div
          className={`h-11 w-11 rounded-xl flex items-center justify-center bg-secondary ${accentClass}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </CardContent>
    </Card>
  );
}

function AdminPageHeader({ payload, isFetching, onRefresh }) {
  return (
    <section className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-2">
        <Badge className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold tracking-wide text-muted-foreground">
          Admin Control Center
        </Badge>
        <h1 className="text-2xl sm:text-3xl font-bold leading-tight">
          Admin Dashboard
        </h1>
        <p className="text-sm text-muted-foreground">
          Monitor platform usage, manage users, and oversee project analytics
        </p>
        <p className="text-xs text-muted-foreground">
          Last updated: {formatDateTime(payload?.generatedAt)}
        </p>
      </div>

      <Button onClick={onRefresh} disabled={isFetching} className="gap-2">
        {isFetching ? (
          <Spinner className="h-4 w-4" />
        ) : (
          <RefreshCw className="h-4 w-4" />
        )}
        Refresh Stats
      </Button>
    </section>
  );
}

function ProjectStatusBreakdown({ rows }) {
  return (
    <section>
      <Card className="gap-4">
        <CardHeader className="pb-0">
          <CardTitle>Project Status Breakdown</CardTitle>
          <CardDescription>
            Current lifecycle status across all projects
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No project status data available.
            </p>
          ) : (
            rows.map((row) => (
              <Badge
                key={row.status}
                variant="secondary"
                className="px-2.5 py-1"
              >
                {row.status}: {formatNumber(row.count)}
              </Badge>
            ))
          )}
        </CardContent>
      </Card>
    </section>
  );
}

function AdminStatsSection({ overview, chats, projectStatusBreakdown }) {
  return (
    <>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Total Users"
          value={overview.totalUsers}
          helper={`${formatNumber(overview.verifiedUsers || 0)} verified`}
          icon={Users}
          accentClass="text-blue-500"
        />
        <StatCard
          label="Total Projects"
          value={overview.totalProjects}
          helper={`${formatNumber(overview.readyProjects || 0)} ready`}
          icon={FolderKanban}
          accentClass="text-emerald-500"
        />
        <StatCard
          label="Documents"
          value={overview.totalFiles}
          helper={`${formatNumber(overview.totalFeatures || 0)} detected features`}
          icon={FileText}
          accentClass="text-amber-500"
        />
        <StatCard
          label="Embeddings"
          value={overview.totalEmbeddings}
          helper="All vector chunks"
          icon={BrainCircuit}
          accentClass="text-fuchsia-500"
        />
        <StatCard
          label="Chat Requests"
          value={overview.totalChatRequests}
          helper={`${formatNumber(chats.totalChats || 0)} total chats`}
          icon={MessageSquareText}
          accentClass="text-cyan-500"
        />
        <StatCard
          label="Blocked Users"
          value={overview.blockedUsers}
          helper={`${formatNumber(overview.activeUsers || 0)} active users`}
          icon={UserMinus}
          accentClass="text-rose-500"
        />
      </section>

      <ProjectStatusBreakdown rows={projectStatusBreakdown} />
    </>
  );
}

function ActionNotice({ state }) {
  if (!state.message) return null;

  const className =
    state.type === 'error'
      ? 'border-destructive/40 bg-destructive/10 text-destructive'
      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600';

  return (
    <div className={`mb-4 rounded-xl border px-3 py-2 text-sm ${className}`}>
      {state.message}
    </div>
  );
}

function UserCard({
  item,
  currentUser,
  notifyPending,
  blockPending,
  removePending,
  onNotify,
  onBlock,
  onRemove,
}) {
  const isSelf = String(currentUser?._id) === String(item._id);
  const canModerate = !isSelf;
  const stats = [
    { label: 'Projects', value: item.projectsCount },
    { label: 'Files', value: item.filesCount },
    { label: 'Chats', value: item.chatsCount },
    { label: 'Requests', value: item.chatRequestsCount },
  ];

  return (
    <div className="group flex h-full flex-col rounded-2xl border border-border/90 bg-card p-5 shadow-sm transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-primary/15 text-primary flex items-center justify-center text-sm font-bold shrink-0">
            {String(item.name || '?').trim().charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-foreground truncate leading-tight">
              {item.name}
            </p>
            <p className="text-sm text-muted-foreground truncate mt-0.5">
              {item.email}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          {!item.isVerified ? <Badge variant="outline">Unverified</Badge> : null}
          {item.isBlocked ? (
            <Badge variant="destructive">Blocked</Badge>
          ) : (
            <Badge variant="secondary">Active</Badge>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-2 grid-cols-2">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-border/80 bg-background/60 px-3 py-2"
          >
            <p className="text-[11px] text-muted-foreground">{stat.label}</p>
            <p className="text-sm font-semibold text-foreground">
              {formatNumber(stat.value || 0)}
            </p>
          </div>
        ))}
      </div>

      {item.isBlocked && item.blockReason ? (
        <p className="mt-3 text-xs text-destructive/90">
          Block reason: {item.blockReason}
        </p>
      ) : null}

      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5"
          onClick={() => onNotify(item)}
          disabled={notifyPending}
        >
          <Mail className="h-3.5 w-3.5" />
          Notify
        </Button>

        <Button
          size="sm"
          variant="outline"
          className="gap-1.5"
          onClick={() => onBlock(item)}
          disabled={!canModerate || blockPending}
        >
          {item.isBlocked ? (
            <UserCheck className="h-3.5 w-3.5" />
          ) : (
            <Ban className="h-3.5 w-3.5" />
          )}
          {item.isBlocked ? 'Unblock' : 'Block'}
        </Button>

        <Button
          size="sm"
          variant="destructiveoutline"
          className="gap-1.5"
          onClick={() => onRemove(item)}
          disabled={!canModerate || removePending}
        >
          <Trash2 className="h-3.5 w-3.5" />
          Remove
        </Button>
      </div>
    </div>
  );
}

function UserManagementSection({
  users,
  loading,
  error,
  currentUser,
  actionState,
  notifyPending,
  blockPending,
  removePending,
  onRefresh,
  onNotify,
  onBlock,
  onRemove,
}) {
  return (
    <section>
      <div className="gap-4">
        <div className="pb-0 flex items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            User Management
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            className="gap-2"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Users
          </Button>
        </div>

        <div className="mt-4">
          <ActionNotice state={actionState} />

          {loading ? (
            <div className="py-8 flex items-center justify-center text-muted-foreground gap-2">
              <Spinner className="h-4 w-4" />
              Loading users...
            </div>
          ) : null}

          {error ? (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2">
              Failed to load users list.
            </div>
          ) : null}

          {!loading && !error ? (
            <>
              <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="secondary" className="text-[11px]">
                  {formatNumber(users.length)} users
                </Badge>
              </div>

              {users.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-muted/10 px-4 py-10 text-center">
                  <p className="text-sm font-medium text-foreground">
                    No non-admin users found.
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    New member accounts will appear here.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {users.map((item) => (
                    <UserCard
                      key={item._id}
                      item={item}
                      currentUser={currentUser}
                      notifyPending={notifyPending}
                      blockPending={blockPending}
                      removePending={removePending}
                      onNotify={onNotify}
                      onBlock={onBlock}
                      onRemove={onRemove}
                    />
                  ))}
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function NotifyUserDialog({
  open,
  onOpenChange,
  target,
  subject,
  onSubjectChange,
  message,
  onMessageChange,
  pending,
  onSend,
}) {
  const canSend = !!target && !!subject.trim() && !!message.trim();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-4 w-4" />
            Notify User
          </DialogTitle>
          <DialogDescription>
            Send a direct admin notification to {target?.email || 'user'}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <Input
            value={subject}
            onChange={(event) => onSubjectChange(event.target.value)}
            placeholder="Subject"
            maxLength={200}
          />
          <Textarea
            value={message}
            onChange={(event) => onMessageChange(event.target.value)}
            placeholder="Write your message"
            className="min-h-28"
            maxLength={5000}
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={onSend} disabled={pending || !canSend} className="gap-2">
            {pending ? <Spinner className="h-4 w-4" /> : null}
            Send Notification
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function BlockUserDialog({
  open,
  onOpenChange,
  target,
  reason,
  onReasonChange,
  pending,
  onConfirm,
}) {
  const isBlocked = !!target?.isBlocked;
  const canConfirm = !!target && (isBlocked || !!reason.trim());

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageCircleWarning className="h-4 w-4" />
            {isBlocked ? 'Unblock User' : 'Block User'}
          </DialogTitle>
          <DialogDescription>
            {isBlocked
              ? `Restore access for ${target?.email}.`
              : `Block ${target?.email} from logging in.`}
          </DialogDescription>
        </DialogHeader>

        {!isBlocked ? (
          <Textarea
            value={reason}
            onChange={(event) => onReasonChange(event.target.value)}
            placeholder="Reason for block"
            className="min-h-24"
            maxLength={500}
          />
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button
            variant={isBlocked ? 'secondary' : 'destructiveoutline'}
            onClick={onConfirm}
            disabled={pending || !canConfirm}
            className="gap-2"
          >
            {pending ? <Spinner className="h-4 w-4" /> : null}
            {isBlocked ? 'Unblock User' : 'Block User'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RemoveUserDialog({ open, onOpenChange, target, pending, onConfirm }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Trash2 className="h-4 w-4" />
            Remove User
          </DialogTitle>
          <DialogDescription>
            This permanently removes {target?.email} and all associated
            projects, files, embeddings, and chats.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button
            variant="destructiveoutline"
            onClick={onConfirm}
            disabled={pending || !target}
            className="gap-2"
          >
            {pending ? <Spinner className="h-4 w-4" /> : null}
            Permanently Remove
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminDashboard() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  const [actionState, setActionState] = useState({ type: '', message: '' });

  const [notifyOpen, setNotifyOpen] = useState(false);
  const [notifyTarget, setNotifyTarget] = useState(null);
  const [notifySubject, setNotifySubject] = useState('');
  const [notifyMessage, setNotifyMessage] = useState('');

  const [blockOpen, setBlockOpen] = useState(false);
  const [blockTarget, setBlockTarget] = useState(null);
  const [blockReason, setBlockReason] = useState('');

  const [removeOpen, setRemoveOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['adminStats'],
    queryFn: () => adminAPI.getStats(),
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const {
    data: usersData,
    isLoading: usersLoading,
    isError: usersError,
    refetch: refetchUsers,
  } = useQuery({
    queryKey: ['adminUsers'],
    queryFn: () => adminAPI.getUsers(),
    staleTime: 30 * 1000,
    refetchOnWindowFocus: false,
  });

  const notifyMutation = useMutation({
    mutationFn: ({ userId, subject, message }) =>
      adminAPI.notifyUser(userId, subject, message),
    onSuccess: () => {
      setActionState({
        type: 'success',
        message: 'Notification sent successfully.',
      });
      setNotifyOpen(false);
      setNotifyTarget(null);
      setNotifySubject('');
      setNotifyMessage('');
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
    },
    onError: (error) => {
      setActionState({
        type: 'error',
        message: error?.response?.data?.error || 'Failed to send notification.',
      });
    },
  });

  const blockMutation = useMutation({
    mutationFn: ({ userId, blocked, reason }) =>
      adminAPI.setUserBlocked(userId, blocked, reason),
    onSuccess: (_, variables) => {
      setActionState({
        type: 'success',
        message: variables.blocked
          ? 'User blocked successfully.'
          : 'User unblocked successfully.',
      });
      setBlockOpen(false);
      setBlockTarget(null);
      setBlockReason('');
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      queryClient.invalidateQueries({ queryKey: ['adminStats'] });
    },
    onError: (error) => {
      setActionState({
        type: 'error',
        message:
          error?.response?.data?.error || 'Failed to update user status.',
      });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (userId) => adminAPI.removeUser(userId),
    onSuccess: () => {
      setActionState({
        type: 'success',
        message: 'User removed successfully.',
      });
      setRemoveOpen(false);
      setRemoveTarget(null);
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      queryClient.invalidateQueries({ queryKey: ['adminStats'] });
    },
    onError: (error) => {
      setActionState({
        type: 'error',
        message: error?.response?.data?.error || 'Failed to remove user.',
      });
    },
  });

  const payload = data?.data;

  const overview = payload?.overview || {};
  const chats = payload?.chats || {};
  const projectStatusBreakdown = payload?.projectStatusBreakdown || [];
  const users = usersData?.data || [];
  const visibleUsers = users.filter((item) => !item.isAdmin);

  const openNotifyDialog = (item) => {
    setActionState({ type: '', message: '' });
    setNotifyTarget(item);
    setNotifySubject('CodeAtlas account update');
    setNotifyMessage('');
    setNotifyOpen(true);
  };

  const openBlockDialog = (item) => {
    setActionState({ type: '', message: '' });
    setBlockTarget(item);
    setBlockReason(item.blockReason || '');
    setBlockOpen(true);
  };

  const openRemoveDialog = (item) => {
    setActionState({ type: '', message: '' });
    setRemoveTarget(item);
    setRemoveOpen(true);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />

      <main className="mx-auto max-w-7xl px-6 py-12 space-y-8">
        <AdminPageHeader
          payload={payload}
          isFetching={isFetching}
          onRefresh={() => refetch()}
        />

        {isLoading ? (
          <div className="h-[45vh] flex items-center justify-center">
            <div className="flex items-center gap-3 text-muted-foreground">
              <Spinner className="h-5 w-5" />
              Loading admin analytics...
            </div>
          </div>
        ) : null}

        {isError ? (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="h-4 w-4" />
              Failed to load admin stats.
            </div>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : null}

        {!isLoading && !isError ? (
          <>
            <AdminStatsSection
              overview={overview}
              chats={chats}
              projectStatusBreakdown={projectStatusBreakdown}
            />
            <UserManagementSection
              users={visibleUsers}
              loading={usersLoading}
              error={usersError}
              currentUser={currentUser}
              actionState={actionState}
              notifyPending={notifyMutation.isPending}
              blockPending={blockMutation.isPending}
              removePending={removeMutation.isPending}
              onRefresh={() => refetchUsers()}
              onNotify={openNotifyDialog}
              onBlock={openBlockDialog}
              onRemove={openRemoveDialog}
            />
          </>
        ) : null}
      </main>

      <NotifyUserDialog
        open={notifyOpen}
        onOpenChange={setNotifyOpen}
        target={notifyTarget}
        subject={notifySubject}
        onSubjectChange={setNotifySubject}
        message={notifyMessage}
        onMessageChange={setNotifyMessage}
        pending={notifyMutation.isPending}
        onSend={() =>
          notifyMutation.mutate({
            userId: notifyTarget?._id,
            subject: notifySubject,
            message: notifyMessage,
          })
        }
      />

      <BlockUserDialog
        open={blockOpen}
        onOpenChange={setBlockOpen}
        target={blockTarget}
        reason={blockReason}
        onReasonChange={setBlockReason}
        pending={blockMutation.isPending}
        onConfirm={() =>
          blockMutation.mutate({
            userId: blockTarget?._id,
            blocked: !blockTarget?.isBlocked,
            reason: blockReason,
          })
        }
      />

      <RemoveUserDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        target={removeTarget}
        pending={removeMutation.isPending}
        onConfirm={() => removeMutation.mutate(removeTarget?._id)}
      />
    </div>
  );
}
