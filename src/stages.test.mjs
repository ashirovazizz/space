import assert from "node:assert/strict";
import { parseStageLog } from "./stages.mjs";

const log = `commit-date 2026-12-20T10:00:00+03:00

diff --git a/src/content/posts/x.md b/src/content/posts/x.md
--- a/src/content/posts/x.md
+++ b/src/content/posts/x.md
@@ -3 +3 @@
-stage: побег
+stage: вечнозелёное
commit-date 2026-12-15T10:00:00+03:00

-stage: побег
+stage: "побег"
commit-date 2026-12-10T10:00:00+03:00

-stage: росток
+stage: побег
commit-date 2026-12-01T10:00:00+03:00

+stage: росток
`;
const h = parseStageLog(log);
assert.deepEqual(h.map((x) => x.stage), ["росток", "побег", "вечнозелёное"]);
assert.equal(h[1].date.toISOString(), "2026-12-10T07:00:00.000Z"); // смена стадии, а не переформатирование 15-го
assert.equal(h[2].date.toISOString(), "2026-12-20T07:00:00.000Z"); // строка «@@ -3 +3 @@» не дата
assert.deepEqual(parseStageLog(""), []);
console.log("stages: ok");
