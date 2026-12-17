/**
 * tasks/get
 *
 * GET /api/tasks/:id
 *
 * Returns a single placeholder task as a bare object, or triggers the notFound
 * exit (404 { error: { code: 'not_found', message } }) when no task matches.
 *
 * Authentication and role checks come from the global policies in
 * config/policies.ts. The data comes only from the placeholder-data helper.
 */
import type { Task } from '../../../types/domain';

interface GetTaskInputs {
  id: Task['id'];
}

interface PlaceholderTasksSource {
  tasks: Task[];
}

module.exports = {
  friendlyName: 'Get task',

  description: 'Get a single placeholder task by id.',

  inputs: {
    id: {
      type: 'string',
      required: true,
      description: 'The id of the task to return.',
    },
  },

  exits: {
    success: {
      description: 'The matching task.',
    },
    notFound: {
      description: 'No task exists with the given id.',
      responseType: 'notFound',
    },
  },

  fn: async function (inputs: GetTaskInputs): Promise<Task> {
    const data = (await sails.helpers.placeholderData()) as PlaceholderTasksSource;
    const allTasks: Task[] = Array.isArray(data.tasks) ? data.tasks : [];

    const task = allTasks.find((candidate) => candidate.id === inputs.id);
    if (!task) {
      throw { notFound: 'Task not found.' };
    }

    return task;
  },
};
