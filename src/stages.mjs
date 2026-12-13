// Стадии текста: росток → побег → вечнозелёное.
export const STAGES = ["росток", "побег", "вечнозелёное"];

// Разбор `git log -p -G^stage: --format=commit-date %cI`: строки «commit-date …» и «+stage: …» → [{stage, date}] от старых к новым.
export function parseStageLog(log) {
  const out = [];
  let date;
  for (const line of log.split("\n")) {
    if (line.startsWith("commit-date ")) date = new Date(line.slice(12)); // строки диффа так начинаться не могут
    else {
      const m = line.match(/^\+stage:\s*["']?([^"'\s]+)/);
      if (m && date) out.push({ stage: m[1], date });
    }
  }
  // git отдаёт от новых к старым; правки без смены стадии схлопываем
  return out.reverse().filter((h, i, a) => i === 0 || h.stage !== a[i - 1].stage);
}
