import {
  useState,
  useEffect,
  useMemo,
  useRef,
  useId,
  useDeferredValue,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import { projectAPI } from '../services/api';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Spinner } from '@/components/ui/spinner';
import {
  FeatureSidebarItem,
  SidebarRow,
} from '@/components/ProjectSidebar';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  buildProjectTabStateKey,
  usePersistentState,
} from '@/hooks/usePersistentState';
import {
  BookOpen,
  Layers,
  FileText,
  File,
  AlertCircle,
} from 'lucide-react';

const DEFAULT_OVERVIEW_SELECTION = { type: 'project', key: 'overview' };

let mermaidLoader = null;

async function getMermaid() {
  if (!mermaidLoader) {
    mermaidLoader = import('mermaid').then((mod) => {
      const mermaidApi = mod.default;
      mermaidApi.initialize({
        theme: 'dark',
        securityLevel: 'loose',
        fontFamily: 'inherit',
        themeVariables: {
          secondaryColor: '#3b82f6',
          edgeLabelBackground: '#141414',
        },
      });
      return mermaidApi;
    });
  }

  return mermaidLoader;
}

function getSelectedContent(activeSelection, projectInfo, features) {
  if (activeSelection.type === 'project') {
    return {
      type: 'project',
      name: projectInfo?.name || 'Project',
      projectType: projectInfo?.projectType,
      frameworks: projectInfo?.frameworks,
      totalFiles: projectInfo?.totalFiles,
      featureCount: projectInfo?.featureCount,
      docs: projectInfo?.aiDocumentation || {},
    };
  }

  if (activeSelection.type === 'feature') {
    const feature = features.find((item) => item.keyword === activeSelection.key);
    if (!feature) return null;
    return {
      type: 'feature',
      name: feature.name,
      keyword: feature.keyword,
      fileCount: feature.fileCount,
      docs: feature.aiDocumentation || {},
    };
  }

  if (activeSelection.type === 'file') {
    const searchFeatures = activeSelection.featureKeyword
      ? [
          features.find(
            (item) => item.keyword === activeSelection.featureKeyword,
          ),
          ...features.filter(
            (item) => item.keyword !== activeSelection.featureKeyword,
          ),
        ].filter(Boolean)
      : features;

    for (const feature of searchFeatures) {
      const file = feature.files?.find(
        (item) => item.path === activeSelection.key,
      );
      if (file) {
        return {
          type: 'file',
          name: file.path.split('/').pop(),
          path: file.path,
          role: file.role,
          category: file.category,
          tier: file.tier,
          docs: file.aiDocumentation || {},
        };
      }
    }
  }

  return null;
}

function OverviewLoading({ isPreparingData }) {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="flex flex-col items-center gap-4 text-muted-foreground">
        <Spinner className="h-8 w-8" />
        <p className="text-sm font-medium">
          {isPreparingData
            ? 'Preparing documentation view…'
            : 'Loading documentation…'}
        </p>
      </div>
    </div>
  );
}

function OverviewError({ message }) {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-destructive">
        <AlertCircle className="h-8 w-8" />
        <p className="text-sm font-medium">{message}</p>
      </div>
    </div>
  );
}

