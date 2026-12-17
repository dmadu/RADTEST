/**
 * Global variables (sails.config.globals)
 *
 * Only `sails` is exposed globally; helpers, actions, policies and bootstrap
 * use it. No ORM, so no model globals; lodash and async are not exposed.
 */
export const globals = {
  sails: true,
  _: false,
  async: false,
  models: false,
};
