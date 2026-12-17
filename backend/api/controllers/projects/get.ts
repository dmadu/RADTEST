import type { Project } from '../../../types/domain';

interface GetProjectInputs {
  id: Project['id'];
}

interface PlaceholderProjects {
  projects: Project[];
}

export = {
  friendlyName: 'Get project',

  description:
    'Return a single placeholder project by id as a bare object, or 404 not_found when it does not exist.',

  inputs: {
    id: {
      type: 'string',
      required: true,
      description: 'The id of the project to return.',
    },
  },

  exits: {
    success: {
      description: 'The matching placeholder project.',
    },
    notFound: {
      description: 'No placeholder project matches the given id.',
      responseType: 'notFound',
    },
  },

  fn: async function (inputs: GetProjectInputs): Promise<Project> {
    const data: PlaceholderProjects = await sails.helpers.placeholderData();
    const project: Project | undefined = data.projects.find((p: Project) => p.id === inputs.id);

    if (!project) {
      sails.log.verbose('GET /api/projects/:id - not found');
      throw { notFound: 'Project not found' };
    }

    sails.log.verbose('GET /api/projects/:id');
    return project;
  },
};
