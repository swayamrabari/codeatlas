import Header from '@/components/Header';
import {
  ChooseMethodStep,
  CompleteStep,
  ProcessingStep,
  ProvideSourceStep,
  UploadStepper,
  ValidationDialog,
} from '@/components/UploadProjectSteps';
import { useProjectUploadFlow } from '@/hooks/useProjectUploadFlow';
import { PIPELINE_GIT, PIPELINE_ZIP } from '@/lib/projectPipeline';
import {
  BookOpen,
  CloudUpload,
  Database,
  FileText,
  FolderSearch,
  GitBranch,
  Layers,
} from 'lucide-react';

const PIPELINE_ICONS = {
  CloudUpload,
  FolderSearch,
  FileText,
  Layers,
  BookOpen,
  Database,
  GitBranch,
};

function withPipelineIcons(stages) {
  return stages.map((stage) => ({
    ...stage,
    icon: PIPELINE_ICONS[stage.iconName],
  }));
}

export default function UploadProject() {
  const flow = useProjectUploadFlow();
  const stages = withPipelineIcons(
    flow.method === 'git' ? PIPELINE_GIT : PIPELINE_ZIP,
  );

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <ValidationDialog
        dialog={flow.validationDialog}
        onCancel={flow.handleValidationCancel}
        onContinue={flow.handleValidationContinue}
      />

      <main className="mx-auto max-w-2xl px-6 py-10">
        <h1 className="mb-2 text-center text-3xl font-bold tracking-tight text-foreground">
          Upload Your Project
        </h1>
        <p className="mb-8 text-center text-sm font-medium text-muted-foreground">
          We'll analyze your codebase and will help you to undertand your
          project!
        </p>

        <UploadStepper current={flow.step} />

        {flow.step === 1 && (
          <ChooseMethodStep method={flow.method} onChoose={flow.chooseMethod} />
        )}

        {flow.step === 2 && (
          <ProvideSourceStep
            method={flow.method}
            file={flow.file}
            gitUrl={flow.gitUrl}
            dragActive={flow.dragActive}
            error={flow.error}
            fileInputRef={flow.fileInputRef}
            onDrag={flow.handleDrag}
            onDrop={flow.handleDrop}
            onFileChange={flow.handleFileChange}
            onRemoveFile={flow.removeFile}
            onGitUrlChange={flow.updateGitUrl}
            onBack={flow.backToMethod}
            onZipStart={flow.handleZipUpload}
            onGitStart={flow.handleGitUpload}
          />
        )}

        {flow.step === 3 && (
          <ProcessingStep
            stages={stages}
            method={flow.method}
            error={flow.error}
            projectName={flow.projectName}
            uploading={flow.uploading}
            uploadProgress={flow.uploadProgress}
            pipelineIndex={flow.pipelineIndex}
            pipelineDetail={flow.pipelineDetail}
            projectId={flow.projectId}
            onReset={flow.resetAll}
            onRetry={flow.retry}
            onCancel={flow.handleProcessingCancel}
          />
        )}

        {flow.step === 4 && flow.resultData && (
          <CompleteStep
            resultData={flow.resultData}
            onReset={flow.resetAll}
            onOpenProject={flow.openResultProject}
          />
        )}
      </main>
    </div>
  );
}
