import { lazy, Suspense, useEffect, useTransition } from 'react';
import {
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
} from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { projectAPI, PUBLIC_PROJECT_ID } from '../services/api';
import Header from '@/components/Header';
import {
  ProjectLoadingState,
  ProjectTabs,
} from '@/components/ProjectDashboardChrome';
import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';

const loadOverviewPage = () => import('./Overview');
const loadFilesPage = () => import('./Files');
const loadSourcePage = () => import('./Source');
const loadInsightsPage = () => import('./Insights');
const loadAskPage = () => import('./Ask');

const Overview = lazy(loadOverviewPage);
const Files = lazy(loadFilesPage);
const Source = lazy(loadSourcePage);
const Insights = lazy(loadInsightsPage);
const Ask = lazy(loadAskPage);

const PUBLIC_TABS = ['overview', 'insights', 'files', 'source', 'ask'];

export default function PublicProjectDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isSwitchingTab, startTabTransition] = useTransition();

  const projectId = PUBLIC_PROJECT_ID;

  const currentPath = location.pathname.split('/').pop();
  const activeTab = PUBLIC_TABS.includes(currentPath)
    ? currentPath
    : 'overview';

  const handleTabChange = (value) => {
    if (value === activeTab) return;
    startTabTransition(() => {
      navigate(`/explore/${value}`);
    });
  };

  const preloadTabChunk = (tab) => {
    if (tab === 'overview') return loadOverviewPage();
    if (tab === 'insights') return loadInsightsPage();
    if (tab === 'files') return loadFilesPage();
    if (tab === 'source') return loadSourcePage();
    if (tab === 'ask') return loadAskPage();
    return Promise.resolve();
  };

  const { data: statusRes, isLoading: isStatusLoading } = useQuery({
    queryKey: ['publicProjectStatus', projectId],
    queryFn: () => projectAPI.getPublicProjectStatus(projectId),
    staleTime: 5000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    enabled: !!projectId,
  });

  const projectStatus = statusRes?.data?.status;
  const projectName = statusRes?.data?.name || 'Public Project';

  useEffect(() => {
    if (projectStatus !== 'ready') return;

    const preload = () => {
      loadInsightsPage();
      loadFilesPage();
      loadSourcePage();
      loadAskPage();
    };

    if (typeof window === 'undefined') return;

    if ('requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(preload, { timeout: 1200 });
      return () => window.cancelIdleCallback(idleId);
    }

    const timeoutId = window.setTimeout(preload, 120);
    return () => window.clearTimeout(timeoutId);
  }, [projectStatus]);

  if (isStatusLoading || !projectStatus) {
    return (
      <ProjectLoadingState
        projectName={projectName}
        message="Loading public explorer..."
      />
    );
  }

  if (projectStatus !== 'ready') {
    return (
      <div className="h-screen flex flex-col">
        <Header projectName={projectName} />
        <div className="flex-1 flex items-center justify-center px-6">
          <div className="max-w-xl rounded-xl border bg-card p-8 text-center space-y-3">
            <h1 className="text-2xl font-semibold">Project is preparing</h1>
            <p className="text-muted-foreground">
              This public project is currently in status: {projectStatus}.
              Please check back in a few minutes.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col">
      <Header projectName={projectName} />
      <ProjectTabs
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onPreloadTab={preloadTabChunk}
        isSwitchingTab={isSwitchingTab}
        className="border-b px-4 pt-1.5 flex items-center justify-between gap-4"
        indicatorClassName="flex items-center text-muted-foreground"
        endContent={
          <Badge
            variant="secondary"
            className="whitespace-nowrap text-xs font-semibold"
          >
            Public Demo
          </Badge>
        }
      />

      <div className="flex-1 overflow-hidden min-h-0">
        <Suspense
          fallback={
            <div className="min-h-full flex items-center justify-center">
              <Spinner className="h-8 w-8 text-primary" />
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<Navigate to="overview" replace />} />
            <Route
              path="overview"
              element={
                <Overview
                  key={`${projectId}:public:overview`}
                  projectId={projectId}
                  isPublic
                />
              }
            />
            <Route
              path="insights"
              element={
                <Insights
                  key={`${projectId}:public:insights`}
                  projectId={projectId}
                  isPublic
                />
              }
            />
            <Route
              path="files"
              element={
                <Files
                  key={`${projectId}:public:files`}
                  projectId={projectId}
                  isPublic
                />
              }
            />
            <Route
              path="source"
              element={
                <Source
                  key={`${projectId}:public:source`}
                  projectId={projectId}
                  isPublic
                />
              }
            />
            <Route
              path="ask"
              element={
                <Ask
                  key={`${projectId}:public:ask`}
                  projectId={projectId}
                  isPublic
                />
              }
            />
            <Route path="*" element={<Navigate to="overview" replace />} />
          </Routes>
        </Suspense>
      </div>
    </div>
  );
}
