import {
  validateRadConfig,
  type RadConfigValidationResult,
} from '../../lib/rad-config-validation';

/**
 * validate-rad-config
 *
 * Validates a RAD configuration object: collections present and arrays, items
 * are objects, required string fields are non-empty, ids are unique within a
 * collection and every categoryId references an existing category.
 *
 * Usage: const { valid, errors } = await sails.helpers.validateRadConfig(config);
 */
export = {
  friendlyName: 'Validate RAD config',

  description: 'Validate a RAD configuration object and return { valid, errors }.',

  inputs: {
    config: {
      type: 'ref',
      required: true,
      description: 'The RAD configuration object to validate (usually sails.config.rad).',
    },
  },

  exits: {
    success: {
      outputFriendlyName: 'Validation result',
      outputDescription: 'valid is true when errors is empty.',
      outputType: 'ref',
    },
  },

  fn: async function (inputs: { config: unknown }): Promise<RadConfigValidationResult> {
    return validateRadConfig(inputs.config);
  },
};
