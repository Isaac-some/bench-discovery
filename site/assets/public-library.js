import { entries } from './public-standards.js';
import { readFormalEvaluation } from './demo-archive.js';
import { harnessStatus } from './harness-evidence.js';

// A single de-identified order was checked four times. Only the last receipt and its two original samples are published.
const orderCase = {
  id: 'case-pdf-table', title: '标注工单转 Markdown',
  goal: '保留工单的表格结构，逐行核对素材编号、帧数和金额。',
  object: '工单 2514 的文字版和扫描版', delivery: 'Markdown 表格、总帧数和总金额',
  constraints: '使用 PyMuPDF4LLM 2.2，不启用 OCR 或版面模型。',
  capabilityIds: ['content-reorganization', 'document-text-extraction'], trajectoryCount: 4,
};
const orderTraces = [
  '2026-12-15T02:25:10+08:00', '2026-12-15T02:25:17+08:00',
  '2026-12-15T12:26:02+08:00', '2026-12-15T12:33:24+08:00',
].map((startedAt,i) => ({
  id: 'trace-pdf-table-' + (i+1), caseId: orderCase.id, startedAt,
  toolCheck: i === 3 ? 'pdf-table-2514' : null, task: orderCase.title,
  project: '标注工单', model: '未使用模型', harness: '工具独立执行', tools: ['PyMuPDF4LLM'],
  phase: 'PyMuPDF4LLM 2.2', outcome: '文字版 8/8 项通过，扫描版无输出',
  material: orderCase.object, conversion: orderCase.constraints, received: '未调用模型。',
  judgment: '核对表头、分隔行、行数、三行素材及两项合计。全部一致才通过，空白输出未通过。',
  delivery: '文字版 8/8 项通过，扫描版无输出。',
  contribution: '只反映这份工单在该版本和配置下的结果。',
  events: [],
}));
const orderExperience = {
  id: 'pdf-table', caseId: orderCase.id, status: 'candidate', source: 'tool-check',
  title: '文字层 PDF 转 Markdown · PyMuPDF4LLM 2.2', tools: ['PyMuPDF4LLM'],
  decision: '确认 PDF 含可复制文字后，可先用 PyMuPDF4LLM 2.2 提取 Markdown，再逐项核对原文。',
  summary: '文字版 8 项全部通过，扫描版没有输出。', conditions: '仅限带文字层的 PDF 转 Markdown，不启用 OCR 或版面模型。',
  actions: ['先试选并复制原文，确认存在文字层。','用该版本导出 Markdown，对照原件复核表头、行列和合计。'],
  counterexample: '扫描件、混合文件或文字层不明时不调整推荐。',
  verification: '4 次一致记录，仅 1 道独立题，未证明优于其他工具。',
  reason: '同一工单的重复执行只计一道题。人工启用后仅调整同版、同用途的独立工具方案。',
  runIds: orderTraces.map(row=>row.id), opposingRunIds: [], independent: 1,
  active: false, eligible: true, history: [], toolVersion: '2.2',
};

function library(archive) {
  const cases = [orderCase], trajectories = [...orderTraces], experiences = [orderExperience];
  for (const set of archive.datasets) {
    const capabilityIds = entries.filter(e=>e.cases.some(x=>x.id===set.id)).map(e=>e.id);
    const observed = archive.runs.filter(row=>row.datasetId===set.id);
    cases.push({id:set.id, title:set.name, goal:set.brief, object:set.requirement, delivery:set.category,
      capabilityIds, trajectoryCount:observed.length, datasetId:set.id});
    for (const run of observed) {
      trajectories.push({
        id:run.id, caseId:set.id, task:set.name, project:set.category,
        model:run.model, harness:run.harness, tools:[], phase:run.arm+' 组', material:set.name,
        outcome:harnessStatus[run.status], score:run.score, delivery:harnessStatus[run.status],
        evidence: run.confirmedModel ? '已核对本次实测模型。' : '本次模型身份未确认。',
        events:[], archiveId:run.id,
      });
    }
  }
  const values = key => [...new Set(trajectories.flatMap(t=>t[key]).filter(Boolean))];
  const filters = {
    capabilities: entries.map(({id,name})=>({id,name})).sort((a,b)=>a.name.localeCompare(b.name, 'zh-CN')),
    tasks:values('task'), models:values('model'), harnesses:values('harness'), tools:values('tools'), projects:values('project'),
  };
  const summary = {active:0, candidate:experiences.length, conflict:0, cases:cases.length, trajectories:trajectories.length};
  return {cases, trajectories, experiences, filters, summary};
}

export async function mountLibrary(root,{route,params,ui}) {
  if (route==='cte') {
    const [{mountCte},archive] = await Promise.all([import('./team-cte.js?v=20261215-hero'),readFormalEvaluation()]);
    return mountCte(root,ui,params,library(archive));
  }
  const {readStrategies} = await import('./team-strategy-reader.js');
  return readStrategies(root,ui,{entries},params, async id => {
    const {cases}=library(await readFormalEvaluation());
    return cases.filter(c=>c.capabilityIds.includes(id));
  });
}
