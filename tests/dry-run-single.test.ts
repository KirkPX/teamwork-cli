import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { notebookCreate, notebookDelete, notebookUpdate } from "../src/cli/commands/notebook.js";
import { projectAddMember } from "../src/cli/commands/project.js";
import { taskCreate, taskDelete, taskUpdate } from "../src/cli/commands/task.js";
import { tasklistDelete } from "../src/cli/commands/tasklist.js";

let printed = "";
const request = vi.fn(async () => {
  throw new Error("a dry run sent a request");
});

beforeEach(() => {
  process.env.TEAMWORK_SITE_NAME = "test-site";
  process.env.TEAMWORK_API_KEY = "test-api-key";
  printed = "";
  request.mockClear();
  vi.stubGlobal("fetch", request);
  vi.spyOn(console, "log").mockImplementation((text) => void (printed += text));
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  delete process.env.TEAMWORK_SITE_NAME;
  delete process.env.TEAMWORK_API_KEY;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const dry = { dryRun: true, json: true };

// No --yes on the deletes: a preview must not stop to ask.
describe("a dry run of one change says what it would do, and sends nothing", () => {
  it.each<[string, () => Promise<void>, string]>([
    ["tasks create", () => taskCreate({ tasklistId: 5, name: "Call", ...dry }), 'Would create task "Call" in tasklist 5'],
    ["tasks update", () => taskUpdate({ taskId: 9, name: "Call", dueDate: "2026-01-02", ...dry }), "Would update task 9: name, dueDate"],
    ["tasks delete", () => taskDelete({ taskId: 9, ...dry }), "Would delete task 9"],
    ["tasklists delete", () => tasklistDelete({ tasklistId: 5, ...dry }), "Would delete tasklist 5 and all tasks in it"],
    ["notebooks create", () => notebookCreate({ projectId: 7, name: "Plan", content: "<p>x</p>", ...dry }), 'Would create notebook "Plan" in project 7'],
    ["notebooks update", () => notebookUpdate({ notebookId: 3, content: "<p>x</p>", ...dry }), "Would update notebook 3: content"],
    ["notebooks delete", () => notebookDelete({ notebookId: 3, ...dry }), "Would delete notebook 3"],
    ["projects add-member", () => projectAddMember({ project: "7", userIds: ["12"], ...dry }), "Would add 1 user(s) to project 7"],
  ])("%s", async (_name, run, summary) => {
    await run();
    expect(JSON.parse(printed)).toMatchObject({ ok: true, dryRun: true, changed: false, summary });
    expect(request).not.toHaveBeenCalled();
  });
});
