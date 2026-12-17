/**
 * tasks/list
 *
 * GET /api/tasks?projectId=<id>
 *
 * Returns every placeholder task, optionally filtered by projectId.
 * The response is always { items: Task[] }. A projectId that matches no tasks
 * returns { items: [] }, never 404.
 *
 * Authentication and role checks come from the global policies in
 * config/policies.ts ('*': ['isAuthenticated', 'hasRequiredRole']).
 * The data comes only from the placeholder-data helper. There is no database,
 * session or server-side state.
 */
import type { Task } from '../../../types/domain';

interface ListTasksInputs {
  projectId?: Task['projectId'];
}

interface ListTasksResult {
  items: Task[];
}

interface PlaceholderTasksSource {
  tasks: Task[];
}

module.exports = {
  friendlyName: 'List tasks',

  description:
    'List the placeholder tasks for the signed-in user, optionally filtered by projectId.',

  inputs: {
    projectId: {
      type: 'string',
      required: false,
      description: 'Only return tasks that belong to this project id.',
    },
  },

  exits: {
    success: {
      description: 'The (optionally filtered) list of tasks.',
    },
  },

  fn: async function (inputs: ListTasksInputs): Promise<ListTasksResult> {
    const data = (await sails.helpers.placeholderData()) as PlaceholderTasksSource;
    const allTasks: Task[] = Array.isArray(data.tasks) ? data.tasks : [];

    const { projectId } = inputs;
    const items: Task[] =
      typeof projectId === 'string' && projectId.length > 0
        ? allTasks.filter((task) => task.projectId === projectId)
        : allTasks.slice();

    return { items };
  },
};
