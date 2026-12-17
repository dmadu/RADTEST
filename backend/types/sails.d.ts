/**
 * Type declarations for the Sails globals used by the RAD backend.
 * No `any`: every helper and config section is typed explicitly.
 */
import type { Request, Response } from 'express';
import type { RequestListener, Server } from 'http';
import type { Project, RadConfig, Task, UserIdentity } from './domain';
import type { RadConfigValidationResult } from '../lib/rad-config-validation';

type CustomConfig = typeof import('../config/custom').custom;

/** Any-of role requirements keyed by action identity, e.g. 'dashboard/get'. */
export type RoleRequirements = Record<string, string[]>;

declare module 'express-serve-static-core' {
  interface Request {
    /** Set by the isAuthenticated policy from a verified Bearer token. */
    me?: UserIdentity;
    /** Route options Sails attaches to every request. */
    options?: { action?: string; [key: string]: unknown };
  }

  interface Response {
    badRequest(data?: unknown): void;
    unauthorized(data?: unknown): void;
    forbidden(data?: unknown): void;
    notFound(data?: unknown): void;
    serverError(data?: unknown): void;
    badGateway(data?: unknown): void;
  }
}

declare global {
  interface SailsLog {
    error(...args: unknown[]): void;
    warn(...args: unknown[]): void;
    info(...args: unknown[]): void;
    verbose(...args: unknown[]): void;
    debug(...args: unknown[]): void;
    silly(...args: unknown[]): void;
  }

  type SailsRequest = Request;
  type SailsResponse = Response;

  /** The promise-like returned by a helper call, with Sails exit handling. */
  interface SailsDeferred<T> extends Promise<T> {
    tolerate<U = undefined>(exitName: string, handler?: (err: unknown) => U): SailsDeferred<T | U>;
    intercept(exitName: string, handler: (err: unknown) => unknown): SailsDeferred<T>;
  }

  interface SailsHelper<Inputs extends Record<string, unknown>, Result> {
    (...args: unknown[]): SailsDeferred<Result>;
    with(inputs: Inputs): SailsDeferred<Result>;
  }

  interface SailsHelpers {
    placeholderData: SailsHelper<Record<string, never>, { projects: Project[]; tasks: Task[] }>;
    radConfig: SailsHelper<Record<string, never>, RadConfig>;
    validateRadConfig: SailsHelper<{ config: unknown }, RadConfigValidationResult>;
    verifyAccessToken: SailsHelper<{ token: string }, UserIdentity>;
    [name: string]: SailsHelper<Record<string, unknown>, unknown>;
  }

  interface SailsConfig {
    appPath: string;
    port: number;
    custom: CustomConfig;
    rad: RadConfig;
    log: { level: string };
    datastores?: Record<string, { adapter?: unknown }>;
    models?: { adapter?: unknown };
    [key: string]: unknown;
  }

  interface SailsApp {
    config: SailsConfig;
    helpers: SailsHelpers;
    log: SailsLog;
    hooks: {
      http: { app: RequestListener; server?: Server };
      orm?: unknown;
      session?: unknown;
      [name: string]: unknown;
    };
    lift(config: Record<string, unknown>, cb: (err?: Error | null) => void): void;
    lower(cb: (err?: Error | null) => void): void;
  }

  // eslint-disable-next-line no-var
  var sails: SailsApp;
}
