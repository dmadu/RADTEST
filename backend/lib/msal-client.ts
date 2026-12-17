import { ConfidentialClientApplication, LogLevel, type Configuration } from '@azure/msal-node';
import type { CustomConfig } from '../config/custom';

/**
 * Lazily built, process-wide MSAL-node confidential client.
 *
 * The client is configured only from sails.config.custom. This module never
 * reads process.env. Values come from lib/env.ts through config/custom.ts.
 */

export type MsalClientFactory = (configuration: Configuration) => ConfidentialClientApplication;

export interface MsalClientSettings {
  tenantId: string;
  apiClientId: string;
  clientSecret: string;
}

const AUTHORITY_HOST = 'https://login.microsoftonline.com';

const defaultFactory: MsalClientFactory = (configuration) =>
  new ConfidentialClientApplication(configuration);

let cachedClient: ConfidentialClientApplication | undefined;
let clientFactory: MsalClientFactory = defaultFactory;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Builds the MSAL configuration from the Entra settings. PII logging stays off.
 * Errors never include the secret or any other configured value.
 */
export function buildMsalConfiguration(settings: MsalClientSettings): Configuration {
  if (
    !isNonEmptyString(settings.tenantId) ||
    !isNonEmptyString(settings.apiClientId) ||
    !isNonEmptyString(settings.clientSecret)
  ) {
    throw new Error('MSAL client configuration is incomplete');
  }

  return {
    auth: {
      clientId: settings.apiClientId,
      authority: `${AUTHORITY_HOST}/${settings.tenantId}`,
      clientSecret: settings.clientSecret,
    },
    system: {
      loggerOptions: {
        piiLoggingEnabled: false,
        logLevel: LogLevel.Error,
        loggerCallback: () => {
          // MSAL internal logging is intentionally discarded so that no token
          // or request detail can reach the application logs.
        },
      },
    },
  };
}

function readSettingsFromSailsConfig(): MsalClientSettings {
  const custom = sails.config.custom as unknown as CustomConfig;
  const entra = custom.entra;
  return {
    tenantId: entra.tenantId,
    apiClientId: entra.apiClientId,
    clientSecret: entra.clientSecret,
  };
}

/**
 * Returns the shared ConfidentialClientApplication, creating it on first call.
 */
export function getMsalClient(): ConfidentialClientApplication {
  if (!cachedClient) {
    cachedClient = clientFactory(buildMsalConfiguration(readSettingsFromSailsConfig()));
  }
  return cachedClient;
}

/**
 * Test-only: drops the cached client so the next getMsalClient() call builds a
 * fresh instance. An optional factory can be injected to observe or replace
 * client construction. Calling it without arguments restores the default factory.
 */
export function resetMsalClient(factory?: MsalClientFactory): void {
  cachedClient = undefined;
  clientFactory = factory ?? defaultFactory;
}
