/** Minimal typing for the untyped `sails` package (used by the test harness). */
declare module 'sails' {
  export class Sails implements SailsApp {
    config: SailsApp['config'];
    helpers: SailsApp['helpers'];
    log: SailsApp['log'];
    hooks: SailsApp['hooks'];
    lift(config: Record<string, unknown>, cb: (err?: Error | null) => void): void;
    lower(cb: (err?: Error | null) => void): void;
  }
}
