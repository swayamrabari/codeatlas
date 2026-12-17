import Header from '@/components/Header';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RefreshCw } from 'lucide-react';

const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'insights', label: 'Insights' },
  { value: 'files', label: 'Files' },
  { value: 'source', label: 'Source' },
  { value: 'ask', label: 'Ask' },
];

export function ProjectLoadingState({ projectName, message }) {
  return (
    <div className="h-screen flex flex-col">
      <Header projectName={projectName} />
      <div className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Spinner className="h-8 w-8 text-primary" />
          <p className="text-muted-foreground">{message}</p>
        </div>
      </div>
    </div>
  );
}

export function ProjectTabs({
  activeTab,
  onTabChange,
  onPreloadTab,
  isSwitchingTab,
  endContent,
  className = 'border-b px-4 flex gap-6',
  indicatorClassName = 'flex items-center text-muted-foreground pr-2',
}) {
  return (
    <div className={className}>
      <Tabs
        value={activeTab}
        onValueChange={onTabChange}
        className="w-full"
      >
        <TabsList variant="line" className="justify-start *:cursor-pointer">
          {TABS.map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              onMouseEnter={() => onPreloadTab(tab.value)}
              onFocus={() => onPreloadTab(tab.value)}
            >
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isSwitchingTab && (
        <div className={indicatorClassName}>
          <RefreshCw className="h-4 w-4 animate-spin" />
        </div>
      )}
      {endContent}
    </div>
  );
}
