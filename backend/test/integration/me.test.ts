import { strict as assert } from 'assert';
import sinon from 'sinon';
import request from 'supertest';
import type * as MsalNode from '@azure/msal-node';
import type { AuthenticationResult } from '@azure/msal-node';
import { appDependency, liftApp, lowerApp } from '../support/lift-app';

/** The ConfidentialClientApplication class the lifted app actually uses. */
function msalClientClass(): typeof MsalNode.ConfidentialClientApplication {
  return appDependency<typeof MsalNode>('@azure/msal-node').ConfidentialClientApplication;
}
import { signTestToken, stubJwks } from '../support/test-tokens';

const OBO_TOKEN = 'obo-graph-token-value';

function graphBaseUrl(): string {
  const custom: unknown = sails.config.custom;
  if (typeof custom === 'object' && custom !== null) {
    const rec = custom as Record<string, unknown>;
    if (typeof rec.graphBaseUrl === 'string') {
      return rec.graphBaseUrl;
    }
    const graph = rec.graph;
    if (typeof graph === 'object' && graph !== null) {
      const baseUrl = (graph as Record<string, unknown>).baseUrl;
      if (typeof baseUrl === 'string') {
        return baseUrl;
      }
    }
  }
  return 'https://graph.microsoft.com/v1.0';
}

function oboResult(): AuthenticationResult {
  return { accessToken: OBO_TOKEN } as unknown as AuthenticationResult;
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('GET /api/me', function () {
  this.timeout(20000);

  before(async function () {
    await liftApp();
  });

  after(async function () {
    await lowerApp();
  });

  afterEach(function () {
    sinon.restore();
  });

  it('returns 200 with exactly the GraphProfile shape', async function () {
    stubJwks();
    const oboStub = sinon
      .stub(msalClientClass().prototype, 'acquireTokenOnBehalfOf')
      .resolves(oboResult());
    const fetchStub = sinon.stub(globalThis, 'fetch').resolves(
      jsonResponse(
        {
          '@odata.context': 'https://graph.microsoft.com/v1.0/$metadata#users/$entity',
          id: 'graph-user-id',
          displayName: 'Test User',
          mail: 'test.user@uts.edu.au',
          userPrincipalName: 'test.user@uts.edu.au',
          jobTitle: null,
          businessPhones: ['123'],
          mobilePhone: '0400000000',
          surname: 'User',
        },
        200,
      ),
    );

    const token = await signTestToken();
    const res = await request(sails.hooks.http.app)
      .get('/api/me')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, {
      id: 'graph-user-id',
      displayName: 'Test User',
      mail: 'test.user@uts.edu.au',
      userPrincipalName: 'test.user@uts.edu.au',
      jobTitle: null,
      officeLocation: null,
    });
    assert.equal(oboStub.callCount, 1);
    assert.equal(fetchStub.callCount, 1);

    const [url, init] = fetchStub.firstCall.args;
    assert.equal(String(url), `${graphBaseUrl().replace(/\/+$/, '')}/me`);
    const headers = new Headers(init?.headers);
    assert.equal(headers.get('Authorization'), `Bearer ${OBO_TOKEN}`);
    assert.ok(!JSON.stringify(res.body).includes(OBO_TOKEN));
  });

  it('returns 401 without a valid token and makes no OBO or Graph call', async function () {
    stubJwks();
    const oboStub = sinon
      .stub(msalClientClass().prototype, 'acquireTokenOnBehalfOf')
      .resolves(oboResult());
    const fetchStub = sinon.stub(globalThis, 'fetch').resolves(jsonResponse({}, 200));

    const noHeader = await request(sails.hooks.http.app).get('/api/me');
    assert.equal(noHeader.status, 401);
    assert.equal(noHeader.body.error.code, 'unauthorized');

    const invalid = await request(sails.hooks.http.app)
      .get('/api/me')
      .set('Authorization', 'Bearer not-a-valid-token');
    assert.equal(invalid.status, 401);
    assert.equal(invalid.body.error.code, 'unauthorized');

    assert.equal(oboStub.callCount, 0);
    assert.equal(fetchStub.callCount, 0);
  });

  it('returns 502 upstream_error when OBO fails, without Graph call or app-only fallback', async function () {
    stubJwks();
    sinon
      .stub(msalClientClass().prototype, 'acquireTokenOnBehalfOf')
      .rejects(new Error('invalid_grant'));
    const clientCredStub = sinon
      .stub(msalClientClass().prototype, 'acquireTokenByClientCredential')
      .resolves(oboResult());
    const fetchStub = sinon.stub(globalThis, 'fetch').resolves(jsonResponse({}, 200));

    const token = await signTestToken();
    const res = await request(sails.hooks.http.app)
      .get('/api/me')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 502);
    assert.equal(res.body.error.code, 'upstream_error');
    assert.equal(typeof res.body.error.message, 'string');
    assert.equal(fetchStub.callCount, 0);
    assert.equal(clientCredStub.callCount, 0);
    const text = JSON.stringify(res.body);
    assert.ok(!text.includes(token));
    assert.ok(!text.includes('stack'));
  });

  it('returns 502 upstream_error when Graph returns non-2xx', async function () {
    stubJwks();
    sinon
      .stub(msalClientClass().prototype, 'acquireTokenOnBehalfOf')
      .resolves(oboResult());
    sinon
      .stub(globalThis, 'fetch')
      .resolves(jsonResponse({ error: { code: 'Authorization_RequestDenied' } }, 403));

    const token = await signTestToken();
    const res = await request(sails.hooks.http.app)
      .get('/api/me')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 502);
    assert.equal(res.body.error.code, 'upstream_error');
    const text = JSON.stringify(res.body);
    assert.ok(!text.includes(OBO_TOKEN));
    assert.ok(!text.includes(token));
    assert.ok(!text.includes('stack'));
    assert.ok(!text.includes('Bearer'));
  });
});
