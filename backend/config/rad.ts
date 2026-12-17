/**
 * RAD configuration (sails.config.rad)
 * ------------------------------------
 * Static data for news sources, tools, knowledge base entries and categories.
 * There is no database: this file is the single source of this data.
 *
 * ACCESS RULE
 *   Read this data ONLY through the helper: `await sails.helpers.radConfig()`.
 *   Do not read sails.config.rad directly from actions or other helpers.
 *
 * RESTART REQUIREMENT
 *   Values are loaded into sails.config when the app lifts. After editing this
 *   file, rebuild (tsc) and restart the app for the changes to take effect.
 *
 * VALIDATION (config/bootstrap.ts -> sails.helpers.validateRadConfig)
 *   At startup the configuration is validated. Problems are logged with
 *   sails.log.error as "Invalid RAD configuration in config/rad.ts", listing
 *   every error. The rules are:
 *   - All four collections (categories, newsSources, tools, knowledgeBase) must
 *     be present and must be arrays (an empty array is allowed).
 *   - Every item must be an object.
 *   - Every field listed below is REQUIRED and must be a non-empty string.
 *   - ID UNIQUENESS: `id` must be unique within its own collection (the same id
 *     may appear in different collections).
 *   - CATEGORY REFERENCE: every `categoryId` in newsSources, tools and
 *     knowledgeBase must equal the `id` of an item in `categories`.
 */
import type { RadConfig } from '../types/domain';

export const rad: RadConfig = {
  /**
   * categories - groups used to organise all other items.
   *   id          Unique (within categories), stable identifier, e.g. 'research'.
   *               Referenced by `categoryId` in the other collections.
   *   name        Display name.
   *   description Short explanation of what belongs in the category.
   */
  categories: [
    {
      id: 'research',
      name: 'Research',
      description: 'Research news, tools and guidance for UTS researchers.',
    },
    {
      id: 'teaching',
      name: 'Teaching and Learning',
      description: 'Resources supporting teaching, learning and student success.',
    },
    {
      id: 'digital',
      name: 'Digital Services',
      description: 'IT services, support and digital workplace tools.',
    },
  ],

  /**
   * newsSources - external or internal news feeds/sites.
   *   id         Unique (within newsSources) identifier.
   *   name       Display name of the source.
   *   url        Absolute URL of the news source.
   *   categoryId Must match an `id` in categories.
   */
  newsSources: [
    {
      id: 'uts-newsroom',
      name: 'UTS Newsroom',
      url: 'https://www.uts.edu.au/news',
      categoryId: 'research',
    },
    {
      id: 'uts-research-news',
      name: 'UTS Research News',
      url: 'https://www.uts.edu.au/research/news',
      categoryId: 'research',
    },
    {
      id: 'uts-learning-news',
      name: 'Learning and Teaching News',
      url: 'https://lx.uts.edu.au/blog/',
      categoryId: 'teaching',
    },
  ],

  /**
   * tools - applications and services users can open.
   *   id          Unique (within tools) identifier.
   *   name        Display name of the tool.
   *   description What the tool is used for.
   *   url         Absolute URL where the tool is launched.
   *   categoryId  Must match an `id` in categories.
   */
  tools: [
    {
      id: 'canvas',
      name: 'Canvas',
      description: 'Learning management system for subjects and courses.',
      url: 'https://canvas.uts.edu.au',
      categoryId: 'teaching',
    },
    {
      id: 'service-connect',
      name: 'ServiceConnect',
      description: 'Log IT requests and incidents.',
      url: 'https://serviceconnect.uts.edu.au',
      categoryId: 'digital',
    },
    {
      id: 'research-master',
      name: 'Research Master',
      description: 'Manage research grants, ethics and outputs.',
      url: 'https://www.uts.edu.au/research/research-master',
      categoryId: 'research',
    },
  ],

  /**
   * knowledgeBase - articles and guides.
   *   id         Unique (within knowledgeBase) identifier.
   *   title      Article title.
   *   summary    One or two sentence summary of the article.
   *   url        Absolute URL of the article.
   *   categoryId Must match an `id` in categories.
   */
  knowledgeBase: [
    {
      id: 'kb-mfa-setup',
      title: 'Set up multi-factor authentication',
      summary: 'How to register and use MFA for your UTS account.',
      url: 'https://www.uts.edu.au/current-students/support/it-support/mfa',
      categoryId: 'digital',
    },
    {
      id: 'kb-research-data',
      title: 'Research data management',
      summary: 'Plan, store and share research data in line with UTS policy.',
      url: 'https://www.uts.edu.au/research/research-data-management',
      categoryId: 'research',
    },
  ],
};
