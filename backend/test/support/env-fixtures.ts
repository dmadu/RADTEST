/**
 * Test fixture values for every required environment variable.
 * Loaded before Sails reads config (via .mocharc.json and lift-app.ts).
 * Values are fake placeholders used only in tests.
 */

export const TEST_ENV = {
  ENTRA_TENANT_ID: '00000000-0000-0000-0000-00000000tid0',
  ENTRA_API_CLIENT_ID: '00000000-0000-0000-0000-00000000api0',
  ENTRA_API_AUDIENCE: 'api://test-rad-api, 00000000-0000-0000-0000-00000000api0',
  ENTRA_CLIENT_SECRET: 'test-fixture-client-secret-value-xyz',
  ENTRA_SPA_CLIENT_ID: '00000000-0000-0000-0000-00000000spa0',
  ENTRA_API_SCOPE: 'api://test-rad-api/access_as_user',
  DIRECTLINE_SECRET: 'test-fixture-directline-secret-value-abc',
} as const;

export function applyTestEnv(): void {
  for (const [name, value] of Object.entries(TEST_ENV)) {
    process.env[name] = value;
  }
}

applyTestEnv();
