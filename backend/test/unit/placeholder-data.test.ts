import { strict as assert } from 'node:assert';
import placeholderDataHelper = require('../../api/helpers/placeholder-data');

const ISO_8601 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/;

function isValidIsoDate(value: string): boolean {
  return ISO_8601.test(value) && !Number.isNaN(Date.parse(value));
}

describe('helpers/placeholder-data', () => {
  it('declares the actions2 helper shape', () => {
    assert.equal(typeof placeholderDataHelper.friendlyName, 'string');
    assert.equal(typeof placeholderDataHelper.description, 'string');
    assert.deepEqual(placeholderDataHelper.inputs, {});
    assert.ok(placeholderDataHelper.exits.success);
    assert.equal(typeof placeholderDataHelper.fn, 'function');
  });

  it('returns non-empty projects and tasks arrays', async () => {
    const data = await placeholderDataHelper.fn();
    assert.ok(Array.isArray(data.projects));
    assert.ok(Array.isArray(data.tasks));
    assert.ok(data.projects.length > 1);
    assert.ok(data.tasks.length > 0);
  });

  it('has unique project ids and unique task ids (strings)', async () => {
    const { projects, tasks } = await placeholderDataHelper.fn();
    const projectIds = projects.map((p) => p.id);
    const taskIds = tasks.map((t) => t.id);
    assert.equal(new Set(projectIds).size, projectIds.length);
    assert.equal(new Set(taskIds).size, taskIds.length);
    for (const id of [...projectIds, ...taskIds]) {
      assert.equal(typeof id, 'string');
    }
  });

  it('references an existing project from every task', async () => {
    const { projects, tasks } = await placeholderDataHelper.fn();
    const projectIds = new Set(projects.map((p) => p.id));
    for (const task of tasks) {
      assert.ok(projectIds.has(task.projectId), `task ${task.id} has unknown projectId`);
    }
  });

  it('uses only valid statuses', async () => {
    const { projects, tasks } = await placeholderDataHelper.fn();
    for (const project of projects) {
      assert.ok(['active', 'archived'].includes(project.status));
    }
    for (const task of tasks) {
      assert.ok(['todo', 'in_progress', 'done'].includes(task.status));
    }
  });

  it('uses valid ISO dates for updatedAt and non-null dueDate', async () => {
    const { projects, tasks } = await placeholderDataHelper.fn();
    for (const project of projects) {
      assert.ok(isValidIsoDate(project.updatedAt), `invalid updatedAt on ${project.id}`);
    }
    for (const task of tasks) {
      if (task.dueDate !== null) {
        assert.ok(isValidIsoDate(task.dueDate), `invalid dueDate on ${task.id}`);
      }
    }
  });

  it('includes variety: null dueDate, both project statuses, all task statuses', async () => {
    const { projects, tasks } = await placeholderDataHelper.fn();
    assert.ok(tasks.some((t) => t.dueDate === null));
    const projectStatuses = new Set(projects.map((p) => p.status));
    assert.ok(projectStatuses.has('active'));
    assert.ok(projectStatuses.has('archived'));
    const taskStatuses = new Set(tasks.map((t) => t.status));
    assert.ok(taskStatuses.has('todo'));
    assert.ok(taskStatuses.has('in_progress'));
    assert.ok(taskStatuses.has('done'));
  });

  it('returns equal, independent data on each call', async () => {
    const first = await placeholderDataHelper.fn();
    const second = await placeholderDataHelper.fn();
    assert.deepEqual(first, second);
    assert.notEqual(first.projects, second.projects);
    assert.notEqual(first.tasks, second.tasks);

    const originalName = second.projects[0].name;
    const originalTitle = second.tasks[0].title;
    first.projects[0].name = 'mutated';
    first.tasks[0].title = 'mutated';
    first.projects.pop();
    first.tasks.length = 0;

    assert.equal(second.projects[0].name, originalName);
    assert.equal(second.tasks[0].title, originalTitle);

    const third = await placeholderDataHelper.fn();
    assert.deepEqual(third, second);
  });
});
