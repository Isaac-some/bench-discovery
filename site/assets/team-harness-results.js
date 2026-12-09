// The local workbench and the static site serve the same public projection next to this module.
export async function readHarnessResults() {
  const response = await fetch(new URL('./harness-evaluation.json', import.meta.url), { cache: 'no-cache' });
  if (!response.ok) throw new Error('原片实测记录读取失败');
  const data = await response.json();
  if (data.schemaVersion !== 1 || !Array.isArray(data.runs) || !Array.isArray(data.datasets) || !Array.isArray(data.dimensions)) {
    throw new Error('原片实测记录格式无效');
  }
  return data;
}

export function conditionsFor(dataset, runs) {
  const groups = new Map();
  for (const run of runs) {
    if (run.datasetId !== dataset.id) continue;
    const key = JSON.stringify([run.model, run.arm, run.deadlineSeconds]);
    if (!groups.has(key)) {
      groups.set(key, { model: run.model, arm: run.arm, deadlineSeconds: run.deadlineSeconds, runs: [] });
    }
    groups.get(key).runs.push(run);
  }
  return [...groups.values()].sort((a, b) =>
    a.model.localeCompare(b.model) || a.arm.localeCompare(b.arm) || a.deadlineSeconds - b.deadlineSeconds);
}
