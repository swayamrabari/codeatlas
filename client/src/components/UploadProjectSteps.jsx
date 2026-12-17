import { STEPS } from '@/lib/projectPipeline';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import {
  GitBranch,
  FileArchive,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  CloudUpload,
  AlertCircle,
  FileText,
  X,
  RotateCcw,
} from 'lucide-react';

export function UploadStepper({ current }) {
  return (
    <div className="mb-10 flex items-center justify-center gap-0">
      {STEPS.map((step, index) => {
        const isActive = step.id === current;
        const isComplete = step.id < current;
        return (
          <div key={step.id} className="flex items-center">
            <div className="flex flex-col items-center">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-semibold transition-all duration-300 ${
                  isComplete
                    ? 'border-primary bg-primary text-primary-foreground'
                    : isActive
                      ? 'border-primary bg-primary/10 text-primary scale-110'
                      : 'border-muted-foreground/30 text-muted-foreground'
                }`}
              >
                {isComplete ? <CheckCircle2 className="h-5 w-5" /> : step.id}
              </div>
              <span
                className={`mt-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  isActive || isComplete
                    ? 'text-foreground'
                    : 'text-muted-foreground'
                }`}
              >
                {step.label}
              </span>
            </div>
            {index < STEPS.length - 1 && (
              <div
                className={`mx-3 mb-5 h-0.5 w-14 rounded-full transition-colors duration-300 ${
                  step.id < current ? 'bg-primary' : 'bg-muted-foreground/20'
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function PipelineView({ stages, activeIndex, error, detail }) {
  return (
    <div className="space-y-3">
      {stages.map((stage, index) => {
        const Icon = stage.icon;
        const isActive = index === activeIndex;
        const isComplete = index < activeIndex;
        const isFailed = error && index === activeIndex;
        return (
          <div
            key={stage.key}
            className={`flex items-center gap-4 rounded-lg border-2 px-3 py-3 transition-all duration-500 ${
              isFailed
                ? 'border-destructive/50 bg-destructive/5'
                : isActive
                  ? 'border-primary bg-primary/10 shadow-sm shadow-primary/10'
                  : isComplete
                    ? 'border-border bg-primary/5'
                    : 'border-border bg-card/50 opacity-50'
            }`}
          >
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-all duration-300 ${
                isFailed
                  ? 'bg-destructive/15 text-destructive'
                  : isComplete
                    ? 'bg-primary/15 text-primary'
                    : isActive
                      ? 'bg-primary/15 text-primary'
                      : 'bg-muted text-muted-foreground'
              }`}
            >
              {isFailed ? (
                <AlertCircle className="h-4 w-4" />
              ) : isActive ? (
                <Spinner className="h-4 w-4 text-primary" />
              ) : isComplete ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <Icon className="h-4 w-4" />
              )}
            </div>
            <div className="flex flex-col flex-1 min-w-0">
              <span
                className={`text-sm font-medium ${
                  isFailed
                    ? 'text-destructive'
                    : isActive || isComplete
                      ? 'text-foreground'
                      : 'text-muted-foreground'
                }`}
              >
                {stage.label}
              </span>
              {isActive && !isFailed && detail && (
                <span className="text-xs text-muted-foreground mt-0.5 truncate">
                  {detail}
                </span>
              )}
            </div>
            {isComplete && (
              <Badge
                variant="secondary"
                className="ml-auto text-[10px] bg-primary/10 text-primary border-0 shrink-0"
              >
                Done
              </Badge>
            )}
            {isActive && !isFailed && (
              <span className="ml-auto text-xs text-muted-foreground animate-pulse shrink-0">
                {detail ? 'Working...' : 'In progress...'}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ValidationDetectedSummary({ detected }) {
  if (Object.keys(detected).length === 0) return null;

  return (
    <div className="mb-4 rounded-lg bg-muted/50 p-3 text-xs">
      <p className="mb-2 font-medium text-foreground">Detected:</p>
      <ul className="space-y-1 text-muted-foreground">
        {detected.backend ? (
          <li>✓ Backend: {detected.backend}</li>
        ) : (
          <li>✗ Backend: Not found</li>
        )}
        {detected.frontend ? (
          <li>✓ Frontend: {detected.frontend}</li>
        ) : (
          <li>✗ Frontend: Not found</li>
        )}
        {detected.database ? (
          <li>✓ Database: {detected.database}</li>
        ) : (
          <li>✗ Database: Not found</li>
        )}
      </ul>
    </div>
  );
}

function ValidationSuspiciousImports({ imports }) {
  if (!imports || imports.length === 0) return null;

  return (
    <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs">
      <p className="mb-2 font-medium text-amber-900">
        ⚠ Suspicious imports (not in package.json):
      </p>
      <ul className="space-y-1 text-amber-800">
        {imports.slice(0, 3).map((item) => (
          <li key={`${item.file}:${item.import}`}>
            {item.import} (in {item.file})
          </li>
        ))}
        {imports.length > 3 && (
          <li>... and {imports.length - 3} more</li>
        )}
      </ul>
    </div>
  );
}

export function ValidationDialog({ dialog, onCancel, onContinue }) {
  if (!dialog.open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-md">
        <CardContent className="pt-6">
          <div className="mb-4 flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
            <div>
              <h2 className="font-semibold text-foreground">{dialog.reason}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {dialog.details}
              </p>
            </div>
          </div>

          <ValidationDetectedSummary detected={dialog.detected} />
          <ValidationSuspiciousImports imports={dialog.suspiciousImports} />

          <p className="mb-5 text-xs text-muted-foreground">
            You can still continue if you believe this is a valid MERN project.
            Your choice!
          </p>

          <div className="flex gap-3">
            <Button variant="default" className="flex-1" onClick={onCancel}>
              Cancel
            </Button>
            <Button variant="outline" className="flex-1" onClick={onContinue}>
              Continue Anyway
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function MethodOption({ icon: Icon, title, description, selected, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 bg-card p-8 transition-all duration-200 hover:border-primary/70 hover:shadow-md hover:shadow-primary/5 ${
        selected
          ? 'border-primary/70 shadow-md shadow-primary/5'
          : 'border-border'
      }`}
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary transition-transform group-hover:scale-110">
        <Icon className="h-7 w-7" />
      </div>
      <span className="text-base font-semibold text-foreground">{title}</span>
      <span className="text-xs text-muted-foreground text-center">
        {description}
      </span>
    </button>
  );
}

export function ChooseMethodStep({ method, onChoose }) {
  return (
    <div className="animate-in fade-in-0 slide-in-from-bottom-4 duration-300">
      <p className="mb-5 text-center font-medium text-muted-foreground">
        How would you like to import your project?
      </p>
      <div className="grid grid-cols-2 gap-4">
        <MethodOption
          icon={FileArchive}
          title="Upload ZIP"
          description="Upload a compressed archive of your project"
          selected={method === 'zip'}
          onClick={() => onChoose('zip')}
        />
        <MethodOption
          icon={GitBranch}
          title="Git Repository"
          description="Clone directly from GitHub, GitLab or Bitbucket"
          selected={method === 'git'}
          onClick={() => onChoose('git')}
        />
      </div>
    </div>
  );
}

function ErrorNotice({ message }) {
  if (!message) return null;

  return (
    <div className="mt-4 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2">
      <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
      <p className="text-sm text-destructive">{message}</p>
    </div>
  );
}

function ZipSourceStep({
  file,
  dragActive,
  error,
  fileInputRef,
  onDrag,
  onDrop,
  onFileChange,
  onRemoveFile,
  onBack,
  onStart,
}) {
  return (
    <Card className="border border-border bg-card overflow-hidden">
      <CardContent className="px-6 pt-1">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            <FileArchive className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Upload ZIP File
            </h2>
            <p className="text-xs text-muted-foreground">
              Select a .zip archive containing your project source
            </p>
          </div>
        </div>

        <div
          className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 transition-all duration-200 ${
            dragActive
              ? 'border-primary bg-primary/5 scale-[1.01]'
              : file
                ? 'border-primary/40 bg-primary/5'
                : 'border-border hover:border-muted-foreground/50 cursor-pointer'
          }`}
          onDragEnter={onDrag}
          onDragOver={onDrag}
          onDragLeave={onDrag}
          onDrop={onDrop}
        >
          {file ? (
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">
                  {file.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {(file.size / (1024 * 1024)).toFixed(2)} MB
                </p>
              </div>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onRemoveFile();
                }}
                className="ml-2 flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                aria-label="Remove selected ZIP file"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full cursor-pointer flex-col items-center justify-center"
            >
              <CloudUpload className="mb-3 h-10 w-10 text-muted-foreground/60" />
              <p className="text-sm font-medium text-foreground">
                Drag &amp; drop your ZIP file here
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                or click to browse files
              </p>
            </button>
          )}
          <input
            type="file"
            accept=".zip"
            ref={fileInputRef}
            className="hidden"
            onChange={onFileChange}
          />
        </div>

        <ErrorNotice message={error} />

        <div className="mt-6 flex items-center gap-3">
          <Button variant="outline" onClick={onBack}>
            <ArrowLeft className="mr-1 h-4 w-4" /> Back
          </Button>
          <Button className="flex-1" onClick={onStart} disabled={!file}>
            Start Analysis <ArrowRight className="ml-1 h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function GitSourceStep({ gitUrl, error, onGitUrlChange, onBack, onStart }) {
  return (
    <Card className="border border-border bg-card overflow-hidden">
      <CardContent className="px-6 pt-1">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            <GitBranch className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Git Repository
            </h2>
            <p className="text-xs text-muted-foreground">
              Enter the URL of a public repository
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="git-url" className="text-foreground">
            Repository URL
          </Label>
          <Input
            id="git-url"
            type="text"
            placeholder="https://github.com/user/repo"
            value={gitUrl}
            onChange={(event) => onGitUrlChange(event.target.value)}
            className="h-11"
          />
          <p className="text-xs text-muted-foreground">
            Supports GitHub, GitLab and Bitbucket
          </p>
        </div>

        <ErrorNotice message={error} />

        <div className="mt-6 flex items-center gap-3">
          <Button variant="outline" onClick={onBack}>
            <ArrowLeft className="mr-1 h-4 w-4" /> Back
          </Button>
          <Button className="flex-1" onClick={onStart} disabled={!gitUrl.trim()}>
            Start Analysis <ArrowRight className="ml-1 h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function ProvideSourceStep({
  method,
  file,
  gitUrl,
  dragActive,
  error,
  fileInputRef,
  onDrag,
  onDrop,
  onFileChange,
  onRemoveFile,
  onGitUrlChange,
  onBack,
  onZipStart,
  onGitStart,
}) {
  return (
    <div className="animate-in fade-in-0 slide-in-from-bottom-4 duration-300">
      {method === 'zip' ? (
        <ZipSourceStep
          file={file}
          dragActive={dragActive}
          error={error}
          fileInputRef={fileInputRef}
          onDrag={onDrag}
          onDrop={onDrop}
          onFileChange={onFileChange}
          onRemoveFile={onRemoveFile}
          onBack={onBack}
          onStart={onZipStart}
        />
      ) : (
        <GitSourceStep
          gitUrl={gitUrl}
          error={error}
          onGitUrlChange={onGitUrlChange}
          onBack={onBack}
          onStart={onGitStart}
        />
      )}
    </div>
  );
}

function ProcessingHeading({ error, projectName }) {
  return (
    <div className="mb-2 flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
        {error ? (
          <AlertCircle className="h-5 w-5 text-destructive" />
        ) : (
          <Spinner className="h-5 w-5" />
        )}
      </div>
      <div>
        <h2 className="text-lg font-semibold text-foreground">
          {error ? 'Something went wrong' : 'Analyzing your project'}
        </h2>
        <p className="text-xs font-medium text-muted-foreground">
          {error
            ? 'The process encountered an error'
            : projectName
              ? `"${projectName}" — Processing through 6-step pipeline`
              : 'This may take a few minutes depending on the project size'}
        </p>
      </div>
    </div>
  );
}

export function ProcessingStep({
  stages,
  method,
  error,
  projectName,
  uploading,
  uploadProgress,
  pipelineIndex,
  pipelineDetail,
  projectId,
  onReset,
  onRetry,
  onCancel,
}) {
  return (
    <div className="animate-in fade-in-0 slide-in-from-bottom-4 duration-300">
      <Card className="border border-border bg-card overflow-hidden">
        <CardContent className="px-6 pt-1">
          <ProcessingHeading error={error} projectName={projectName} />

          {method === 'zip' && uploading && pipelineIndex === 0 && (
            <div className="mb-5 mt-4">
              <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                <span>Uploading</span>
                <span>{uploadProgress}%</span>
              </div>
              <Progress value={uploadProgress} className="h-2" />
            </div>
          )}

          {!error && (
            <div className="mb-4 mt-3">
              <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                <span>Overall Progress</span>
                <span>
                  {Math.min(pipelineIndex, stages.length)} / {stages.length}{' '}
                  steps
                </span>
              </div>
              <Progress
                value={
                  (Math.min(pipelineIndex, stages.length) / stages.length) * 100
                }
                className="h-1.5"
              />
            </div>
          )}

          <div className="mt-2">
            <PipelineView
              stages={stages}
              activeIndex={pipelineIndex}
              error={error}
              detail={pipelineDetail}
            />
          </div>

          {error && (
            <div className="mt-5 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3">
              <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}

          {error && (
            <div className="mt-5 flex gap-3">
              <Button variant="outline" onClick={onReset}>
                <RotateCcw className="mr-1 h-4 w-4" /> Start Over
              </Button>
              <Button onClick={onRetry}>Retry</Button>
            </div>
          )}

          {!error && (
            <div className="mt-5 space-y-3">
              <p className="text-xs text-muted-foreground text-center animate-pulse">
                Please wait — progress updates automatically in real-time
              </p>
              {uploading && projectId && (
                <Button
                  variant="outline"
                  className="w-full text-destructive border-destructive/50 hover:bg-destructive/10"
                  onClick={onCancel}
                >
                  <X className="mr-2 h-4 w-4" /> Cancel Upload
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function CompletionStat({ value, label }) {
  if (value === undefined) return null;

  return (
    <div>
      <p className="text-lg font-semibold text-foreground">{value}</p>
      <p>{label}</p>
    </div>
  );
}

export function CompleteStep({ resultData, onReset, onOpenProject }) {
  return (
    <div className="animate-in fade-in-0 slide-in-from-bottom-4 duration-300">
      <Card className="border border-primary/30 bg-card overflow-hidden">
        <CardContent className="p-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <CheckCircle2 className="h-9 w-9 text-primary" />
          </div>
          <h2 className="text-2xl font-bold text-foreground">
            Analysis Complete!
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Your project has been successfully analyzed and is ready to explore.
          </p>

          {resultData.projectName && (
            <Badge variant="secondary" className="mt-4 text-sm px-3 py-1">
              {resultData.projectName}
            </Badge>
          )}

          <div className="mt-4 flex justify-center gap-6 text-center text-sm text-muted-foreground">
            <CompletionStat
              value={resultData.data?.summary?.files}
              label="Files"
            />
            <CompletionStat
              value={resultData.data?.summary?.features}
              label="Features"
            />
            <CompletionStat
              value={resultData.data?.summary?.relationships}
              label="Relationships"
            />
          </div>

          <div className="mt-8 flex justify-center gap-3">
            <Button variant="outline" onClick={onReset}>
              Upload Another
            </Button>
            <Button onClick={onOpenProject}>
              Open Project <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
