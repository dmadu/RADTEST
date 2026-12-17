import { strict as assert } from 'assert';
import sinon from 'sinon';
import request from 'supertest';
import { liftApp, lowerApp } from '../support/lift-app';
import { signTestToken } from '../support/test-tokens';

interface DirectLineConfig {
  secret: string;
  endpoint: string;
}

function oidFromToken(token: string): string {
  const part = token.split('.')[1] ?? '';
  const claims = JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as { oid: string };
  return claims.oid;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('POST /api/copilot/token', function () {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let server: Parameters<typeof request>[0];
  let config: DirectLineConfig;
  let fetchStub: sinon.SinonStub;

  before(async function () {
    this.timeout(30000);
    const app = await liftApp();
    server = app.hooks.http.app;
    config = app.config.custom.directLine as DirectLineConfig;
  });

  after(async function () {
    await lowerApp();
  });

  beforeEach(function () {
    fetchStub = sinon.stub(globalThis, 'fetch');
  });

  afterEach(function () {
    sinon.restore();
  });

  it('returns 200 with a token bound to dl_<oid>', async function () {
    const token = await signTestToken();
    const oid = oidFromToken(token);
    fetchStub.resolves(
      jsonResponse({ token: 'dl-token', conversationId: 'conv-1', expires_in: 1800, extra: 'x' }),
    );

    const res = await request(server)
      .post('/api/copilot/token')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 200);
    assert.equal(fetchStub.callCount, 1);
    const [url, init] = fetchStub.firstCall.args as [string, RequestInit];
    const endpoint = config.endpoint.replace(/\/+$/, '');
    assert.equal(String(url), `${endpoint}/tokens/generate`);
    assert.equal(init.method, 'POST');
    const headers = new Headers(init.headers);
    assert.equal(headers.get('Authorization'), `Bearer ${config.secret}`);
    assert.equal(headers.get('Content-Type'), 'application/json');
    assert.deepEqual(JSON.parse(String(init.body)), { user: { id: `dl_${oid}` } });

    assert.deepEqual(Object.keys(res.body as object).sort(), ['conversationId', 'expiresIn', 'token']);
    assert.deepEqual(res.body, { token: 'dl-token', conversationId: 'conv-1', expiresIn: 1800 });
    assert.ok(!JSON.stringify(res.body).includes(config.secret));
    assert.ok(!res.text.includes(config.secret));
  });

  it('omits conversationId when Direct Line does not return it', async function () {
    const token = await signTestToken();
    fetchStub.resolves(jsonResponse({ token: 'dl-token', expires_in: 3600 }));

    const res = await request(server)
      .post('/api/copilot/token')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { token: 'dl-token', expiresIn: 3600 });
    assert.ok(!('conversationId' in (res.body as object)));
  });

  it('returns 401 without an Authorization header', async function () {
    const res = await request(server).post('/api/copilot/token');
    assert.equal(res.status, 401);
    assert.equal((res.body as { error: { code: string } }).error.code, 'unauthorized');
    assert.equal(fetchStub.callCount, 0);
  });

  it('returns 401 with an invalid token', async function () {
    const res = await request(server)
      .post('/api/copilot/token')
      .set('Authorization', 'Bearer not-a-valid-jwt');
    assert.equal(res.status, 401);
    assert.equal((res.body as { error: { code: string } }).error.code, 'unauthorized');
    assert.equal(fetchStub.callCount, 0);
  });

  it('returns 401 with an expired token', async function () {
    const token = await signTestToken({ exp: Math.floor(Date.now() / 1000) - 3600 });
    const res = await request(server)
      .post('/api/copilot/token')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(res.status, 401);
    assert.equal((res.body as { error: { code: string } }).error.code, 'unauthorized');
    assert.equal(fetchStub.callCount, 0);
  });

  const upstreamBody = 'UPSTREAM_SENSITIVE_BODY';
  const failures: Array<[string, () => void]> = [
    ['a non-2xx status', () => fetchStub.resolves(jsonResponse({ error: upstreamBody }, 403))],
    ['a rejected fetch', () => fetchStub.rejects(new Error(upstreamBody))],
    ['a body without token', () => fetchStub.resolves(jsonResponse({ detail: upstreamBody }))],
    [
      'invalid JSON',
      () => fetchStub.resolves(new Response(upstreamBody, { status: 200 })),
    ],
  ];

  failures.forEach(([label, setup]) => {
    it(`returns 502 upstream_error on ${label}`, async function () {
      const token = await signTestToken();
      setup();
      const res = await request(server)
        .post('/api/copilot/token')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(res.status, 502);
      assert.equal((res.body as { error: { code: string } }).error.code, 'upstream_error');
      assert.ok(!res.text.includes(config.secret));
      assert.ok(!res.text.includes(upstreamBody));
      assert.ok(!res.text.includes(token));
    });
  });
});
