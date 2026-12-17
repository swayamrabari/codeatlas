import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { projectAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import Header from '@/components/Header';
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
  Trash2,
  Upload,
  FolderOpen,
  GitBranch,
  Package,
  Clock,
  FileCode2,
  Sparkles,
  AlertCircle,
  Check,
  Share2,
  User2,
  Users,
  X,
} from 'lucide-react';

/* ── Palette: one accent colour per card slot (cycles) ── */

const STATUS_CONFIG = {
  ready: {
    label: 'Ready',
    cls: 'bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30',
    pulse: false,
  },
  documenting: {
    label: 'Generating Docs…',
    cls: 'bg-blue-500/15 text-blue-400 ring-1 ring-blue-500/30',
    pulse: true,
  },
  analyzing: {
    label: 'Analyzing',
    cls: 'bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30',
    pulse: true,
  },
  scanning: {
    label: 'Scanning',
    cls: 'bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30',
    pulse: true,
  },
  uploading: {
    label: 'Uploading',
    cls: 'bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30',
    pulse: true,
  },
  processing: {
    label: 'Processing',
    cls: 'bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30',
    pulse: true,
  },
  failed: {
    label: 'Failed',
    cls: 'bg-red-500/15 text-red-400 ring-1 ring-red-500/30',
    pulse: false,
  },
};

function statusConfig(status) {
  return (
    STATUS_CONFIG[status] ?? {
      label: status,
      cls: 'bg-muted text-muted-foreground',
      pulse: false,
    }
  );
}

function StatusBadge({ status }) {
  const { label, cls, pulse } = statusConfig(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide ${cls}`}
    >
      {pulse && (
        <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
      )}
      {label}
    </span>
  );
}

function ProjectCardSkeleton() {
  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden animate-pulse">
      <div className="p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-muted shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-2/3 rounded-md bg-muted" />
            <div className="h-3 w-1/3 rounded-md bg-muted" />
          </div>
        </div>
        <div className="space-y-2">
          <div className="h-3 w-full rounded bg-muted" />
          <div className="h-3 w-4/5 rounded bg-muted" />
        </div>
        <div className="flex gap-2 pt-1">
          <div className="h-6 w-16 rounded-full bg-muted" />
          <div className="h-6 w-12 rounded-full bg-muted" />
        </div>
      </div>
    </div>
  );
}

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const diff = Math.floor((now - d) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return `${diff} days ago`;
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function initials(name = '') {
  return name
    .split(' ')
    .map((word) => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function DashboardHero({ user, onNewProject }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="flex items-center gap-4">
        <div className="relative shrink-0">
          <div className="flex h-13 w-13 items-center justify-center rounded-full bg-primary text-primary-foreground text-2xl font-bold select-none">
            {initials(user?.name)}
          </div>
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground leading-tight">
            {user?.name?.split(' ')[0]}
          </h1>
          <p className="text-sm font-medium text-muted-foreground">
            {user?.email}
          </p>
        </div>
      </div>

      <Button
        onClick={onNewProject}
        size="lg"
        className="gap-2.5 shrink-0"
      >
        <Upload className="h-4 w-4 stroke-[2.5px]" />
        New Project
      </Button>
    </div>
  );
}

function EmptyProjects({ onUpload }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/10 py-24 gap-6 text-center">
      <div className="relative">
        <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-muted/60">
          <FolderOpen className="h-9 w-9 text-muted-foreground" />
        </div>
        <div className="absolute -top-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-primary">
          <Sparkles className="h-3.5 w-3.5 text-primary-foreground" />
        </div>
      </div>
      <div className="space-y-1.5 max-w-xs">
        <p className="text-lg font-bold text-foreground">No projects yet</p>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Upload a ZIP archive or connect a GitHub repository to start exploring
          your codebase with AI.
        </p>
      </div>
      <Button onClick={onUpload} size="lg" className="gap-2 rounded-xl">
        <Upload className="h-4 w-4" />
        Upload your first project
      </Button>
    </div>
  );
}

function ProjectCardActions({ project, isOwner, onOpenShare, onOpenDelete }) {
  if (!isOwner) return null;

  return (
    <>
      <button
        type="button"
        onClick={(event) => onOpenShare(event, project)}
        className="absolute top-4 p-1 right-12 z-20 flex h-7 w-7 items-center justify-center rounded-md text-blue-400 bg-blue-500/10 opacity-0 group-hover:opacity-100 hover:bg-blue-500/20 transition-colors"
        title="Share project"
        aria-label={`Share ${project.name}`}
      >
        <Share2 className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={(event) => onOpenDelete(event, project)}
        className="absolute top-4 p-1 right-4 z-20 flex h-7 w-7 items-center justify-center rounded-md text-destructive bg-destructive/10 opacity-0 group-hover:opacity-100 hover:bg-destructive/20 hover:text-destructive transition-colors"
        title="Delete project"
        aria-label={`Delete ${project.name}`}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </>
  );
}

function ProjectCardHeader({ project, isGit }) {
  return (
    <div className="flex items-start gap-3 pr-6">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md p-1 text-blue-500 bg-blue-500/20">
        {isGit ? (
          <GitBranch className="h-6 w-6" />
        ) : (
          <Package className="h-6 w-6" />
        )}
      </div>
      <div className="min-w-0 flex-1 pt-0.5">
        <h3 className="text-sm font-bold text-foreground leading-snug truncate">
          {project.name}
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5 font-medium">
          {isGit ? 'GitHub Repository' : 'ZIP Upload'}
        </p>
      </div>
    </div>
  );
}

function ProjectOwnershipLine({ project, isOwner }) {
  if (isOwner) {
    return (
      <div className="text-[11px] text-muted-foreground font-medium flex items-center gap-1.5">
        <Users className="h-3 w-3" />
        Proprietor · Shared with {project.sharedCount || 0}
      </div>
    );
  }

  const proprietorName =
    project.proprietor?.name || project.proprietor?.email || 'Unknown';
  return (
    <div className="text-[11px] text-muted-foreground font-medium flex items-center gap-1.5">
      <User2 className="h-3 w-3" />
      Shared by {proprietorName}
    </div>
  );
}

function ProjectMetaRow({ project, isOwner }) {
  const accessClass = isOwner
    ? 'bg-indigo-500/15 text-indigo-300 ring-indigo-500/30'
    : 'bg-cyan-500/15 text-cyan-300 ring-cyan-500/30';

  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        <StatusBadge status={project.status} />
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide ring-1 ${accessClass}`}
        >
          {isOwner ? 'Proprietor' : 'Shared'}
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground font-medium">
          <FileCode2 className="h-3 w-3" />
          {project.stats?.totalFiles ?? 0}
        </span>
      </div>

      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground shrink-0">
        <Clock className="h-3 w-3" />
        {formatDate(project.createdAt)}
      </div>
    </div>
  );
}

