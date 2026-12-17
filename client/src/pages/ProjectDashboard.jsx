import { lazy, Suspense, useEffect, useTransition } from 'react';
import {
  Routes,
  Route,
  Navigate,
  useParams,
  useNavigate,
  useLocation,
} from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { projectAPI } from '../services/api';
import Header from '@/components/Header';
import {
  ProjectLoadingState,
  ProjectTabs,
} from '@/components/ProjectDashboardChrome';
import { Spinner } from '@/components/ui/spinner';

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

const PROJECT_TABS = ['overview', 'insights', 'files', 'source', 'ask'];

function ProjectDashboard() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSwitchingTab, startTabTransition] = useTransition();

  // Determine active tab from current route
  const currentPath = location.pathname.split('/').pop();
  const activeTab = PROJECT_TABS.includes(currentPath)
    ? currentPath
    : 'overview';

  const handleTabChange = (value) => {
    if (value === activeTab) return;
    startTabTransition(() => {
      navigate(`/project/${id}/${value}`);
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

  // Check project status on mount
  const { data: statusRes, isLoading: isStatusLoading } = useQuery({
    queryKey: ['projectStatus', id],
    queryFn: () => projectAPI.getProjectStatus(id),
    enabled: !!id,
    staleTime: 5000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const projectStatus = statusRes?.data?.status;
  const projectName = statusRes?.data?.name || '';

  useEffect(() => {
    if (projectStatus === 'documenting') {
      navigate(`/upload?resume=${id}`, { replace: true });
    }
  }, [projectStatus, id, navigate]);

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

  // Loading state
  if (isStatusLoading || !projectStatus) {
    return (
      <ProjectLoadingState
        projectName={projectName}
        message="Loading project..."
      />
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
      />

      {/* Sub Pages */}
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
              element={<Overview key={`${id}:overview`} projectId={id} />}
            />
            <Route
              path="insights"
              element={<Insights key={`${id}:insights`} projectId={id} />}
            />
            <Route
              path="files"
              element={<Files key={`${id}:files`} projectId={id} />}
            />
            <Route
              path="source"
              element={<Source key={`${id}:source`} projectId={id} />}
            />
            <Route
              path="ask"
              element={<Ask key={`${id}:ask`} projectId={id} />}
            />
          </Routes>
        </Suspense>
      </div>
    </div>
  );
}

export default ProjectDashboard;
