import { readOptionFile } from "../read-file.js";
import { UsageError } from "../../errors.js";
import { createClient } from "../client-helpers.js";
import { reporter } from "../output.js";
import {
  abortOutcome,
  assertWritable,
  changedFields,
  confirmDestructive,
  dryRunSummary,
  printDryRun,
} from "../guardrails.js";
import pc from "picocolors";

export async function notebookList(opts: {
  json?: boolean;
  projectId: number;
}): Promise<void> {
  const r = reporter(opts);
  const client = createClient(opts);

  const notebooks = await client.getNotebooks(opts.projectId);
  r.result(
    notebooks,
    notebooks.length ? undefined : `No notebooks in project ${opts.projectId}`
  );
}

export async function notebookCreate(opts: {
  json?: boolean;
  dryRun?: boolean;
  projectId: number;
  name: string;
  content?: string;
  file?: string;
  description?: string;
}): Promise<void> {
  assertWritable(opts);
  const r = reporter(opts);
  const client = createClient(opts);

  let content = opts.content;
  if (opts.file) content = await readOptionFile("--file", opts.file);

  if (!content) {
    throw new UsageError("Either --content or --file is required.");
  }

  if (opts.dryRun) {
    printDryRun(dryRunSummary(true, `Would create notebook "${opts.name}" in project ${opts.projectId}`), true, r, { projectId: opts.projectId, notebook: { name: opts.name, content, description: opts.description } });
    return;
  }

  const result = await client.createNotebook(opts.projectId, {
    name: opts.name,
    content,
    description: opts.description,
  });

  r.result(result);
}

export async function notebookUpdate(opts: {
  json?: boolean;
  dryRun?: boolean;
  notebookId: number;
  name?: string;
  content?: string;
  file?: string;
  description?: string;
}): Promise<void> {
  assertWritable(opts);
  const r = reporter(opts);
  const client = createClient(opts);

  let content = opts.content;
  if (opts.file) content = await readOptionFile("--file", opts.file);

  if (!opts.name && !content && !opts.description) {
    throw new UsageError(
      "At least one of --name, --content, --file, or --description is required."
    );
  }

  const updates = { name: opts.name, content, description: opts.description };
  if (opts.dryRun) {
    printDryRun(dryRunSummary(true, `Would update notebook ${opts.notebookId}: ${changedFields(updates)}`), true, r, { notebookId: opts.notebookId, updates });
    return;
  }

  await client.updateNotebook(opts.notebookId, updates);

  r.result(
    {
      ok: true,
      dryRun: false,
      changed: true,
      notebookId: opts.notebookId,
      summary: `Updated notebook ${opts.notebookId}`,
    },
    pc.green(`Updated notebook ${opts.notebookId}`)
  );
}

export async function notebookDelete(opts: {
  json?: boolean;
  dryRun?: boolean;
  notebookId: number;
  yes?: boolean;
}): Promise<void> {
  assertWritable(opts);
  const r = reporter(opts);
  const client = createClient(opts);

  if (opts.dryRun) {
    printDryRun(dryRunSummary(true, `Would delete notebook ${opts.notebookId}`), true, r, { notebookId: opts.notebookId });
    return;
  }

  const confirm = await confirmDestructive(
    `Delete notebook ${opts.notebookId}?`,
    { yes: opts.yes, json: opts.json }
  );
  if (!confirm.confirmed) {
    const outcome = abortOutcome(confirm.reason, "Aborted — nothing was deleted.");
    r.result(outcome, pc.dim(outcome.summary));
    if (confirm.reason === "needs-yes") process.exitCode = 1;
    return;
  }

  await client.deleteNotebook(opts.notebookId);
  r.result(
    {
      ok: true,
      dryRun: false,
      changed: true,
      notebookId: opts.notebookId,
      summary: `Deleted notebook ${opts.notebookId}`,
    },
    pc.green(`Deleted notebook ${opts.notebookId}`)
  );
}
