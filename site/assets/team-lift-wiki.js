import { compareLift } from './team-lift-core.js';

// Project records stay in the same workspace as their source runs.
const prefix = 'lift-';
const indexId = 'index:measurement';
export function liftWikiPage(project) {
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
  const summary = project.model + ' 在同一题集版本下完成 ' + batches.size + ' 组配对登记。对照框架为 ' +
    project.harness + '，会话条件为' + (project.session === 'persistent' ? '保留记忆' : '冷启动') + '。' +
    (graded ? '有双侧分数的 ' + graded + ' 项中，纠正 ' + counts.corrected + ' 项，新引入错误 ' + counts.regressed +
      ' 项；其中 ' + verifiedPaired + ' 项有两侧可核验的运行依据。' : '目前没有双侧均可评分的题目。');
  const citations = [{ id:'project', source:'逐题对照结果', quote:'查看纠正、新增错误、未核验项及成本来源。',
    url:'#/tasks/lift?project=' + encodeURIComponent(project.id) },
  ...cited.map(b => ({ id:b.role + '-' + b.batch, source:'第 ' + b.batch + ' 批 · ' + (b.role === 'baseline' ? '模型基线' : '框架变体'),
    url:'#/tasks/' + encodeURIComponent(b.runId), quote:'打开该批次留存的逐题原答和评分。' }))];
  const related = [{ id:indexId, kind:'measurement', name:'团队实测' }];
  return { id, type:'measurement', kind:'measurement', name, summary, citations, related,
    status:'已登记配对', version:project.datasetVersion, path:'measurement/' + id + '.md',
    markdown:['# ' + name, summary, ...citations.map(c=>'['+c.source+']('+c.url+')')].join('\n\n') };
}

export async function projectWiki(url, readOriginal, listProjects, getProject) {
  const raw = url.searchParams.get('id') || 'index';
  const key = raw.replace(/^wiki:\/\/team\//,'').replace(/^measurement\/(lift-[\w-]+)\.md$/,'$1');
  if (url.pathname.endsWith('/page') && key.startsWith(prefix)) {
    const page = liftWikiPage(await getProject(key.slice(prefix.length)));
    if (!page) throw Object.assign(Error('该对照项目尚无可引用的配对记录。'),{status:404});
    return page;
  }
  const original = await readOriginal();
  const searching = url.pathname.endsWith('/wiki');
  if (!searching && original.id !== indexId) return original;
  const records = await listProjects();
  const eligible = records.filter(p=>p.bindings?.some(b=>b.role==='variant'));
  const details = await Promise.all(eligible.map(p=>getProject(p.id)));
  const pages = details.map(liftWikiPage).filter(Boolean).map(({id,kind,name,summary,path})=>({id,kind,name,summary,path}));
  if (!pages.length) return original;
  if (!searching) return {...original,related:[...pages,...original.related],links:[...pages.map(p=>p.id),...(original.links || [])]};
  const terms = (url.searchParams.get('q') || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = pages.filter(p => terms.every(t => (p.name + ' ' + p.summary).toLowerCase().includes(t)));
  return {...original,total:original.total + matches.length,hits:[...matches,...original.hits].slice(0,12)};
}
