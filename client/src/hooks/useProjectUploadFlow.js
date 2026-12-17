import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { projectAPI } from '../services/api';
import { STEP_KEY_TO_INDEX } from '../lib/projectPipeline';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const EMPTY_VALIDATION = {
  open: false,
  reason: '',
  details: '',
  detected: {},
  suspiciousImports: [],
};

export function useProjectUploadFlow() {
  const [searchParams] = useSearchParams();
  const resumeId = searchParams.get('resume');
  const resumeMethod = searchParams.get('method') || 'zip';

  const [step, setStep] = useState(resumeId ? 3 : 1);
  const [method, setMethod] = useState(resumeId ? resumeMethod : '');
  const [file, setFile] = useState(null);
  const [gitUrl, setGitUrl] = useState('');
  const [uploading, setUploading] = useState(!!resumeId);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [pipelineIndex, setPipelineIndex] = useState(resumeId ? 2 : 0);
  const [pipelineDetail, setPipelineDetail] = useState(null);
  const [error, setError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [resultData, setResultData] = useState(null);
  const fileInputRef = useRef(null);
  const navigate = useNavigate();
  const uploadingRef = useRef(false);

  const [projectId, setProjectId] = useState(resumeId || null);
  const [projectName, setProjectName] = useState('');
  const [sseProjectId, setSseProjectId] = useState(resumeId || null);
  const sseRef = useRef(null);
  const pollRef = useRef(null);
  const abortControllerRef = useRef(null);

  const [validationDialog, setValidationDialog] = useState(EMPTY_VALIDATION);

  useEffect(() => {
    uploadingRef.current = uploading;
  }, [uploading]);

  const disconnectSSE = useCallback(() => {
    setSseProjectId(null);
  }, []);

  const fetchFinalStatus = useCallback(
    async (pid) => {
      try {
        const response = await projectAPI.getProjectStatus(pid);
        setResultData({
          projectId: pid,
          projectName: response.data?.name || projectName || '',
          data: {
            summary: {
              files: response.data?.totalFiles,
              features: response.data?.featureCount,
            },
          },
        });
        setStep(4);
        setUploading(false);
      } catch {
        setResultData({
          projectId: pid,
          projectName: projectName || '',
          data: { summary: {} },
        });
        setStep(4);
        setUploading(false);
      }
    },
    [projectName],
  );

  const startFallbackPolling = useCallback(
    (pid) => {
      if (pollRef.current) return;
      pollRef.current = setInterval(async () => {
        try {
          const response = await projectAPI.getProjectStatus(pid);
          const status = response.data?.status;
          const progress = response.data?.docProgress;

          if (response.data?.name) setProjectName(response.data.name);

          if (progress?.step) {
            const index = STEP_KEY_TO_INDEX[progress.step];
            if (index !== undefined) {
              setPipelineIndex(index);
              setPipelineDetail(progress.detail || null);
            }
          }

          if (
            status === 'ready' ||
            progress?.step === 'done' ||
            progress?.step === 'error'
          ) {
            clearInterval(pollRef.current);
            pollRef.current = null;
            if (progress?.step === 'error') {
              setError(progress.detail || 'Documentation generation failed');
            } else {
              setPipelineIndex(6);
              setPipelineDetail(null);
              fetchFinalStatus(pid);
            }
          }
        } catch {
          // Keep polling until a terminal state is reached.
        }
      }, 3000);
    },
    [fetchFinalStatus],
  );

  const connectSSE = useCallback((pid) => {
    setSseProjectId(pid);
  }, []);

  const fetchFinalStatusRef = useRef(fetchFinalStatus);
  const startFallbackPollingRef = useRef(startFallbackPolling);

  useEffect(() => {
    fetchFinalStatusRef.current = fetchFinalStatus;
    startFallbackPollingRef.current = startFallbackPolling;
  }, [fetchFinalStatus, startFallbackPolling]);

  useEffect(() => {
    if (!sseProjectId) return undefined;

    const url = `${API_URL}/projects/${sseProjectId}/overview/progress`;
    const eventSource = new EventSource(url, { withCredentials: true });
    sseRef.current = eventSource;

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const stepKey = data.step;

        if (stepKey === 'done') {
          setSseProjectId(null);
          setPipelineIndex(6);
          setPipelineDetail(null);
          fetchFinalStatusRef.current?.(sseProjectId);
          return;
        }

        if (stepKey === 'error') {
          setSseProjectId(null);
          setError(data.detail || 'Documentation generation failed');
          return;
        }

        const index = STEP_KEY_TO_INDEX[stepKey];
        if (index !== undefined) {
          setPipelineIndex(index);
          setPipelineDetail(data.detail || null);
        }
      } catch {
        // Ignore malformed progress events.
      }
    };

    eventSource.onerror = () => {
      setSseProjectId(null);
      startFallbackPollingRef.current?.(sseProjectId);
    };

    return () => {
      eventSource.close();
      if (sseRef.current === eventSource) {
        sseRef.current = null;
      }
    };
  }, [sseProjectId]);

  const cleanupAll = useCallback(() => {
    disconnectSSE();
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, [disconnectSSE]);

  useEffect(() => cleanupAll, [cleanupAll]);

  const enterDocPhase = useCallback(
    (pid) => {
      setProjectId(pid);
      setPipelineIndex(2);
      setPipelineDetail(null);
      connectSSE(pid);
    },
    [connectSSE],
  );

  const handleDrag = useCallback((event) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.type === 'dragenter' || event.type === 'dragover') {
      setDragActive(true);
    } else if (event.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((event) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    setError('');
    if (event.dataTransfer.files?.[0]) {
      const droppedFile = event.dataTransfer.files[0];
      if (droppedFile.name.endsWith('.zip')) {
        setFile(droppedFile);
      } else {
        setError('Please upload a ZIP file');
      }
    }
  }, []);

  const handleFileChange = (event) => {
    setError('');
    if (event.target.files?.[0]) setFile(event.target.files[0]);
  };

  const removeFile = () => {
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const showValidationError = (requestError) => {
    setValidationDialog({
      open: true,
      reason: requestError.response.data?.error || 'Project validation failed',
      details:
        requestError.response.data?.details ||
        'This project may not be a MERN stack project',
      detected: requestError.response.data?.detected || {},
      suspiciousImports: requestError.response.data?.suspiciousImports || [],
    });
  };

  const setUploadProgressFromEvent = (progressEvent) => {
    const percent = Math.round(
      (progressEvent.loaded * 100) / progressEvent.total,
    );
    setUploadProgress(percent);
    if (percent >= 100) {
      setPipelineIndex(1);
      setPipelineDetail('Analyzing project structure...');
    }
  };

  const handleZipUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError('');
    setUploadProgress(0);
    setPipelineIndex(0);
    setPipelineDetail(null);
    setStep(3);

    try {
      const result = await projectAPI.uploadZip(file, setUploadProgressFromEvent);
      setResultData(result);
      setProjectName(result.projectName || '');
      enterDocPhase(result.projectId);
    } catch (requestError) {
      console.error('Upload error:', requestError);
      if (requestError.response?.status === 422) {
        showValidationError(requestError);
        setUploading(false);
      } else {
        setError(
          requestError.response?.data?.error ||
            requestError.message ||
            'Upload failed',
        );
        setUploading(false);
      }
    }
  };

  const handleGitUpload = async () => {
    const trimmedUrl = gitUrl.trim();
    if (!trimmedUrl) return;

    if (
      !trimmedUrl.includes('github.com') &&
      !trimmedUrl.includes('gitlab.com') &&
      !trimmedUrl.includes('bitbucket.org')
    ) {
      setError('Please enter a valid GitHub, GitLab, or Bitbucket URL');
      return;
    }

    setUploading(true);
    setError('');
    setPipelineIndex(0);
    setPipelineDetail('Connecting to repository...');
    setStep(3);

    try {
      const result = await projectAPI.uploadGit(trimmedUrl);
      setResultData(result);
      setProjectName(result.projectName || '');
      enterDocPhase(result.projectId);
    } catch (requestError) {
      console.error('Git upload error:', requestError);
      setUploading(false);

      if (requestError.response?.status === 422) {
        showValidationError(requestError);
        return;
      }

      let errorMessage = 'Failed to clone repository';
      if (
        requestError.code === 'ECONNABORTED' ||
        requestError.message?.includes('timeout')
      ) {
        errorMessage =
          'Request timed out. The repository might be too large or your connection is slow.';
      } else if (requestError.response?.data?.message) {
        errorMessage = requestError.response.data.message;
      } else if (requestError.response?.data?.error) {
        errorMessage = requestError.response.data.error;
      } else if (requestError.message) {
        errorMessage = requestError.message;
      }
      setError(errorMessage);
    }
  };

  const handleValidationCancel = async () => {
    setValidationDialog((previous) => ({ ...previous, open: false }));
    setUploading(false);
    setError('');

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    cleanupAll();

    setTimeout(() => {
      navigate('/dashboard');
    }, 300);
  };

  const handleValidationContinue = async () => {
    setValidationDialog((previous) => ({ ...previous, open: false }));
    setUploading(true);
    setError('');

    if (method === 'zip' && file) {
      try {
        const result = await projectAPI.uploadZip(
          file,
          setUploadProgressFromEvent,
          true,
        );
        setResultData(result);
        setProjectName(result.projectName || '');
        enterDocPhase(result.projectId);
      } catch (requestError) {
        console.error('Upload error on continue:', requestError);
        setError(
          requestError.response?.data?.error ||
            requestError.message ||
            'Upload failed',
        );
        setUploading(false);
      }
    } else if (method === 'git' && gitUrl.trim()) {
      try {
        const result = await projectAPI.uploadGit(gitUrl.trim(), true);
        setResultData(result);
        setProjectName(result.projectName || '');
        enterDocPhase(result.projectId);
      } catch (requestError) {
        console.error('Git upload error on continue:', requestError);
        setError(
          requestError.response?.data?.error ||
            requestError.message ||
            'Upload failed',
        );
        setUploading(false);
      }
    }
  };

  const handleProcessingCancel = async () => {
    setUploading(false);
    disconnectSSE();

    if (projectId) {
      try {
        await projectAPI.cancelProjectUpload(projectId);
      } catch (requestError) {
        console.error('Error cancelling project:', requestError);
      }
    }

    cleanupAll();

    setTimeout(() => {
      navigate('/dashboard');
    }, 300);
  };

  const openResultProject = () => {
    if (!resultData) return;
    navigate(`/project/${resultData.projectId}`, {
      state: { data: resultData },
    });
  };

  const resetAll = () => {
    cleanupAll();
    setStep(1);
    setMethod(null);
    setFile(null);
    setGitUrl('');
    setUploading(false);
    setUploadProgress(0);
    setPipelineIndex(0);
    setPipelineDetail(null);
    setError('');
    setResultData(null);
    setProjectId(null);
    setProjectName('');
    setValidationDialog(EMPTY_VALIDATION);
  };

  const chooseMethod = (nextMethod) => {
    setMethod(nextMethod);
    setStep(2);
    setError('');
  };

  const backToMethod = () => {
    setStep(1);
    setError('');
  };

  const updateGitUrl = (value) => {
    setGitUrl(value);
    setError('');
  };

  const retry = () => {
    setError('');
    if (method === 'zip') {
      handleZipUpload();
    } else {
      handleGitUpload();
    }
  };

  return {
    step,
    method,
    file,
    gitUrl,
    uploading,
    uploadProgress,
    pipelineIndex,
    pipelineDetail,
    error,
    dragActive,
    resultData,
    projectId,
    projectName,
    validationDialog,
    fileInputRef,
    handleDrag,
    handleDrop,
    handleFileChange,
    removeFile,
    handleZipUpload,
    handleGitUpload,
    handleValidationCancel,
    handleValidationContinue,
    handleProcessingCancel,
    resetAll,
    chooseMethod,
    backToMethod,
    updateGitUrl,
    retry,
    openResultProject,
  };
}
