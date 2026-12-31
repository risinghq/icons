import { expect, test } from "bun:test";
import { gunzipSync } from "node:zlib";
import { isOverLimit, loadLimits, type OutlineLimits } from "./outline-limits";
import { proofReference } from "./proof-image";
import { loadProof } from "./proof-store";
import { auditLibrary } from "./shape-audit";

function committedFile(path: string) {
  const shown = Bun.spawnSync(["git", "show", "HEAD:./" + path], {
    cwd: import.meta.dir + "/..",
  });
  return shown.exitCode === 0 ? shown.stdout : undefined;
}

async function referenceChanged(id: string) {
  const packed = committedFile(`proofs/${id.slice(0, id.lastIndexOf("-"))}.json.gz`);
  if (!packed) return true;
  const before = await proofReference(JSON.parse(gunzipSync(packed).toString())[id]);
  const now = await proofReference(await loadProof(id));
  return !before.reference.equals(now.reference);
}

test("every drawing stays within its outline limit", async () => {
  const limits = await loadLimits();
  const rows = await auditLibrary();
  expect(Object.keys(limits).sort()).toEqual(rows.map((row) => row.id).sort());

  const over = rows.filter((row) => isOverLimit(row, limits[row.id]));
  expect(over).toEqual([]);
}, 60000);

test("an outline limit rises only when its reference changes", async () => {
  const committed = committedFile("library/outline-limits.json");
  if (!committed) return;

  const before: OutlineLimits = JSON.parse(committed.toString());
  const now = await loadLimits();
  const raised = Object.keys(before).filter((id) =>
    isOverLimit(now[id] ?? { gap: null, far: null }, before[id]),
  );
  const unexplained: string[] = [];
  for (const id of raised) if (!(await referenceChanged(id))) unexplained.push(id);
  expect(unexplained).toEqual([]);
});
