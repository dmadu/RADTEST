/**
 * Integration test harness: lifts the Sails app once for the whole Mocha run
 * and exposes it to the suites.
 *
 * The root hooks (test/support/root-hooks.ts) hold one reference for the whole
 * run. Suites may also call liftApp()/lowerApp() in before/after; those calls
 * are reference-counted, so a suite's lowerApp() never lowers the app while
 * other suites still need it.
 */
import "./env-fixtures";
import fs from "fs";
import path from "path";
import net, { type AddressInfo } from "net";
import type { RequestListener } from "http";
import { Sails } from "sails";

const APP_PATH = path.resolve(__dirname, "..", "..");

/** Same hook settings as production (`node dist/app.js` reads .sailsrc via rc). */
const SAILSRC = JSON.parse(
  fs.readFileSync(path.join(APP_PATH, ".sailsrc"), "utf8"),
) as Record<string, unknown>;

export type LiftOverrides = Record<string, unknown>;

let app: SailsApp | null = null;
let lifting: Promise<SailsApp> | null = null;
let references = 0;

function lower(instance: SailsApp): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    instance.lower((err) => (err ? reject(err) : resolve()));
  });
}

/**
 * Sails treats `port: 0` as unset and falls back to 1337, which collides with a
 * running dev server or container. Ask the OS for a free port instead.
 */
function freePort(): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

function lift(overrides: LiftOverrides = {}): Promise<SailsApp> {
  if (!lifting) {
    lifting = freePort().then(
      (port) =>
        new Promise<SailsApp>((resolve, reject) => {
          const instance = new Sails();
          instance.lift(
            {
              ...SAILSRC,
              appPath: APP_PATH,
              port,
              log: { level: "error" },
              ...overrides,
            },
            (err) => {
              if (err) {
                lifting = null;
                reject(err);
                return;
              }
              app = instance;
              resolve(instance);
            },
          );
        }),
    );
    lifting.catch(() => {
      lifting = null;
    });
  }
  return lifting;
}

/**
 * Returns the shared lifted app. With overrides (extra routes, test-only
 * actions, ...) the app is lowered and lifted again with them; the overrides
 * then stay in place for the rest of the run.
 */
export async function liftApp(overrides?: LiftOverrides): Promise<SailsApp> {
  references += 1;
  try {
    if (overrides && lifting) {
      const current = await lifting;
      app = null;
      lifting = null;
      await lower(current);
    }
    return await lift(overrides);
  } catch (err) {
    references -= 1;
    throw err;
  }
}

export function lowerApp(): Promise<void> {
  references = Math.max(0, references - 1);
  const instance = app;
  if (references > 0 || !instance) {
    return Promise.resolve();
  }
  app = null;
  lifting = null;
  return lower(instance);
}

export function getApp(): SailsApp {
  if (!app) {
    throw new Error("Sails app is not lifted; call liftApp() first");
  }
  return app;
}

/** Alias of getApp(), used by the stateless suite. */
export const getSails = getApp;

export function getHttpApp(): RequestListener {
  const http = getApp().hooks.http;
  if (!http) {
    throw new Error("Sails http hook is not available");
  }
  return http.app;
}

/** Base URL of the lifted app on its ephemeral port, e.g. http://127.0.0.1:54321. */
export function getBaseUrl(): string {
  const server = getApp().hooks.http?.server;
  const address = server?.address() as AddressInfo | string | null | undefined;
  if (!address || typeof address === "string") {
    throw new Error("Sails http server is not listening on a TCP port");
  }
  return `http://127.0.0.1:${address.port}`;
}

/**
 * Returns a package as the lifted app sees it. When Sails loads the app it
 * clears each app module and all of its dependencies from the require cache
 * and requires them again, so a package imported by a test file before the
 * lift can be a different copy from the one the app uses. Stub through this.
 */
export function appDependency<T>(id: string): T {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return require(id) as T;
}
