/**
 * Integration tests for the tasks REST endpoints.
 *
 * GET /api/tasks           -> tasks/list
 * GET /api/tasks/:id       -> tasks/get
 *
 * Modelled on projects.test.ts. Uses the shared lift-app harness and the
 * locally signed test tokens (lib/jwks.ts is stubbed to a local JWKS by the
 * harness / test-tokens support).
 */
import { strict as assert } from 'assert';
import request from 'supertest';
import type { Task } from '../../types/domain';
import { liftApp, lowerApp } from '../support/lift-app';
import { createTestToken } from '../support/test-tokens';

interface ErrorBody {
  error: { code: string; message: string; stack?: unknown };
}

interface ListBody {
  items: Task[];
}

interface PlaceholderTasksSource {
  tasks: Task[];
}

function tamper(token: string): string {
  const parts = token.split('.');
  const signature = parts[2] ?? '';
  const last = signature.slice(-1);
  const replacement = last === 'A' ? 'B' : 'A';
  parts[2] = signature.slice(0, -1) + replacement;
  return parts.join('.');
}

function assertNoStack(body: ErrorBody): void {
  assert.equal(body.error.stack, undefined);
  assert.ok(!JSON.stringify(body).includes(' at '), 'error body must not contain a stack trace');
}

describe('Tasks API (integration)', function () {
  this.timeout(30000);

  let token: string;
  let allTasks: Task[];

  before(async function () {
    await liftApp();
    token = await createTestToken();
    const data = (await sails.helpers.placeholderData()) as PlaceholderTasksSource;
    allTasks = data.tasks;
    assert.ok(Array.isArray(allTasks) && allTasks.length > 0, 'placeholder tasks must exist');
  });

  after(async function () {
    await lowerApp();
  });

  describe('GET /api/tasks', function () {
    it('returns 200 with every placeholder task for a valid token', async function () {
      const res = await request(sails.hooks.http.app)
        .get('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .expect('Content-Type', /json/)
        .expect(200);

      const body = res.body as ListBody;
      assert.ok(Array.isArray(body.items));
      assert.deepEqual(body.items, allTasks);
    });

    it('filters by a known projectId', async function () {
      const projectId = allTasks[0].projectId;
      const expected = allTasks.filter((task) => task.projectId === projectId);

      const res = await request(sails.hooks.http.app)
        .get('/api/tasks')
        .query({ projectId })
        .set('Authorization', `Bearer ${token}`)
        .expect('Content-Type', /json/)
        .expect(200);

      const body = res.body as ListBody;
      assert.ok(body.items.length > 0);
      assert.equal(body.items.length, expected.length);
      for (const item of body.items) {
        assert.equal(item.projectId, projectId);
      }
    });

    it('returns an empty list for a projectId that matches no tasks', async function () {
      const res = await request(sails.hooks.http.app)
        .get('/api/tasks')
        .query({ projectId: 'no-such-project-id' })
        .set('Authorization', `Bearer ${token}`)
        .expect('Content-Type', /json/)
        .expect(200);

      assert.deepEqual(res.body, { items: [] });
    });

    it('returns 401 when the token is missing', async function () {
      const res = await request(sails.hooks.http.app)
        .get('/api/tasks')
        .expect('Content-Type', /json/)
        .expect(401);

      const body = res.body as ErrorBody;
      assert.equal(body.error.code, 'unauthorized');
      assertNoStack(body);
    });

    it('returns 401 when the token is tampered', async function () {
      const res = await request(sails.hooks.http.app)
        .get('/api/tasks')
        .set('Authorization', `Bearer ${tamper(token)}`)
        .expect('Content-Type', /json/)
        .expect(401);

      const body = res.body as ErrorBody;
      assert.equal(body.error.code, 'unauthorized');
      assertNoStack(body);
    });

    it('does not send a Set-Cookie header', async function () {
      const res = await request(sails.hooks.http.app)
        .get('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      assert.equal(res.headers['set-cookie'], undefined);
    });
  });

  describe('GET /api/tasks/:id', function () {
    it('returns 200 with the matching task for a known id', async function () {
      const known = allTasks[0];

      const res = await request(sails.hooks.http.app)
        .get(`/api/tasks/${encodeURIComponent(known.id)}`)
        .set('Authorization', `Bearer ${token}`)
        .expect('Content-Type', /json/)
        .expect(200);

      assert.deepEqual(res.body, known);
    });

    it('returns 404 not_found for an unknown id', async function () {
      const res = await request(sails.hooks.http.app)
        .get('/api/tasks/no-such-task-id')
        .set('Authorization', `Bearer ${token}`)
        .expect('Content-Type', /json/)
        .expect(404);

      const body = res.body as ErrorBody;
      assert.equal(body.error.code, 'not_found');
      assert.equal(typeof body.error.message, 'string');
      assertNoStack(body);
    });

    it('returns 401 when the token is missing', async function () {
      const res = await request(sails.hooks.http.app)
        .get(`/api/tasks/${encodeURIComponent(allTasks[0].id)}`)
        .expect('Content-Type', /json/)
        .expect(401);

      const body = res.body as ErrorBody;
      assert.equal(body.error.code, 'unauthorized');
      assertNoStack(body);
    });

    it('returns 401 when the token is tampered', async function () {
      const res = await request(sails.hooks.http.app)
        .get(`/api/tasks/${encodeURIComponent(allTasks[0].id)}`)
        .set('Authorization', `Bearer ${tamper(token)}`)
        .expect('Content-Type', /json/)
        .expect(401);

      const body = res.body as ErrorBody;
      assert.equal(body.error.code, 'unauthorized');
      assertNoStack(body);
    });
  });
});
