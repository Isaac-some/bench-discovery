import { harnessDatasetRows, harnessRunRows } from './harness-evidence.js';

let pending;
export function readFormalEvaluation() {
  if (!pending) pending = fetch(new URL('./harness-evaluation.json', import.meta.url))
    .then(response => {
      if (!response.ok) throw Error('公开实测记录读取失败');
      return response.json();
    }).catch(error => { pending = undefined; throw error; });
  return pending;
}

export function isArchiveId(collection, id) {
  return (collection === 'datasets' && id.startsWith('public-harness-')) ||
    (collection === 'runs' && id.startsWith('archive-business-'));
}

export async function archiveRecords(collection) {
  if (collection === 'datasets') return harnessDatasetRows(await readFormalEvaluation());
  if (collection === 'runs') return harnessRunRows(await readFormalEvaluation());
  return [];
}
