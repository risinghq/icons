import { expect, test } from "bun:test";
import { isOverLimit, loadLimits, type OutlineLimits } from "./outline-limits";
import { auditLibrary } from "./shape-audit";

test("every drawing stays within its outline limit", async () => {
  const limits = await loadLimits();
  const rows = await auditLibrary();
  expect(Object.keys(limits).sort()).toEqual(rows.map((row) => row.id).sort());

  const over = rows.filter((row) => isOverLimit(row, limits[row.id]));
  expect(over).toEqual([]);
}, 60000);

test("outline limits never rise above the last commit", async () => {
  const committed = Bun.spawnSync(["git", "show", "HEAD:./library/outline-limits.json"], {
    cwd: import.meta.dir + "/..",
  });
  if (committed.exitCode !== 0) return;

  const before: OutlineLimits = JSON.parse(committed.stdout.toString());
  const now = await loadLimits();
  const raised = Object.keys(before).filter((id) =>
    isOverLimit(now[id] ?? { gap: null, far: null }, before[id]),
  );
  expect(raised).toEqual([]);
});
