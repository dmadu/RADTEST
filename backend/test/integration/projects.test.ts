import assert from 'node:assert/strict';
import request from 'supertest';
import type { Project } from '../../types/domain';
import { liftApp, lowerApp } from '../support/lift-app';
import { signTestToken } from '../support/test-tokens';

interface PlaceholderProjects {
  projects: Project[];
}

interface ErrorBody {
  error: { code: string; message: string };
}

function assertSafeError(body: ErrorBody, raw: string, token?: string): void {
  assert.equal(typeof body.error.message, 'string');
  assert.ok(!/\bat\s+\S+\s+\(/.test(raw), 'error body must not contain stack traces');
  assert.ok(!raw.includes('stack'), 'error body must not contain stack');
  if (token) {
    assert.ok(!raw.includes(token), 'error body must not contain the token');
  }
}

function tamper(token: string): string {
  const parts = token.split('.');
  const sig = parts[2] ?? '';
  const last = sig.slice(-1);
  parts[2] = sig.slice(0, -1) + (last === 'A' ? 'B' : 'A');
  return parts.join('.');
}

describe('Projects API', function () {
  this.timeout(30000);

  let projects: Project[] = [];
  let validToken = '';

  before(async function () {
    await liftApp();
    const data: PlaceholderProjects = await sails.helpers.placeholderData();
    projects = data.projects;
    validToken = await signTestToken();
  });

  after(async function () {
    await lowerApp();
  });

  describe('GET /api/projects', function () {
    it('returns 200 with {items} equal to the placeholder projects', async function () {
      const res = await request(sails.hooks.http.app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${validToken}`);

      assert.equal(res.status, 200);
      assert.match(String(res.headers['content-type']), /application\/json/);
      assert.deepEqual(res.body, { items: projects });
      assert.equal(res.headers['set-cookie'], undefined);
    });

    it('returns 401 without an Authorization header', async function () {
      const res = await request(sails.hooks.http.app).get('/api/projects');

      assert.equal(res.status, 401);
      assert.equal((res.body as ErrorBody).error.code, 'unauthorized');
      assertSafeError(res.body as ErrorBody, res.text);
      assert.equal(res.headers['set-cookie'], undefined);
    });

    it('returns 401 with a malformed Authorization header', async function () {
      const res = await request(sails.hooks.http.app)
        .get('/api/projects')
        .set('Authorization', 'NotBearer abc');

      assert.equal(res.status, 401);
      assert.equal((res.body as ErrorBody).error.code, 'unauthorized');
    });

    it('returns 401 with a tampered token', async function () {
      const bad = tamper(validToken);
      const res = await request(sails.hooks.http.app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${bad}`);

      assert.equal(res.status, 401);
      assert.equal((res.body as ErrorBody).error.code, 'unauthorized');
      assertSafeError(res.body as ErrorBody, res.text, bad);
      assert.equal(res.headers['set-cookie'], undefined);
    });

    it('returns 401 with an expired token', async function () {
      const now = Math.floor(Date.now() / 1000);
      const expired = await signTestToken({ exp: now - 3600, nbf: now - 7200, iat: now - 7200 });
      const res = await request(sails.hooks.http.app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${expired}`);

      assert.equal(res.status, 401);
      assert.equal((res.body as ErrorBody).error.code, 'unauthorized');
      assertSafeError(res.body as ErrorBody, res.text, expired);
    });
  });

  describe('GET /api/projects/:id', function () {
    it('returns 200 with the matching project as a bare object', async function () {
      const expected = projects[0];
      assert.ok(expected, 'placeholder data must contain at least one project');

      const res = await request(sails.hooks.http.app)
        .get(`/api/projects/${encodeURIComponent(expected.id)}`)
        .set('Authorization', `Bearer ${validToken}`);

      assert.equal(res.status, 200);
      assert.match(String(res.headers['content-type']), /application\/json/);
      assert.deepEqual(res.body, expected);
      assert.equal(res.headers['set-cookie'], undefined);
    });

    it('returns 404 not_found for an unknown id', async function () {
      const res = await request(sails.hooks.http.app)
        .get('/api/projects/does-not-exist-999')
        .set('Authorization', `Bearer ${validToken}`);

      assert.equal(res.status, 404);
      assert.equal((res.body as ErrorBody).error.code, 'not_found');
      assertSafeError(res.body as ErrorBody, res.text, validToken);
      assert.equal(res.headers['set-cookie'], undefined);
    });

    it('returns 401 without an Authorization header', async function () {
      const id = projects[0]?.id ?? 'any';
      const res = await request(sails.hooks.http.app).get(`/api/projects/${encodeURIComponent(id)}`);

      assert.equal(res.status, 401);
      assert.equal((res.body as ErrorBody).error.code, 'unauthorized');
      assert.equal(res.headers['set-cookie'], undefined);
    });

    it('returns 401 with a tampered token', async function () {
      const id = projects[0]?.id ?? 'any';
      const bad = tamper(validToken);
      const res = await request(sails.hooks.http.app)
        .get(`/api/projects/${encodeURIComponent(id)}`)
        .set('Authorization', `Bearer ${bad}`);

      assert.equal(res.status, 401);
      assert.equal((res.body as ErrorBody).error.code, 'unauthorized');
      assertSafeError(res.body as ErrorBody, res.text, bad);
    });

    it('returns 401 with an expired token', async function () {
      const id = projects[0]?.id ?? 'any';
      const now = Math.floor(Date.now() / 1000);
      const expired = await signTestToken({ exp: now - 3600, nbf: now - 7200, iat: now - 7200 });
      const res = await request(sails.hooks.http.app)
        .get(`/api/projects/${encodeURIComponent(id)}`)
        .set('Authorization', `Bearer ${expired}`);

      assert.equal(res.status, 401);
      assert.equal((res.body as ErrorBody).error.code, 'unauthorized');
    });
  });
});
