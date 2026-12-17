import {
  useState,
  useMemo,
  useCallback,
  useEffect,
  useDeferredValue,
  useRef,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import { projectAPI } from '../services/api';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Spinner } from '@/components/ui/spinner';
import { FileDetails } from '@/components/FileDetails';
import { ProjectFileTree } from '@/components/ProjectFileTree';
import { buildFileTree } from '@/lib/fileTree';
import { File, AlertCircle, ArrowLeft } from 'lucide-react';
import {
  buildProjectTabStateKey,
  usePersistentState,
} from '@/hooks/usePersistentState';

export default function Files({ projectId, isPublic = false }) {
  const selectedFileStorageKey = buildProjectTabStateKey(
    projectId,
    'files',
    'selected-file-path',
  );
  const [selectedFilePath, setSelectedFilePath] = usePersistentState(
    selectedFileStorageKey,
    null,
  );
  const [navigationHistory, setNavigationHistory] = useState([]);

  const {
    data: resData,
    isLoading: loading,
    error: queryError,
  } = useQuery({
    queryKey: ['filesPage', projectId, isPublic ? 'public' : 'private'],
    queryFn: () =>
      isPublic
        ? projectAPI.getPublicFilesPage(projectId)
        : projectAPI.getFilesPage(projectId),
    enabled: !!projectId,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const data = resData?.data;
  const deferredData = useDeferredValue(data);
  const isPreparingData = !!data && deferredData !== data;
  const error = queryError?.message ? 'Failed to load project data.' : null;

  // ---------------- DATA PREPROCESSING ----------------
  const processedFiles = useMemo(() => {
    if (!deferredData) return [];
    const rawFiles = Array.isArray(deferredData)
      ? deferredData
      : (deferredData.files ?? deferredData.data?.files);
    return (
      rawFiles?.map((f) => ({
        ...f,
        path: f.path.replace(/\\/g, '/'),
      })) || []
    );
  }, [deferredData]);

  const fileTree = useMemo(() => {
    if (!processedFiles.length) return [];
    return buildFileTree(processedFiles);
  }, [processedFiles]);

  const selectedFile = useMemo(() => {
    if (!selectedFilePath) return null;
    return processedFiles.find((f) => f.path === selectedFilePath) || null;
  }, [processedFiles, selectedFilePath]);

  const handleSelectFile = useCallback(
    (fileData) => {
      setNavigationHistory([]);
      setSelectedFilePath(fileData?.path || null);
    },
    [setSelectedFilePath],
  );

  const handleFileNavigation = useCallback(
    (filePath) => {
      if (selectedFilePath) {
        // Add current file to history before navigating
        setNavigationHistory((prev) => [...prev, selectedFilePath]);
      }
      setSelectedFilePath(filePath);
    },
    [selectedFilePath, setSelectedFilePath],
  );

  const handleGoBack = useCallback(() => {
    setNavigationHistory((prev) => {
      if (prev.length === 0) return prev;
      const newHistory = [...prev];
      const previousFilePath = newHistory.pop();
      setSelectedFilePath(previousFilePath);
      return newHistory;
    });
  }, [setSelectedFilePath]);

  const rightPanelViewportRef = useRef(null);

  useEffect(() => {
    rightPanelViewportRef.current?.scrollTo(0, 0);
  }, [selectedFilePath]);

  // Check if a file path exists in the project
  const isValidFilePath = useCallback(
    (filePath) => {
      if (!filePath) return false;
      return processedFiles.some((f) => f.path === filePath);
    },
    [processedFiles],
  );

  useEffect(() => {
    if (!selectedFilePath || !processedFiles.length) return;
    const stillExists = processedFiles.some((f) => f.path === selectedFilePath);
    if (!stillExists) {
      setSelectedFilePath(null);
    }
  }, [processedFiles, selectedFilePath, setSelectedFilePath]);

  if (loading || isPreparingData) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-muted-foreground">
          <Spinner className="h-8 w-8" />
          <p className="text-sm font-medium">
            {isPreparingData
              ? 'Preparing file index…'
              : 'Loading analysis data…'}
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-destructive">
          <AlertCircle className="h-8 w-8" />
          <p className="text-sm font-medium">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* LEFT: FILE TREE */}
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
                  onSelect={handleSelectFile}
                  selectedPath={selectedFilePath}
                />
              )}
            </div>
          </ScrollArea>
        </div>

        {/* RIGHT: FILE DETAILS PANE */}
        <div className="flex flex-1 min-h-0 h-full flex-col overflow-hidden">
          <ScrollArea
            className="flex-1 min-h-0 bg-background"
            showHorizontalScrollbar
            viewportRef={rightPanelViewportRef}
          >
            <div className="flex flex-1 w-full flex-col">
              {selectedFile ? (
                <div className="w-full relative">
                  {navigationHistory.length > 0 && (
                    <div className="fixed bottom-8 right-8 z-50">
                      <Button onClick={handleGoBack} variant="secondary">
                        <ArrowLeft />
                        Back
                      </Button>
                    </div>
                  )}
                  <FileDetails
                    file={selectedFile}
                    onFileClick={handleFileNavigation}
                    source="files"
                    isValidFilePath={isValidFilePath}
                  />
                </div>
              ) : (
                <div className="grid flex-1 w-full place-items-center px-4">
                  <div className="flex flex-col items-center justify-center text-muted-foreground">
                    <File className="h-12 w-12 mb-2 stroke-[1.75px]" />
                    <p className="text-lg font-semibold">
                      Select a file to view detailed analysis
                    </p>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}
