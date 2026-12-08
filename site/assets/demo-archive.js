// Published records are shared, immutable files. Visitor records live separately in IndexedDB.
import { ocrDataset, ocrRuns } from './demo-ocr.js';
import { normalizeSamples } from './team-dataset-format.js';
import { capabilityById } from './capability-dictionary.mjs';

const inflight = new Map();

export function isArchiveId(collection, id) {
  return (collection === 'runs' && id.startsWith('archive-')) ||
    (collection === 'datasets' && id.startsWith('public-'));
}

async function loadJSON(file) {
  const response = await fetch(new URL(file, import.meta.url), { credentials: 'omit' });
  if (!response.ok) throw Error('公开评测资料暂时无法读取，请刷新重试。');
  return response.json();
}

async function loadRecords(collection) {
  if (collection === 'datasets') {
    const [sets, screenshots] = await Promise.all([loadJSON('./recorded-datasets.json'), ocrDataset()]);
    return [screenshots, ...sets.map(({ rows, ...dataset }) => {
      const samples = normalizeSamples({ rows, media: rows.map(() => []) }, capabilityById);
      return {
        ...dataset, archived: true, samples,
        sampleCount: samples.length, readableCount: samples.filter(s => s.readable).length,
        goldCount: samples.filter(s => s.goldStatus === 'confirmed').length,
        readyCount: samples.filter(s => s.ready).length,
      };
    })];
  }
  const [archive, sets, workflows] = await Promise.all([
    loadJSON('./demo-archive-runs.json'), archiveRecords('datasets'), ocrRuns(),
  ]);
  return [...workflows, ...archive.runs.map(run => {
    const dataset = sets.find(d => d.id === run.datasetId);
    const bySample = new Map(dataset.samples.map(s => [s.id, s]));
    const items = run.items.map(result => {
      const sample = bySample.get(result.sampleId);
      return {
        ...result, input: sample.input, rule: sample.rule, expected: sample.expected,
        category: sample.category, datasetId: dataset.id, attachments: [],
        status: result.score === 100 ? 'passed' : 'failed',
      };
    });
    const total = items.length, passed = items.filter(i => i.status === 'passed').length;
    return {
      ...run, archived: true, items, source: 'archive', evidenceStatus: 'archive', status: 'completed',
      datasets: [{ id: dataset.id, name: dataset.name, version: dataset.version, count: total }],
      total, scored: total, processed: total, errors: 0, passed, failed: total - passed,
      score: total ? passed * 100 / total : null,
    };
  })];
}

export function archiveRecords(collection) {
  if (collection !== 'datasets' && collection !== 'runs') return Promise.resolve([]);
  if (!inflight.has(collection)) {
    inflight.set(collection, loadRecords(collection).catch(error => {
      inflight.delete(collection);
      throw error;
    }));
  }
  return inflight.get(collection);
}
