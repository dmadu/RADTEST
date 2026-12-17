/**
 * Stateless HTTP middleware. No cookieParser and no session.
 * poweredBy is omitted so no X-Powered-By header is sent.
 *
 * Only /assets/* is served statically, from public/assets (the Vite build
 * output). Every other URL goes to the router, so unknown paths return 404.
 */
import path from 'path';
import serveStatic from 'serve-static';
import type { Request, Response } from 'express';
import { resolvePublicDir } from '../lib/paths';

const ASSETS_PREFIX = '/assets/';

const serveAssets = serveStatic(path.join(resolvePublicDir(), 'assets'), {
  index: false,
  fallthrough: true,
  immutable: true,
  maxAge: '1y',
});

export const http = {
  middleware: {
    order: ['compress', 'assets', 'bodyParser', 'router'],
    assets: (req: Request, res: Response, next: (err?: unknown) => void): void => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      if (!req.url.startsWith(ASSETS_PREFIX)) {
        next();
        return;
      }
      // Strip the prefix so serve-static resolves inside public/assets only.
      const originalUrl = req.url;
      req.url = req.url.slice(ASSETS_PREFIX.length - 1);
      serveAssets(req, res, (err?: unknown) => {
        req.url = originalUrl;
        next(err);
      });
    },
  },
};