function ProjectCard({ project, onOpenShare, onOpenDelete }) {
  const isGit = project.uploadType === 'github';
  const isOwner = project.accessType === 'owner';
  const destination =
    project.status === 'documenting' && isOwner
      ? `/upload?resume=${project._id}`
      : `/project/${project._id}`;
  const projectType = project.stats?.projectType || 'Unknown';
  const description =
    project.description ||
    `${projectType.slice(0, 1).toUpperCase()}${projectType.slice(
      1,
    )} project with ${project.stats?.totalFiles || 0} files analyzed.`;

  return (
    <div className="group relative flex flex-col rounded-2xl border border-border bg-card overflow-hidden transition-colors duration-200">
      <ProjectCardActions
        project={project}
        isOwner={isOwner}
        onOpenShare={onOpenShare}
        onOpenDelete={onOpenDelete}
      />

      <Link
        to={destination}
        className="absolute inset-0 z-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Open ${project.name}`}
      />

      <div className="pointer-events-none relative z-10 flex flex-1 flex-col gap-4 p-6">
        <ProjectCardHeader project={project} isGit={isGit} />

        <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2 flex-1">
          {description}
        </p>

        <ProjectOwnershipLine project={project} isOwner={isOwner} />

        <div className="border-t border-border" />

        <ProjectMetaRow project={project} isOwner={isOwner} />
      </div>
    </div>
  );
}

