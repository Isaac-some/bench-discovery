import { checkpointCitations } from './team-lift-timing-ui.js';
import { memoryEvidenceLines, memoryObservations } from './team-lift-memory.js';
import { compareLift } from './team-lift-core.js';

// Project records stay in the same workspace as their source runs.
const prefix = 'lift-';
const indexId = 'index:measurement';
export function liftWikiPage(project, coldProjects = []) {
  if (!project) return null;
  const bindings = project.bindings || [];
  const paired = bindings.filter(b => b.role === 'variant' &&
    bindings.some(a => a.role === 'baseline' && a.batch === b.batch));
  if (!paired.length) return null;
  const batches = new Set(paired.map(b => b.batch));
  const cited = bindings.filter(b => batches.has(b.batch));
  const id = prefix + project.id;
  const comparison = project.comparison || compareLift(project);
  const {counts,paired:graded,verifiedPaired} = comparison;
  const name = project.name + ' · 框架对照';
  const timelineCount = comparison.timeline?.length || 0;
  const summary = project.model + ' 在同一题集版本下完成 ' + batches.size + ' 组配对登记。对照框架为 ' +
    project.harness + (project.session === 'persistent' ? '，冻结方案为新会话加载项目记忆。执行者提供的事件编号和人工介入情况见依据。' : '，冻结方案为冷启动。') +
    (graded ? '有双侧分数的 ' + graded + ' 项中，纠正 ' + counts.corrected + ' 项，新引入错误 ' + counts.regressed +
      ' 项；其中 ' + verifiedPaired + ' 项有两侧可核验的运行依据。' : '目前没有双侧均可评分的题目。') +
    (timelineCount ? '分时交付列有 ' + timelineCount + ' 个批次时刻，逐条保留观测来源和原任务。' : '');
  const citations = [{ id:'project', source:'逐题对照结果', quote:'查看纠正、新增错误、未核验项及成本来源。',
    url:'#/tasks/lift?project=' + encodeURIComponent(project.id) },
  ...cited.map(b => ({ id:b.role + '-' + b.batch, source:'第 ' + b.batch + ' 批 · ' + (b.role === 'baseline' ? '模型基线' : '框架变体'),
    url:'#/tasks/' + encodeURIComponent(b.runId), quote:'打开该批次留存的逐题原答和评分。' }))];
  citations.push(...checkpointCitations(project,comparison));
  if (project.session==='persistent') {
    for (const binding of paired) citations.push({id:'memory-'+binding.batch,source:'第 '+binding.batch+' 批 · 原生记忆证据',
      url:'#/tasks/lift?project='+encodeURIComponent(project.id),
      quote:memoryEvidenceLines(binding,project.id).join('。')+'。平台未独立核验记忆事件。'});
    for (const row of memoryObservations(project,coldProjects)) citations.push({id:'cold-'+row.coldId+'-'+row.batch,
      source:'第 '+row.batch+' 批 · 同框架冷启动对照',url:'#/tasks/'+encodeURIComponent(row.coldRunId),
      quote:(row.reason?'冷暖差值暂缺 · '+row.reason:'双侧有分 '+row.paired+' / '+row.items.length+' 项。改善 '+row.corrected+' 项，回退 '+row.regressed+' 项')+
        '。共用裸模型任务 '+row.baselineId+'。'});
  }
  const related = [{ id:indexId, kind:'measurement', name:'团队实测' }];
  return { id, type:'measurement', kind:'measurement', name, summary, citations, related,
    status:'已登记配对', version:project.datasetVersion, path:'measurement/' + id + '.md',
    markdown:['# ' + name, summary, ...citations.map(c=>'['+c.source+']('+c.url+') '+c.quote)].join('\n\n') };
}

export async function projectWiki(url, readOriginal, listProjects, getProject) {
  const raw = url.searchParams.get('id') || 'index';
  const key = raw.replace(/^wiki:\/\/team\//,'').replace(/^measurement\/(lift-[\w-]+)\.md$/,'$1');
  if (url.pathname.endsWith('/page') && key.startsWith(prefix)) {
    const project = await getProject(key.slice(prefix.length));
    const baselineIds = new Set(project?.bindings?.filter(b=>b.role==='baseline').map(b=>b.runId));
    const cold = project?.session==='persistent' ? (await listProjects()).filter(p=>p.session==='fresh' &&
      p.bindings?.some(b=>b.role==='baseline' && baselineIds.has(b.runId))) : [];
    const page = liftWikiPage(project, await Promise.all(cold.map(p=>getProject(p.id))));
    if (!page) throw Object.assign(Error('该对照项目尚无可引用的配对记录。'),{status:404});
    return page;
  }
  const original = await readOriginal();
  const searching = url.pathname.endsWith('/wiki');
  if (!searching && original.id !== indexId) return original;
  const records = await listProjects();
  const eligible = records.filter(p=>p.bindings?.some(b=>b.role==='variant'));
  const details = await Promise.all(eligible.map(p=>getProject(p.id)));
  const pages = details.map(p=>liftWikiPage(p,details)).filter(Boolean).map(({id,kind,name,summary,path})=>({id,kind,name,summary,path}));
  if (!pages.length) return original;
  if (!searching) return {...original,related:[...pages,...original.related],links:[...pages.map(p=>p.id),...(original.links || [])]};
  const terms = (url.searchParams.get('q') || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = pages.filter(p => terms.every(t => (p.name + ' ' + p.summary).toLowerCase().includes(t)));
  return {...original,total:original.total + matches.length,hits:[...matches,...original.hits].slice(0,12)};
}
