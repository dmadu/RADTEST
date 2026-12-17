import { strict as assert } from 'node:assert';
import * as sinon from 'sinon';
import type { AuthenticationResult } from '@azure/msal-node';
import { getMsalClient, resetMsalClient } from '../../lib/msal-client';
import acquireOboToken = require('../../api/helpers/acquire-obo-token');

const TENANT_ID = '00000000-0000-0000-0000-00000000000a';
const API_CLIENT_ID = '00000000-0000-0000-0000-00000000000b';
const CLIENT_SECRET = 'fixture-client-secret-placeholder';
const RAW_TOKEN = 'fixture-raw-user-token-placeholder';
const DOWNSTREAM_TOKEN = 'fixture-downstream-access-token';
const OID = '11111111-2222-3333-4444-555555555555';
const DEFAULT_SCOPES = ['https://graph.microsoft.com/User.Read'];

type GlobalRecord = Record<string, unknown>;

interface FakeLog {
  error: sinon.SinonStub;
  warn: sinon.SinonStub;
  info: sinon.SinonStub;
  debug: sinon.SinonStub;
  verbose: sinon.SinonStub;
  silly: sinon.SinonStub;
}

function createFakeLog(): FakeLog {
  return {
    error: sinon.stub(),
    warn: sinon.stub(),
    info: sinon.stub(),
    debug: sinon.stub(),
    verbose: sinon.stub(),
    silly: sinon.stub(),
  };
}

function allLogArgs(log: FakeLog): unknown[] {
  return [log.error, log.warn, log.info, log.debug, log.verbose, log.silly].flatMap((stub) =>
    stub.getCalls().flatMap((call) => call.args as unknown[]),
  );
}

function serialise(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

async function runHelper(inputs: { rawToken: string; scopes?: string[]; oid?: string }) {
  const exits = {
    success: sinon.stub().returnsArg(0),
    upstreamError: sinon.stub().returnsArg(0),
  };
  await acquireOboToken.fn(inputs, exits);
  return exits;
}

describe('helpers/acquire-obo-token', () => {
  let previousSails: unknown;
  let log: FakeLog;
  let oboStub: sinon.SinonStub;
  let clientCredentialStub: sinon.SinonStub;

  beforeEach(() => {
    previousSails = (globalThis as unknown as GlobalRecord).sails;
    log = createFakeLog();
    (globalThis as unknown as GlobalRecord).sails = {
      config: {
        custom: {
          entra: { tenantId: TENANT_ID, apiClientId: API_CLIENT_ID, clientSecret: CLIENT_SECRET },
          graph: { baseUrl: 'https://graph.microsoft.com/v1.0', oboScopes: DEFAULT_SCOPES },
        },
      },
      log,
    };

    resetMsalClient();
    const client = getMsalClient();
    oboStub = sinon.stub(client, 'acquireTokenOnBehalfOf');
    clientCredentialStub = sinon.stub(client, 'acquireTokenByClientCredential');
  });

  afterEach(() => {
    sinon.assert.notCalled(clientCredentialStub);
    sinon.restore();
    resetMsalClient();
    (globalThis as unknown as GlobalRecord).sails = previousSails;
  });

  describe('success', () => {
    it('returns only the access token string', async () => {
      oboStub.resolves({ accessToken: DOWNSTREAM_TOKEN } as AuthenticationResult);

      const exits = await runHelper({ rawToken: RAW_TOKEN, scopes: ['api://downstream/.default'], oid: OID });

      sinon.assert.calledOnceWithExactly(exits.success, DOWNSTREAM_TOKEN);
      sinon.assert.notCalled(exits.upstreamError);
      sinon.assert.notCalled(clientCredentialStub);
    });

    it('calls acquireTokenOnBehalfOf once with the raw token and supplied scopes', async () => {
      oboStub.resolves({ accessToken: DOWNSTREAM_TOKEN } as AuthenticationResult);
      const scopes = ['api://downstream/.default'];

      await runHelper({ rawToken: RAW_TOKEN, scopes, oid: OID });

      sinon.assert.calledOnce(oboStub);
      sinon.assert.calledWithExactly(oboStub, { oboAssertion: RAW_TOKEN, scopes });
    });

    it('falls back to sails.config.custom.graph.oboScopes when no scopes are given', async () => {
      oboStub.resolves({ accessToken: DOWNSTREAM_TOKEN } as AuthenticationResult);

      await runHelper({ rawToken: RAW_TOKEN, oid: OID });

      sinon.assert.calledOnceWithExactly(oboStub, { oboAssertion: RAW_TOKEN, scopes: DEFAULT_SCOPES });
    });

    it('falls back to the default scopes when the supplied scopes are blank', async () => {
      oboStub.resolves({ accessToken: DOWNSTREAM_TOKEN } as AuthenticationResult);

      await runHelper({ rawToken: RAW_TOKEN, scopes: ['  ', ''], oid: OID });

      sinon.assert.calledOnceWithExactly(oboStub, { oboAssertion: RAW_TOKEN, scopes: DEFAULT_SCOPES });
    });
  });

  describe('failure', () => {
    const failures: Array<{ name: string; arrange: () => void }> = [
      { name: 'MSAL rejects', arrange: () => oboStub.rejects(new Error(`invalid_grant ${RAW_TOKEN}`)) },
      { name: 'MSAL returns null', arrange: () => oboStub.resolves(null) },
      { name: 'the result has no access token', arrange: () => oboStub.resolves({} as AuthenticationResult) },
      {
        name: 'the access token is empty',
        arrange: () => oboStub.resolves({ accessToken: '' } as AuthenticationResult),
      },
    ];

    for (const failure of failures) {
      it(`takes the upstreamError exit when ${failure.name}`, async () => {
        failure.arrange();

        const exits = await runHelper({ rawToken: RAW_TOKEN, oid: OID });

        sinon.assert.calledOnceWithExactly(exits.upstreamError, {
          code: 'upstream_error',
          message: 'The upstream service request failed.',
        });
        sinon.assert.notCalled(exits.success);
      });

      it(`logs the oid but never a token when ${failure.name}`, async () => {
        failure.arrange();

        await runHelper({ rawToken: RAW_TOKEN, oid: OID });

        sinon.assert.calledOnce(log.warn);
        const logged = allLogArgs(log).map(serialise).join(' ');
        assert.ok(logged.includes(OID));
        assert.ok(!logged.includes(RAW_TOKEN));
        assert.ok(!logged.includes(DOWNSTREAM_TOKEN));
        assert.ok(!logged.includes(CLIENT_SECRET));
      });
    }
  });
});
