import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useDeferredValue,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import { projectAPI } from '../services/api';
import { ScrollArea } from '@/components/ui/scroll-area';
import { File, Sparkles, AlertCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { CodeBlock } from 'react-code-block';
import { codeTheme } from '../lib/codeTheme';
import { useTheme } from '../contexts/ThemeContext';
import { themes } from 'prism-react-renderer';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Spinner } from '@/components/ui/spinner';
import { ProjectFileTree } from '@/components/ProjectFileTree';
import { buildFileTree } from '@/lib/fileTree';
import {
  buildProjectTabStateKey,
  usePersistentState,
} from '@/hooks/usePersistentState';

function getLanguage(filePath) {
  const ext = filePath.split('.').pop()?.toLowerCase() || '';
  // return extension not full extension to language mapping, default to plaintext
  return ext;
}

const MAX_DISPLAY_FILE_SIZE = 512 * 1024; // 512KB - avoid rendering huge files as code
const MAX_SYNTAX_HIGHLIGHT_SIZE = 128 * 1024; // Avoid expensive tokenization for large files

function normalizeSourceFiles(sourceData) {
  const files = Array.isArray(sourceData) ? sourceData : sourceData?.files;
  if (!files?.length) return [];
  return files.map((file) => ({
    ...file,
    path: (file.path || '').replace(/\\/g, '/'),
  }));
}

function findSelectedFile(files, selectedPath) {
  if (!selectedPath) return null;
  return files.find((file) => file.path === selectedPath) || null;
}

function resolveFileContentState(fileQueryError, fileRes) {
  if (fileQueryError) {
    return {
      error: fileQueryError.message || 'Failed to load file content.',
      content: '',
    };
  }

  if (!fileRes) return { error: null, content: '' };

  if (fileRes.success === false) {
    return { error: 'Could not load file.', content: '' };
  }

  const raw =
    fileRes.content ?? fileRes.data?.content ?? '';

  if (typeof raw !== 'string') {
    return { error: 'File is not text.', content: '' };
  }

  if (raw.length > MAX_DISPLAY_FILE_SIZE) {
    return {
      error: `File is too large to display (${(raw.length / 1024).toFixed(0)} KB).`,
      content: '',
    };
  }

  return { error: null, content: raw || 'No content' };
}

function getSelectedFileSummary(fileRes, selectedFile) {
  return (
    fileRes?.file?.aiDocumentation?.shortSummary ??
    fileRes?.data?.file?.aiDocumentation?.shortSummary ??
    selectedFile?.aiDocumentation?.shortSummary ??
    ''
  );
}

function SourceLoading({ isPreparingData }) {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="flex flex-col items-center gap-4 text-muted-foreground">
        <Spinner className="h-8 w-8" />
        <p className="text-sm font-medium">
          {isPreparingData
            ? 'Preparing source view…'
            : 'Loading project files…'}
        </p>
      </div>
    </div>
  );
}

function SourceError({ message }) {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-destructive">
        <AlertCircle className="h-8 w-8" />
        <p className="text-sm font-medium">{message}</p>
      </div>
    </div>
  );
}