function OverviewSidebar({
  features,
  activeSelection,
  onSelectProject,
  onSelectFeature,
  onSelectFile,
}) {
  return (
    <div className="flex h-full min-h-0 w-80 flex-col overflow-hidden border-r bg-muted/5">
      <ScrollArea className="h-full flex-1">
        <div className="h-full w-full max-w-[320px] overflow-hidden p-2 pb-20 space-y-0.5">
          <SidebarRow
            label="Project Overview"
            onClick={onSelectProject}
            isSelected={activeSelection.type === 'project'}
          />

          {features.length > 0 && (
            <div className="pt-1 flex flex-col gap-0.5">
              <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Features ({features.length})
              </p>
              {features.map((feature) => (
                <FeatureSidebarItem
                  key={feature.keyword}
                  feature={feature}
                  selected={activeSelection}
                  onSelect={() => onSelectFeature(feature.keyword)}
                  onSelectFile={(path) =>
                    onSelectFile(path, feature.keyword)
                  }
                />
              ))}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

function OverviewContent({ hasDocs, selectedContent, viewportRef }) {
  const hasSelectedDocs =
    selectedContent?.docs?.shortSummary ||
    selectedContent?.docs?.detailedSummary;

  let content = (
    <div className="grid flex-1 w-full place-items-center px-4 text-muted-foreground">
      <p>Select an item from the sidebar</p>
    </div>
  );

  if (!hasDocs && !hasSelectedDocs) {
    content = (
      <div className="grid flex-1 w-full place-items-center px-4">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <BookOpen className="h-12 w-12 stroke-[1.5px]" />
          <p className="text-lg font-semibold">
            No documentation generated yet
          </p>
          <p className="text-sm">
            Documentation will appear here after the AI pipeline completes.
          </p>
        </div>
      </div>
    );
  } else if (selectedContent) {
    content = <ContentPane content={selectedContent} />;
  }

  return (
    <ScrollArea
      className="flex-1 h-full"
      showHorizontalScrollbar
      viewportRef={viewportRef}
    >
      <div className="flex flex-1 w-full flex-col">{content}</div>
    </ScrollArea>
  );
}

export default function Overview({ projectId, isPublic = false }) {
  const cacheScope = isPublic ? 'public' : 'private';
  const selectionStorageKey = buildProjectTabStateKey(
    projectId,
    'overview',
    'selected',
  );

  // Selection: { type: 'project' | 'feature' | 'file', key: string }
  const [selected, setSelected] = usePersistentState(selectionStorageKey, {
    type: 'project',
    key: 'overview',
  });
  const activeSelection =
    selected && typeof selected === 'object'
      ? selected
      : DEFAULT_OVERVIEW_SELECTION;

  const {
    data: resData,
    isLoading: loading,
    error: queryError,
  } = useQuery({
    queryKey: ['overviewPage', projectId, cacheScope],
    queryFn: () =>
      isPublic
        ? projectAPI.getPublicOverviewPage(projectId)
        : projectAPI.getOverviewPage(projectId),
    enabled: !!projectId,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const data = resData?.data;
  const deferredData = useDeferredValue(data);
  const isPreparingData = !!data && deferredData !== data;
  const error = queryError?.message ? 'Failed to load documentation.' : null;

  // Build sidebar items
  const { projectInfo, features } = useMemo(() => {
    if (!deferredData) return { projectInfo: null, features: [] };
    return {
      projectInfo: deferredData.project,
      features: deferredData.features || [],
    };
  }, [deferredData]);

  const rightPanelViewportRef = useRef(null);

  useEffect(() => {
    rightPanelViewportRef.current?.scrollTo(0, 0);
  }, [activeSelection]);

  // Get currently selected content
  const selectedContent = useMemo(
    () =>
      deferredData
        ? getSelectedContent(activeSelection, projectInfo, features)
        : null,
    [deferredData, activeSelection, projectInfo, features],
  );

  if (loading || isPreparingData) {
    return <OverviewLoading isPreparingData={isPreparingData} />;
  }

  if (error) return <OverviewError message={error} />;
  if (!data) return null;

  const hasDocs = projectInfo?.aiDocumentation?.detailedSummary;

  return (
    <div className="h-full flex overflow-hidden bg-background">
      <OverviewSidebar
        features={features}
        activeSelection={activeSelection}
        onSelectProject={() => setSelected({ type: 'project', key: 'overview' })}
        onSelectFeature={(keyword) =>
          setSelected({ type: 'feature', key: keyword })
        }
        onSelectFile={(path, featureKeyword) =>
          setSelected({ type: 'file', key: path, featureKeyword })
        }
      />
      <OverviewContent
        hasDocs={hasDocs}
        selectedContent={selectedContent}
        viewportRef={rightPanelViewportRef}
      />
    </div>
  );
}

/* ── Content Pane ── */
function ContentPane({ content }) {
  const { type, docs } = content;

  return (
    <div className="mx-auto max-w-4xl space-y-10 animate-in fade-in duration-300 p-10 md:p-16 lg:p-20">
      {/* Header */}
      <div className="space-y-3">
        {type === 'project' && (
          <>
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-muted rounded-lg">
                <BookOpen className="h-8 w-8" />
              </div>
              <div className="flex-1">
                <h1 className="text-3xl font-bold text-foreground">
                  {content.name}
                </h1>
                <p className="text-muted-foreground text-sm font-medium">
                  Project Overview
                </p>
              </div>
            </div>
          </>
        )}

        {type === 'feature' && (
          <>
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-secondary rounded-lg">
                <Layers className="h-8 w-8" />
              </div>
              <div className="flex-1">
                <h1 className="text-3xl font-bold text-foreground capitalize">
                  {content.name}
                </h1>
                <p className="text-muted-foreground text-sm font-medium">
                  Feature · {content.fileCount} files
                </p>
              </div>
            </div>
          </>
        )}

        {type === 'file' && (
          <>
            <div className="space-y-3">
              <div className="text-3xl font-bold flex items-center gap-3">
                <span className="p-2.5 bg-secondary rounded-lg">
                  <File className="h-8 w-8" />
                </span>
                <div>
                  <span>{content.path.split('/').pop()}</span>
                  <p className="text-muted-foreground font-medium font-mono text-sm">
                    {content.path}
                  </p>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
      {/* Short Summary */}
      {docs.shortSummary && (
        <section className="space-y-2">
          <SectionHeader title="Summary" />
          <div className="docs-markdown text-foreground leading-relaxed">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {docs.shortSummary}
            </ReactMarkdown>
          </div>
        </section>
      )}
      {/* Detailed Summary */}
      {docs.detailedSummary && (
        <section className="space-y-3">
          <SectionHeader title="Detailed Overview" />
          <div className="docs-markdown">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {docs.detailedSummary}
            </ReactMarkdown>
          </div>
        </section>
      )}

      {/* Mermaid Diagram */}
      {docs.mermaidDiagram && (
        <section className="space-y-3">
          <SectionHeader title="Diagram" />
          <MermaidDiagram chart={docs.mermaidDiagram} />
        </section>
      )}
      {/* Search Tags */}
      {docs.searchTags?.length > 0 && (
        <section className="space-y-1 border-t pt-4">
          <div className="flex flex-wrap gap-2">
            {docs.searchTags.map((tag) => (
              <Badge
                key={tag}
                variant="secondary"
                className="text-xs font-mono px-2.5 py-1 rounded-md gap-1"
              >
                {tag}
              </Badge>
            ))}
          </div>
        </section>
      )}
      {/* No docs fallback for this item */}
      {!docs.shortSummary && !docs.detailedSummary && (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <FileText className="h-10 w-10 mb-3 stroke-[1.5px]" />
          <p className="text-base font-medium">No documentation available</p>
          <p className="text-sm mt-1">
            {type === 'file' && content.tier === 3
              ? 'Tier 3 files only receive a short summary.'
              : 'Documentation has not been generated for this item yet.'}
          </p>
        </div>
      )}
    </div>
  );
}

function SectionHeader({ title }) {
  return (
    <h3 className="text-base font-bold tracking-wide text-muted-foreground border-b pb-2">
      {title}
    </h3>
  );
}

/* ── Mermaid Diagram Renderer ── */

/** Sanitize common Mermaid syntax issues from LLM output */
function sanitizeMermaid(raw) {
  let s = raw.trim();
  // Remove markdown code fences if present
  s = s.replace(/^```(?:mermaid)?\n?/i, '').replace(/\n?```$/i, '');
  // Remove trailing semicolons on lines
  s = s.replace(/;\s*$/gm, '');
  // Remove HTML <br> / <br/> tags inside labels
  s = s.replace(/<br\s*\/?>/gi, ' ');
  // Fix bare -- (without >) by converting to -->
  s = s.replace(/^(\s*\S+\s*)--(?!>)(\s*\S+)/gm, '$1-->$2');
  // Ensure node IDs don't have special chars: fix common pattern like A.B[label] → A_B[label]
  s = s.replace(
    /^(\s*)([A-Za-z][A-Za-z0-9]*)[-./]([A-Za-z][A-Za-z0-9]*)(\[)/gm,
    '$1$2_$3$4',
  );
  return s;
}

function MermaidDiagram({ chart }) {
  const containerRef = useRef(null);
  const uniqueId = useId();
  // Don't reset to '' on chart change — keep old SVG visible until the new one is ready
  const [svg, setSvg] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function render() {
      try {
        // mermaid needs a unique DOM id (no colons from useId)
        const id = `mermaid-${uniqueId.replace(/:/g, '')}`;
        const sanitized = sanitizeMermaid(chart);
        const mermaidApi = await getMermaid();
        const { svg: rendered } = await mermaidApi.render(id, sanitized);
        if (!cancelled) {
          setSvg(rendered);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          console.warn('Mermaid render failed:', err);
          setError(chart); // fallback to raw code
          setSvg('');
        }
      }
    }

    render();
    return () => {
      cancelled = true;
    };
  }, [chart, uniqueId]);

  if (error) {
    return (
      <div className="rounded-lg border bg-muted/30 p-4">
        <pre className="text-sm font-mono text-foreground whitespace-pre-wrap">
          {error}
        </pre>
      </div>
    );
  }

  if (!svg) {
    return (
      // min-h prevents height collapse on first load, reducing scrollbar jitter
      <div className="rounded-lg border bg-muted/30 p-6 flex items-center justify-center min-h-40">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="rounded-lg border bg-muted/30 p-4 flex items-center justify-center [&>svg]:max-w-full"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
