import type { Project } from '../../../types/domain';

interface ProjectList {
  items: Project[];
}

interface PlaceholderProjects {
  projects: Project[];
}

export = {
  friendlyName: 'List projects',

  description:
    'Return the placeholder projects for the signed-in user as {items: Project[]}. No database, ORM or session is used.',

  inputs: {},

  exits: {
    success: {
      description: 'The list of placeholder projects.',
    },
  },

  fn: async function (): Promise<ProjectList> {
    const data: PlaceholderProjects = await sails.helpers.placeholderData();
    const items: Project[] = data.projects;
    sails.log.verbose('GET /api/projects');
    return { items };
  },
};
