// Team and public workspaces project the same immutable, originally observed runs.
const kind = 'harness-evaluation';
const version = set => Object.values(set.inputs).join('-');

export function harnessDatasetRows(doc) {
  return doc.datasets.map(set => ({
    ...set, kind, archived: true, version: version(set), description: set.brief,
    source: {title:set.attribution, url:set.sourceUrl, license:set.license, split:set.caseId, population:1},
    samples:[{id:set.caseId, category:set.category, input:set.candidateTaskText, attachments:[], readable:true}],
    sampleCount:1, readableCount:1, goldCount:0, readyCount:0, createdAt:null,
    materialsUrl:doc.materialsUrl, materialsSha256:doc.materialsSha256,
  }));
}

export function harnessRunRows(doc) {
  const sets = new Map(doc.datasets.map(set => [set.id, set]));
  return doc.runs.map(run => {
    const set = sets.get(run.datasetId);
    if (!set) throw Error('正式运行缺少可追溯题集');
    const scored = Number.isFinite(run.score);
    const dataset = {id:set.id, name:set.name, version:version(set), count:1};
    return {
      ...run, kind, archived:true, source:'archive', evidenceStatus:'archive',
      name:[set.name,run.harness,run.arm + ' 组'].join(' · '), actor:run.harness,
      model:{id:run.model, name:run.model, runner:run.harness},
      harnessModel:run.model, outcome:run.status,
      datasets:[dataset], datasetIds:[set.id], items:[],
      total:1, processed:scored ? 1 : 0, scored:scored ? 1 : 0,
      passed:run.status === 'qualified' ? 1 : 0, failed:run.status === 'delivered' ? 1 : 0,
      status:'completed', createdAt:run.startedAt ?? null,
    };
  });
}

export const harnessStatus = {
  qualified: '合格', delivered: '已交付，未达标', partial: '部分交付', no_delivery: '未交付', absent: '未交付',
};
