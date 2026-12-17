import { strict as assert } from 'node:assert';
import * as sinon from 'sinon';
import { ConfidentialClientApplication, type Configuration } from '@azure/msal-node';
import { buildMsalConfiguration, getMsalClient, resetMsalClient } from '../../lib/msal-client';

const TENANT_ID = '00000000-0000-0000-0000-00000000000a';
const API_CLIENT_ID = '00000000-0000-0000-0000-00000000000b';
const CLIENT_SECRET = 'fixture-client-secret-placeholder';

type GlobalRecord = Record<string, unknown>;

function installFakeSails(): void {
  (globalThis as unknown as GlobalRecord).sails = {
    config: {
      custom: {
        entra: { tenantId: TENANT_ID, apiClientId: API_CLIENT_ID, clientSecret: CLIENT_SECRET },
        graph: { baseUrl: 'https://graph.microsoft.com/v1.0', oboScopes: ['https://graph.microsoft.com/User.Read'] },
      },
    },
    log: {
      error: sinon.stub(),
      warn: sinon.stub(),
      info: sinon.stub(),
      debug: sinon.stub(),
      verbose: sinon.stub(),
      silly: sinon.stub(),
    },
  };
}

describe('lib/msal-client', () => {
  let previousSails: unknown;

  beforeEach(() => {
    previousSails = (globalThis as unknown as GlobalRecord).sails;
    installFakeSails();
    resetMsalClient();
  });

  afterEach(() => {
    sinon.restore();
    resetMsalClient();
    (globalThis as unknown as GlobalRecord).sails = previousSails;
  });

  it('returns a ConfidentialClientApplication', () => {
    assert.ok(getMsalClient() instanceof ConfidentialClientApplication);
  });

  it('returns the same instance on repeated calls', () => {
    const first = getMsalClient();
    const second = getMsalClient();
    assert.equal(first, second);
  });

  it('builds the client once from the custom config values', () => {
    const factory = sinon.spy(
      (configuration: Configuration) => new ConfidentialClientApplication(configuration),
    );
    resetMsalClient(factory);

    getMsalClient();
    getMsalClient();

    sinon.assert.calledOnce(factory);
    const configuration = factory.firstCall.args[0];
    assert.equal(configuration.auth.clientId, API_CLIENT_ID);
    assert.equal(configuration.auth.authority, `https://login.microsoftonline.com/${TENANT_ID}`);
    assert.equal(configuration.auth.clientSecret, CLIENT_SECRET);
  });

  it('resetMsalClient() forces a new instance', () => {
    const first = getMsalClient();
    resetMsalClient();
    const second = getMsalClient();
    assert.notEqual(first, second);
  });

  it('rejects incomplete configuration without echoing values', () => {
    assert.throws(
      () => buildMsalConfiguration({ tenantId: TENANT_ID, apiClientId: API_CLIENT_ID, clientSecret: '' }),
      (error: unknown) =>
        error instanceof Error &&
        error.message === 'MSAL client configuration is incomplete' &&
        !error.message.includes(TENANT_ID),
    );
  });
});
