import { memo, useState } from 'react';
import { File, FolderClosed, FolderOpen } from 'lucide-react';

const FileTreeItem = memo(function FileTreeItem({
  item,
  onSelect,
  selectedPath,
  level,
}) {
  const [manualOpen, setManualOpen] = useState(null);
  const shouldExpand =
    item.type === 'folder' &&
    !!selectedPath &&
    selectedPath.startsWith(`${item.path}/`);
  const isOpen = item.type === 'folder' && (manualOpen ?? shouldExpand);
  const isSelected = selectedPath === item.path;

  const handleClick = () => {
    if (item.type === 'folder') {
      setManualOpen((previous) => !(previous ?? shouldExpand));
    } else {
      onSelect(item.fileData);
    }
  };

  return (
    <div className="max-w-full overflow-hidden">
      <button
        type="button"
        className={`flex w-full my-px cursor-pointer select-none items-center gap-1.5 overflow-hidden rounded py-1 text-left font-mono text-sm ${
          isSelected
            ? 'bg-secondary text-foreground'
            : 'hover:bg-secondary text-foreground'
        }`}
        style={{
          paddingLeft: `${level * 18 + 10}px`,
          paddingRight: '8px',
          boxSizing: 'border-box',
        }}
        onClick={handleClick}
        aria-expanded={item.type === 'folder' ? isOpen : undefined}
        aria-current={isSelected && item.type === 'file' ? 'true' : undefined}
      >
        <span className="shrink-0 text-muted-foreground">
          {item.type === 'folder' ? (
            isOpen ? (
              <FolderOpen className="h-4 w-4" />
            ) : (
              <FolderClosed className="h-4 w-4" />
            )
          ) : (
            <File className="h-4 w-4" />
          )}
        </span>
        <span className="min-w-0 mt-0.5 flex-1 truncate">{item.name}</span>
      </button>

      {item.type === 'folder' && isOpen && (
        <div className="relative">
          <span
            className="absolute top-0 bottom-0 w-[1.5px] bg-secondary"
            style={{ left: `${level * 18 + 16}px` }}
          />
          <ProjectFileTree
            items={item.children}
            onSelect={onSelect}
            selectedPath={selectedPath}
            level={level + 1}
          />
        </div>
      )}
    </div>
  );
});

export function ProjectFileTree({
  items,
  onSelect,
  selectedPath,
  level = 0,
}) {
  return (
    <div className="w-full">
      {items.map((item) => (
        <FileTreeItem
          key={item.path}
          item={item}
          onSelect={onSelect}
          selectedPath={selectedPath}
          level={level}
        />
      ))}
    </div>
  );
}
