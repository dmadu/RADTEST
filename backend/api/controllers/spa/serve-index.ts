import fs from 'fs';
import path from 'path';
import { resolvePublicDir } from '../../../lib/paths';

interface ServeIndexContext {
  res: SailsResponse;
}

interface ServeIndexExits {
  notFound: (message: string) => unknown;
}

export = {
  friendlyName: 'Serve SPA index',

  description: 'Return public/index.html for the client-side routes listed in config/routes.ts.',

  inputs: {},

  exits: {
    success: {
      description: 'The SPA index.html was sent.',
    },
    notFound: {
      description: 'The SPA has not been built into public/.',
      responseType: 'notFound',
    },
  },

  fn: async function (
    this: ServeIndexContext,
    _inputs: Record<string, never>,
    exits: ServeIndexExits,
  ): Promise<unknown> {
    const indexPath = path.join(resolvePublicDir(), 'index.html');
    let html: string;
    try {
      html = await fs.promises.readFile(indexPath, 'utf8');
    } catch {
      sails.log.warn('spa/serve-index: public/index.html not found');
      return exits.notFound('The web app is not available.');
    }
    this.res.set('Cache-Control', 'no-cache');
    this.res.type('html');
    return this.res.send(html);
  },
};
