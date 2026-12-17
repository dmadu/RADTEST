import type { Project, Task } from '../../types/domain';

/**
 * placeholder-data
 *
 * Returns static, deterministic placeholder projects and tasks. Invoked as
 * sails.helpers.placeholderData(). Every call returns fresh objects and
 * arrays so callers can never mutate shared module state.
 *
 * This helper reads no config, no environment variables and logs nothing.
 */

interface PlaceholderData {
  projects: Project[];
  tasks: Task[];
}

const PROJECTS: ReadonlyArray<Readonly<Project>> = Object.freeze([
  Object.freeze<Project>({
    id: 'proj-1',
    name: 'Research Portal Refresh',
    description: 'Modernise the research portal landing pages and navigation.',
    status: 'active',
    updatedAt: '2024-05-14T09:30:00.000Z',
  }),
  Object.freeze<Project>({
    id: 'proj-2',
    name: 'Copilot Knowledge Base',
    description: 'Curate knowledge base entries for the Copilot Studio agent.',
    status: 'active',
    updatedAt: '2024-06-02T14:15:00.000Z',
  }),
  Object.freeze<Project>({
    id: 'proj-3',
    name: 'Legacy Intranet Migration',
    description: 'Completed migration of legacy intranet content.',
    status: 'archived',
    updatedAt: '2023-11-20T03:00:00.000Z',
  }),
]);

const TASKS: ReadonlyArray<Readonly<Task>> = Object.freeze([
  Object.freeze<Task>({
    id: 'task-1',
    projectId: 'proj-1',
    title: 'Draft new navigation structure',
    status: 'done',
    dueDate: '2024-05-01T00:00:00.000Z',
  }),
  Object.freeze<Task>({
    id: 'task-2',
    projectId: 'proj-1',
    title: 'Build landing page components',
    status: 'in_progress',
    dueDate: '2024-07-15T00:00:00.000Z',
  }),
  Object.freeze<Task>({
    id: 'task-3',
    projectId: 'proj-1',
    title: 'Accessibility review',
    status: 'todo',
    dueDate: null,
  }),
  Object.freeze<Task>({
    id: 'task-4',
    projectId: 'proj-2',
    title: 'Collect knowledge base sources',
    status: 'in_progress',
    dueDate: '2024-06-30T00:00:00.000Z',
  }),
  Object.freeze<Task>({
    id: 'task-5',
    projectId: 'proj-2',
    title: 'Define knowledge base categories',
    status: 'todo',
    dueDate: null,
  }),
  Object.freeze<Task>({
    id: 'task-6',
    projectId: 'proj-3',
    title: 'Archive legacy content',
    status: 'done',
    dueDate: '2023-11-15T00:00:00.000Z',
  }),
]);

/**
 * Pure builder: returns fresh copies of the static placeholder data.
 */
function buildPlaceholderData(): PlaceholderData {
  return {
    projects: PROJECTS.map((project): Project => ({ ...project })),
    tasks: TASKS.map((task): Task => ({ ...task })),
  };
}

const placeholderDataHelper = {
  friendlyName: 'Placeholder data',

  description:
    'Return static placeholder projects and tasks. Every task references an existing project.',

  sync: false,

  inputs: {},

  exits: {
    success: {
      description: 'Fresh copies of the placeholder projects and tasks.',
    },
  },

  fn: async function (): Promise<PlaceholderData> {
    return buildPlaceholderData();
  },

  buildPlaceholderData,
};

export = placeholderDataHelper;
