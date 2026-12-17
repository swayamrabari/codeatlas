import { File } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { SectionHeader } from '@/components/SectionHeader';
import { TintedBadge } from '@/components/TintedBadge';

function FileHeader({ file }) {
  return (
    <div className="space-y-3">
      <div className="text-3xl font-bold flex items-center gap-3 break-all ">
        <span className="p-2.5 bg-secondary rounded-lg">
          <File className="h-8 w-8" />
        </span>
        <div>
          <span>{file.path.split('/').pop()}</span>
          <p className="text-muted-foreground font-medium font-mono text-base">
            {file.path}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 pt-2">
        <TintedBadge label={file.type} type="type" />
        {file.category && (
          <TintedBadge label={file.category} type="category" />
        )}
        {file.role && <TintedBadge label={file.role} type="role" />}
        {file.behavior && (
          <TintedBadge label={file.behavior} type="behavior" />
        )}
      </div>
    </div>
  );
}

function RoutesSection({ file }) {
  const routes =
    file.absoluteRoutes && file.absoluteRoutes.length > 0
      ? file.absoluteRoutes
      : file.routes;

  if (!routes || routes.length === 0) return null;

  return (
    <section className="space-y-4">
      <SectionHeader
        title={
          file.mountPrefix ? `API Routes · ${file.mountPrefix}` : 'API Routes'
        }
      />
      <div className="space-y-2">
        {routes.map((route) => (
          <div
            key={`${route.method}:${route.path}`}
            className="flex items-center gap-4 py-1 border-border/40 last:border-0"
          >
            <TintedBadge label={route.method} type="method" />
            <span className="font-mono text-base text-foreground">
              {route.path}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function DependenciesSection({ dependencies }) {
  if (!dependencies || dependencies.length === 0) return null;

  return (
    <section className="space-y-3">
      <SectionHeader title={`Dependencies (${dependencies.length})`} />
      <div className="flex flex-wrap gap-2">
        {dependencies.map((dep) => (
          <Badge
            key={dep}
            variant="secondary"
            className="text-xs font-mono px-2.5 py-1 rounded-md"
          >
            {dep}
          </Badge>
        ))}
      </div>
    </section>
  );
}

function ConnectionsSection({ file }) {
  return (
    <section className="space-y-4">
      <SectionHeader title="Connections" />
      <div className="grid grid-cols-2 gap-8">
        <div className="space-y-1">
          <div className="text-sm font-semibold text-muted-foreground">
            Imports
          </div>
          <div className="text-2xl font-bold">{file.imports?.count || 0}</div>
        </div>
        <div className="space-y-1">
          <div className="text-sm font-semibold text-muted-foreground">
            Exports
          </div>
          <div className="text-2xl font-bold">{file.exportsCount || 0}</div>
        </div>
      </div>
    </section>
  );
}

function ImportPath({ path, isClickableSource, isValidFilePath, onFileClick }) {
  if (isClickableSource && isValidFilePath?.(path)) {
    return (
      <button
        type="button"
        onClick={() => onFileClick && onFileClick(path)}
        className="font-mono text-muted-foreground hover:underline cursor-pointer truncate text-left"
      >
        {path}
      </button>
    );
  }

  return (
    <span className="font-mono text-muted-foreground truncate">{path}</span>
  );
}

function ImportsSection({
  items,
  onFileClick,
  isClickableSource,
  isValidFilePath,
}) {
  if (!items || items.length === 0) return null;

  return (
    <section className="space-y-2">
      <SectionHeader title="Imports" />
      <div className="space-y-1.5 overflow-auto pb-3">
        {items.map((imp) => {
          const names = Array.isArray(imp.imported)
            ? imp.imported.filter((name) => name && name !== '(default)')
            : imp.imported
              ? [imp.imported]
              : [];
          const hasNames = names.length > 0;
          const key = `${imp.path}:${names.join(',') || imp.imported || ''}`;

          return (
            <div
              key={key}
              className="flex items-center gap-2 text-base text-foreground"
            >
              {hasNames ? (
                <>
                  <span className="font-mono text-foreground shrink-0">
                    {names.join(', ')}
                  </span>
                  <span className="text-muted-foreground shrink-0">-</span>
                  <ImportPath
                    path={imp.path}
                    isClickableSource={isClickableSource}
                    isValidFilePath={isValidFilePath}
                    onFileClick={onFileClick}
                  />
                </>
              ) : (
                <ImportPath
                  path={imp.path}
                  isClickableSource={isClickableSource}
                  isValidFilePath={isValidFilePath}
                  onFileClick={onFileClick}
                />
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ExportsSection({ exports }) {
  if (!exports || exports.length === 0) return null;

  return (
    <section className="space-y-2">
      <SectionHeader title="Exports" />
      <div className="space-y-2">
        {exports.map((entry) => (
          <div
            key={`${entry.kind}:${entry.name}`}
            className="flex items-center gap-3"
          >
            <Badge
              variant="secondary"
              className="text-[12px] h-5 min-w-12 justify-center px-2 font-mono text-muted-foreground/70 border-border/50 transition-colors"
            >
              {entry.kind}
            </Badge>
            <span className="font-mono text-base truncate">{entry.name}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function ImportedBySection({
  importedBy,
  onFileClick,
  isClickableSource,
  isValidFilePath,
}) {
  if (!importedBy || importedBy.length === 0) return null;

  return (
    <section className="space-y-2">
      <SectionHeader title="Imported By" />
      <div className="space-y-1">
        {importedBy.map((path) =>
          isClickableSource && isValidFilePath?.(path) ? (
            <button
              type="button"
              key={path}
              onClick={() => onFileClick && onFileClick(path)}
              className="font-mono text-base text-muted-foreground hover:underline cursor-pointer truncate text-left w-full"
            >
              {path}
            </button>
          ) : (
            <div
              key={path}
              className="font-mono text-base text-muted-foreground truncate"
            >
              {path}
            </div>
          ),
        )}
      </div>
    </section>
  );
}

export function FileDetails({ file, onFileClick, source, isValidFilePath }) {
  const isClickableSource = source === 'files';

  return (
    <div className="mx-auto max-w-4xl space-y-10 animate-in fade-in duration-300 p-10 md:p-16 lg:p-20">
      <FileHeader file={file} />
      <RoutesSection file={file} />
      <DependenciesSection dependencies={file.thirdPartyDeps} />
      <ConnectionsSection file={file} />
      <ImportsSection
        items={file.imports?.items}
        onFileClick={onFileClick}
        isClickableSource={isClickableSource}
        isValidFilePath={isValidFilePath}
      />
      <ExportsSection exports={file.exports} />
      <ImportedBySection
        importedBy={file.importedBy}
        onFileClick={onFileClick}
        isClickableSource={isClickableSource}
        isValidFilePath={isValidFilePath}
      />
    </div>
  );
}