function SourceSidebar({ fileTree, selectedPath, onSelect }) {
  return (
    <div className="flex h-full min-h-0 w-80 flex-col overflow-hidden border-r bg-muted/5">
      <ScrollArea className="h-full flex-1">
        <div className="flex-1 w-full max-w-[320px] overflow-hidden p-2 pb-20">
          {fileTree.length === 0 ? (
            <div className="grid flex-1 w-full place-items-center text-center text-sm text-muted-foreground">
              No files in this project.
            </div>
          ) : (
            <ProjectFileTree
              items={fileTree}
              onSelect={onSelect}
              selectedPath={selectedPath}
            />
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

function SourceFileHeader({
  file,
  summary,
  dialogOpen,
  onDialogOpenChange,
}) {
  return (
    <div className="border-b bg-muted/5 px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center font-mono gap-2 text-lg font-bold leading-tight">
            {file.path.split('/').pop()}
            <Badge variant="secondary" className="ml-1 text-xs">
              {file.type}
            </Badge>
          </h2>
          <p className="truncate font-mono text-sm text-muted-foreground">
            {file.path}
          </p>
        </div>

        <Dialog open={dialogOpen} onOpenChange={onDialogOpenChange}>
          <DialogTrigger asChild>
            <Button
              variant="secondary"
              size="icon"
              className="shrink-0"
              aria-label="Show file summary"
            >
              <Sparkles className="h-5 w-5" />
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-xl">
            <DialogHeader className="flex flex-col gap-1">
              <DialogTitle>Summary</DialogTitle>
              <DialogDescription className="font-mono text-base break-all">
                {file.path}
              </DialogDescription>
            </DialogHeader>
            <div className="text-[15px] leading-relaxed [&_code]:bg-muted [&_code]:px-1.5 [&_code]:pt-0 [&_code]:pb-0.5 [&_code]:text-[0.85rem] [&_code]:border [&_code]:border-border [&_code]:rounded">
              {summary ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {summary}
                </ReactMarkdown>
              ) : (
                <p className="text-muted-foreground">
                  No summary available for this file.
                </p>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

function SourcePreview({
  selectedFile,
  fileContent,
  fileContentLoading,
  fileContentError,
  isPreviewReady,
  shouldUsePlainTextPreview,
}) {
  const { theme } = useTheme();

  if (!selectedFile) {
    return (
      <div className="grid flex-1 w-full place-items-center px-4">
        <div className="flex flex-col items-center justify-center text-muted-foreground">
          <File className="mb-2 h-12 w-12 stroke-[1.75px]" />
          <p className="text-lg font-semibold">
            Select a file to view source code
          </p>
        </div>
      </div>
    );
  }

  if (fileContentLoading) {
    return (
      <div className="grid flex-1 w-full place-items-center px-4">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Spinner className="h-8 w-8" />
          <p className="text-sm font-medium">Loading file content…</p>
        </div>
      </div>
    );
  }

  if (fileContentError) {
    return (
      <div className="grid flex-1 w-full place-items-center p-4">
        <div className="flex flex-col items-center gap-3 text-destructive">
          <AlertCircle className="h-8 w-8" />
          <p className="text-sm font-medium">{fileContentError}</p>
        </div>
      </div>
    );
  }

  if (!isPreviewReady) {
    return (
      <div className="grid flex-1 w-full place-items-center px-4">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Spinner className="h-8 w-8" />
          <p className="text-sm font-medium">Preparing source preview…</p>
        </div>
      </div>
    );
  }

  if (shouldUsePlainTextPreview) {
    return (
      <div className="w-full min-w-max">
        <div className="border-b bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
          Large file detected. Showing plain text preview for smooth
          navigation.
        </div>
        <pre className="px-4 py-3 pb-20 text-sm leading-6 whitespace-pre font-mono">
          {fileContent}
        </pre>
      </div>
    );
  }

  return (
    <div className="explorer-code-block w-full min-w-max">
      <CodeBlock
        code={fileContent}
        theme={theme === 'light' ? themes.vsLight : codeTheme}
        language={getLanguage(selectedFile.path)}
      >
        <CodeBlock.Code className="px-4 py-3 pb-20 text-base min-w-max">
          <div className="table w-full min-w-max">
            <CodeBlock.LineContent className="table-row whitespace-pre">
              <CodeBlock.LineNumber className="table-cell w-10 pr-5 text-right text-muted-foreground/80 select-none align-middle" />
              <CodeBlock.Token />
            </CodeBlock.LineContent>
          </div>
        </CodeBlock.Code>
      </CodeBlock>
    </div>
  );
}

export default function Source({ projectId, isPublic = false }) {
  const selectedFileStorageKey = buildProjectTabStateKey(
    projectId,
    'source',
    'selected-file-path',
  );
  const [selectedFilePath, setSelectedFilePath] = usePersistentState(
    selectedFileStorageKey,
    null,
  );
  const [summaryDialogOpen, setSummaryDialogOpen] = useState(false);
  const [previewReadyPath, setPreviewReadyPath] = useState(null);

  const {
    data: resData,
    isLoading: loading,
    error: queryError,
  } = useQuery({
    queryKey: ['sourceFileList', projectId, isPublic ? 'public' : 'private'],
    queryFn: () =>
      isPublic
        ? projectAPI.getPublicSourceFileList(projectId)
        : projectAPI.getSourceFileList(projectId),
    enabled: !!projectId,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const data = resData?.data;
  const deferredData = useDeferredValue(data);
  const isPreparingData = !!data && deferredData !== data;
  const error = queryError?.message ? 'Failed to load project data.' : null;

  const processedFiles = useMemo(
    () => normalizeSourceFiles(deferredData),
    [deferredData],
  );

  const selectedFile = useMemo(
    () => findSelectedFile(processedFiles, selectedFilePath),
    [processedFiles, selectedFilePath],
  );

  const fileTree = useMemo(() => {
    if (!processedFiles.length) return [];
    return buildFileTree(processedFiles);
  }, [processedFiles]);

  const {
    data: fileRes,
    isLoading: fileContentLoading,
    error: fileQueryError,
  } = useQuery({
    queryKey: [
      'fileContent',
      projectId,
      selectedFile?.path,
      isPublic ? 'public' : 'private',
    ],
    queryFn: ({ signal }) =>
      isPublic
        ? projectAPI.getPublicSourceFileContent(
            projectId,
            selectedFile.path,
            signal,
          )
        : projectAPI.getSourceFileContent(projectId, selectedFile.path, signal),
    enabled: !!projectId && !!selectedFile?.path,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const { error: fileContentError, content: fileContent } =
    resolveFileContentState(fileQueryError, fileRes);

  const selectedFileSummary = getSelectedFileSummary(fileRes, selectedFile);

  useEffect(() => {
    if (!selectedFilePath || !processedFiles.length) return;
    const stillExists = processedFiles.some((f) => f.path === selectedFilePath);
    if (!stillExists) {
      setSelectedFilePath(null);
    }
  }, [processedFiles, selectedFilePath, setSelectedFilePath]);

  const handleSelectFile = useCallback(
    (fileData) => {
      setSelectedFilePath(fileData?.path || null);
      setSummaryDialogOpen(false);
    },
    [setSelectedFilePath],
  );

  useEffect(() => {
    if (!selectedFile?.path) return;

    let timeoutId = null;
    const rafId = window.requestAnimationFrame(() => {
      timeoutId = window.setTimeout(() => {
        setPreviewReadyPath(selectedFile.path);
      }, 0);
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
    };
  }, [selectedFile?.path]);

  const isPreviewReady =
    !!selectedFile?.path && previewReadyPath === selectedFile.path;

  const shouldUsePlainTextPreview =
    !!fileContent && fileContent.length > MAX_SYNTAX_HIGHLIGHT_SIZE;

  if (loading || isPreparingData) {
    return <SourceLoading isPreparingData={isPreparingData} />;
  }

  if (error) return <SourceError message={error} />;
  if (!data) return null;

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <SourceSidebar
          fileTree={fileTree}
          selectedPath={selectedFilePath}
          onSelect={handleSelectFile}
        />

        <div className="flex flex-1 min-h-0 h-full flex-col overflow-hidden">
          {selectedFile && (
            <SourceFileHeader
              file={selectedFile}
              summary={selectedFileSummary}
              dialogOpen={summaryDialogOpen}
              onDialogOpenChange={setSummaryDialogOpen}
            />
          )}
          <ScrollArea
            className="flex-1 min-h-0 bg-background"
            showHorizontalScrollbar
          >
            <div className="flex flex-1 w-full flex-col">
              <SourcePreview
                selectedFile={selectedFile}
                fileContent={fileContent}
                fileContentLoading={fileContentLoading}
                fileContentError={fileContentError}
                isPreviewReady={isPreviewReady}
                shouldUsePlainTextPreview={shouldUsePlainTextPreview}
              />
            </div>
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}
