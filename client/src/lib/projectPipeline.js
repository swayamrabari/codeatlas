export const STEPS = [
  { id: 1, label: 'Choose Method' },
  { id: 2, label: 'Provide Source' },
  { id: 3, label: 'Processing' },
  { id: 4, label: 'Complete' },
];

export const PIPELINE_ZIP = [
  {
    key: 'uploading',
    label: 'Uploading & extracting archive',
    iconName: 'CloudUpload',
  },
  {
    key: 'scanning',
    label: 'Scanning project files',
    iconName: 'FolderSearch',
  },
  {
    key: 'file-docs',
    label: 'Generating file documentation',
    iconName: 'FileText',
  },
  {
    key: 'feature-docs',
    label: 'Generating feature documentation',
    iconName: 'Layers',
  },
  {
    key: 'project-docs',
    label: 'Generating project overview',
    iconName: 'BookOpen',
  },
  {
    key: 'embeddings',
    label: 'Building search embeddings',
    iconName: 'Database',
  },
];

export const PIPELINE_GIT = [
  { key: 'cloning', label: 'Cloning repository', iconName: 'GitBranch' },
  ...PIPELINE_ZIP.slice(1),
];

export const STEP_KEY_TO_INDEX = {
  uploading: 0,
  cloning: 0,
  scanning: 1,
  'file-docs': 2,
  'feature-docs': 3,
  'project-docs': 4,
  embeddings: 5,
  done: 6,
};