function DeleteProjectDialog({ target, deleting, onClose, onDelete }) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete project?</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete {target?.name}? <br />
            This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={deleting}>
            Cancel
          </Button>
          <Button
            variant="destructiveoutline"
            onClick={onDelete}
            disabled={deleting}
          >
            <span className="flex items-center gap-2">
              {deleting ? 'Deleting…' : 'Delete'}
            </span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ShareProjectDialog({
  target,
  search,
  onSearchChange,
  loading,
  saving,
  error,
  suggestions,
  selectedEmails,
  onAddEmail,
  onRemoveEmail,
  onClose,
  onSave,
}) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Share Project
          </DialogTitle>
          <DialogDescription>
            Share {target?.name} by selecting user emails from suggestions.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <Input
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search users by email"
            disabled={loading || saving}
          />

          {error ? (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          ) : null}

          {search && (
            <div className="max-h-36 overflow-auto rounded-md">
              {loading ? (
                <div className="px-3 py-2 text-sm text-muted-foreground">
                  Loading current share settings...
                </div>
              ) : suggestions.length === 0 ? (
                <div className="text-sm text-muted-foreground">
                  No users found.
                </div>
              ) : (
                suggestions.map((entry) => (
                  <button
                    key={entry.email || entry._id}
                    type="button"
                    onClick={() => onAddEmail(entry.email)}
                    className="w-full px-3 py-2 text-left bg-accent transition-colors"
                  >
                    <p className="text-sm rounded-2xl font-medium text-foreground">
                      {entry.email}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {entry.name}
                    </p>
                  </button>
                ))
              )}
            </div>
          )}

          <div className="space-y-2">
            {selectedEmails.length === 0 ? (
              <div className="text-sm text-muted-foreground">
                No users selected.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {selectedEmails.map((email) => (
                  <span
                    key={email}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-1 text-xs"
                  >
                    <Check className="h-3 w-3" />
                    {email}
                    <button
                      type="button"
                      onClick={() => onRemoveEmail(email)}
                      className="rounded-full p-0.5 hover:bg-background"
                      aria-label={`Remove ${email}`}
                      disabled={saving}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={onSave} disabled={loading || saving}>
            {saving ? 'Saving...' : 'Save Sharing'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function useProjectSharing(queryClient) {
  const [shareTarget, setShareTarget] = useState(null);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareSaving, setShareSaving] = useState(false);
  const [shareSearch, setShareSearch] = useState('');
  const [shareSuggestions, setShareSuggestions] = useState([]);
  const [selectedShareEmails, setSelectedShareEmails] = useState([]);
  const [shareError, setShareError] = useState('');

  const selectedEmailSet = useMemo(
    () => new Set(selectedShareEmails.map((email) => email.toLowerCase())),
    [selectedShareEmails],
  );

  const openShareDialog = async (event, project) => {
    event.stopPropagation();
    if (project.accessType !== 'owner') return;

    setShareError('');
    setShareTarget(project);
    setShareSearch('');
    setShareSuggestions([]);
    setSelectedShareEmails([]);
    setShareLoading(true);

    try {
      const response = await projectAPI.getProjectShares(project._id);
      const emails = Array.isArray(response?.data?.sharedWith)
        ? response.data.sharedWith
            .map((entry) =>
              String(entry?.email || '')
                .trim()
                .toLowerCase(),
            )
            .filter(Boolean)
        : [];
      setSelectedShareEmails([...new Set(emails)]);
    } catch (err) {
      const message =
        err?.response?.data?.error ||
        'Failed to load sharing settings. Please try again.';
      setShareError(message);
    } finally {
      setShareLoading(false);
    }
  };

  const closeShareDialog = () => {
    setShareTarget(null);
    setShareSearch('');
    setShareSuggestions([]);
    setSelectedShareEmails([]);
    setShareError('');
    setShareLoading(false);
    setShareSaving(false);
  };

  const addShareEmail = (email) => {
    const normalized = String(email || '')
      .trim()
      .toLowerCase();
    if (!normalized || selectedEmailSet.has(normalized)) return;
    setSelectedShareEmails((previous) => [...previous, normalized]);
    setShareSearch('');
    setShareSuggestions([]);
  };

  const removeShareEmail = (email) => {
    const normalized = String(email || '')
      .trim()
      .toLowerCase();
    setSelectedShareEmails((previous) =>
      previous.filter((item) => item !== normalized),
    );
  };

  const saveProjectShares = async () => {
    if (!shareTarget) return;

    setShareSaving(true);
    setShareError('');

    try {
      await projectAPI.updateProjectShares(
        shareTarget._id,
        selectedShareEmails,
      );
      queryClient.invalidateQueries({ queryKey: ['userProjects'] });
      closeShareDialog();
    } catch (err) {
      const message =
        err?.response?.data?.error ||
        'Failed to update sharing. Please try again.';
      setShareError(message);
    } finally {
      setShareSaving(false);
    }
  };

  useEffect(() => {
    if (!shareTarget) return;

    const handle = setTimeout(async () => {
      try {
        const response = await projectAPI.getShareSuggestions(shareSearch);
        const suggestions = Array.isArray(response?.data) ? response.data : [];
        setShareSuggestions(
          suggestions.filter(
            (entry) =>
              !selectedEmailSet.has(String(entry.email || '').toLowerCase()),
          ),
        );
      } catch {
        setShareSuggestions([]);
      }
    }, 180);

    return () => clearTimeout(handle);
  }, [shareSearch, shareTarget, selectedEmailSet]);

  return {
    shareTarget,
    shareLoading,
    shareSaving,
    shareSearch,
    setShareSearch,
    shareSuggestions,
    selectedShareEmails,
    shareError,
    openShareDialog,
    closeShareDialog,
    addShareEmail,
    removeShareEmail,
    saveProjectShares,
  };
}

function ProjectsSection({
  loading,
  projects,
  error,
  hasProjectsError,
  onUpload,
  onOpenShare,
  onOpenDelete,
}) {
  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">Your Projects</h2>
          {!loading && projects.length > 0 && (
            <p className="text-sm font-medium text-muted-foreground mt-0.5">
              {projects.length} Project{projects.length !== 1 ? 's' : ''} ·{' '}
              {projects.filter((project) => project.status === 'ready').length}{' '}
              Ready
            </p>
          )}
        </div>
      </div>

      {(error || hasProjectsError) && (
        <div className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error || 'Failed to load projects. Please refresh.'}
        </div>
      )}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <ProjectCardSkeleton key={index} />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <EmptyProjects onUpload={onUpload} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard
              key={project._id}
              project={project}
              onOpenShare={onOpenShare}
              onOpenDelete={onOpenDelete}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default function UserDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const sharing = useProjectSharing(queryClient);

  const {
    data: projectsRes,
    isLoading: loading,
    isError: hasProjectsError,
  } = useQuery({
    queryKey: ['userProjects'],
    queryFn: () => projectAPI.listProjects(),
    staleTime: 2 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const projects = Array.isArray(projectsRes?.data) ? projectsRes.data : [];

  const openDeleteDialog = (event, project) => {
    event.stopPropagation();
    setDeleteTarget(project);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await projectAPI.deleteProject(deleteTarget._id);

      queryClient.setQueryData(['userProjects'], (prev) => {
        const prevProjects = Array.isArray(prev?.data) ? prev.data : [];
        return {
          ...prev,
          data: prevProjects.filter((p) => p._id !== deleteTarget._id),
        };
      });

      setDeleteTarget(null);
    } catch (err) {
      console.error('Failed to delete project:', err);
      setError('Failed to delete project. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />

      <main className="mx-auto max-w-7xl px-6 py-12 space-y-12">
        <DashboardHero
          user={user}
          onNewProject={() => navigate('/upload')}
        />

        <ProjectsSection
          loading={loading}
          projects={projects}
          error={error}
          hasProjectsError={hasProjectsError}
          onUpload={() => navigate('/upload')}
          onOpenShare={sharing.openShareDialog}
          onOpenDelete={openDeleteDialog}
        />
      </main>

      <DeleteProjectDialog
        target={deleteTarget}
        deleting={deleting}
        onClose={() => setDeleteTarget(null)}
        onDelete={handleDelete}
      />

      <ShareProjectDialog
        target={sharing.shareTarget}
        search={sharing.shareSearch}
        onSearchChange={sharing.setShareSearch}
        loading={sharing.shareLoading}
        saving={sharing.shareSaving}
        error={sharing.shareError}
        suggestions={sharing.shareSuggestions}
        selectedEmails={sharing.selectedShareEmails}
        onAddEmail={sharing.addShareEmail}
        onRemoveEmail={sharing.removeShareEmail}
        onClose={sharing.closeShareDialog}
        onSave={sharing.saveProjectShares}
      />
    </div>
  );
}
