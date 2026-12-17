import { strict as assert } from 'assert';
import unauthorized = require('../../api/responses/unauthorized');
import forbidden = require('../../api/responses/forbidden');
import notFound = require('../../api/responses/notFound');
import badRequest = require('../../api/responses/badRequest');
import badGateway = require('../../api/responses/badGateway');
import serverError = require('../../api/responses/serverError');
import { ResponseContext } from '../../lib/error-response';

interface Captured {
  status?: number;
  body?: unknown;
}

function makeContext(captured: Captured): ResponseContext {
  const req = { method: 'GET', path: '/api/test', headers: {} } as SailsRequest;
  const res = {
    status(code: number) {
      captured.status = code;
      return res;
    },
    json(body: unknown) {
      captured.body = body;
    },
  } as SailsResponse;
  return { req, res };
}

type ResponseFn = (this: ResponseContext, data?: unknown) => void;

const cases: Array<{ fn: ResponseFn; status: number; code: string }> = [
  { fn: unauthorized, status: 401, code: 'unauthorized' },
  { fn: forbidden, status: 403, code: 'forbidden' },
  { fn: notFound, status: 404, code: 'not_found' },
  { fn: badRequest, status: 400, code: 'bad_request' },
  { fn: badGateway, status: 502, code: 'upstream_error' },
  { fn: serverError, status: 500, code: 'server_error' },
];

describe('custom responses', () => {
  for (const c of cases) {
    it(`${c.code} emits ${c.status} without error details`, () => {
      const captured: Captured = {};
      const err = new Error('secret-token-value');
      c.fn.call(makeContext(captured), err);
      assert.equal(captured.status, c.status);
      const body = captured.body as { error: { code: string; message: string } };
      assert.equal(body.error.code, c.code);
      assert.equal(typeof body.error.message, 'string');
      const text = JSON.stringify(body);
      assert.ok(!text.includes('secret-token-value'));
      assert.ok(!text.includes('stack'));
      assert.deepEqual(Object.keys(body.error).sort(), ['code', 'message']);
    });

    it(`${c.code} accepts a caller message`, () => {
      const captured: Captured = {};
      c.fn.call(makeContext(captured), 'Custom message');
      const body = captured.body as { error: { message: string } };
      assert.equal(body.error.message, 'Custom message');
    });
  }
});
