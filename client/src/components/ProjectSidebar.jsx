import { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  File,
  Layers,
} from 'lucide-react';

export function SidebarRow({
  label,
  isSelected,
  onClick,
  icon: Icon = BookOpen,
}) {
  return (
    <button
      type="button"
      className={`flex w-full cursor-pointer select-none items-center gap-1.5 overflow-hidden rounded px-2 py-1.5 text-left font-mono text-sm transition-colors ${
        isSelected
          ? 'bg-secondary text-foreground'
          : 'hover:bg-secondary text-foreground'
      }`}
      onClick={onClick}
      aria-pressed={isSelected}
    >
      <span className="shrink-0 text-muted-foreground">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </button>
  );
}

export function FeatureSidebarItem({
  feature,
  selected,
  onSelect,
  onSelectFile,
}) {
  const [manualOpen, setManualOpen] = useState(null);
  const files = (feature.allFiles ?? feature.files ?? [])
    .map((file) => (typeof file === 'string' ? file : file?.path))
    .filter(Boolean);
  const fileCount = feature.fileCount ?? files.length;
  const isSelected =
    selected?.type === 'feature' && selected.key === feature.keyword;
  const hasSelectedFile =
    selected?.type === 'file' &&
    selected.featureKeyword === feature.keyword &&
    files.includes(selected.key);
  const isOpen = files.length > 0 && (manualOpen ?? hasSelectedFile);

  return (
    <div className="max-w-full overflow-hidden">
      <div
        className={`flex items-center gap-1.5 overflow-hidden rounded py-1.5 font-mono text-sm transition-colors ${
          isSelected
            ? 'bg-secondary text-foreground'
            : 'hover:bg-secondary text-foreground'
        }`}
        style={{ paddingLeft: '8px', paddingRight: '8px' }}
      >
        <button
          type="button"
          className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
          onClick={() => setManualOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Collapse feature files' : 'Expand feature files'}
        >
          {isOpen ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-0.5 truncate text-left capitalize"
          onClick={onSelect}
          aria-pressed={isSelected}
        >
          <Layers className="mr-1 h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="truncate">{feature.name}</span>
        </button>
        <span className="shrink-0 text-xs text-muted-foreground">
          {fileCount}
        </span>
      </div>

      {isOpen && (
        <div className="relative mt-0.5">
          <span
            className="absolute top-0 bottom-0 w-[1.5px] bg-secondary"
            style={{ left: '15px' }}
          />
          <div className="space-y-0.5">
            {files.map((filePath) => {
              const isFileSelected =
                selected?.type === 'file' &&
                selected.key === filePath &&
                selected.featureKeyword === feature.keyword;

              return (
                <button
                  type="button"
                  key={filePath}
                  className={`flex w-full cursor-pointer select-none items-center gap-1.5 overflow-hidden rounded py-1.5 text-left font-mono text-sm transition-colors ${
                    isFileSelected
                      ? 'bg-secondary text-foreground'
                      : 'hover:bg-secondary text-foreground'
                  }`}
                  style={{ paddingLeft: '30px', paddingRight: '8px' }}
                  onClick={() => onSelectFile(filePath)}
                  aria-current={isFileSelected ? 'true' : undefined}
                >
                  <span className="shrink-0 text-muted-foreground">
                    <File className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {filePath.split('/').pop()}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
