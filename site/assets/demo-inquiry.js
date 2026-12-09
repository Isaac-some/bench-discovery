import { createProject, mountProjectForm, projectEvidenceChoices } from './demo-project.js';
import { esc, renderReportReader } from './team-report-reader.js';
import { readHarnessResults } from './team-harness-results.js';
import { readSportsEvidence } from './team-flash-sports.js';

const cases = {
  'case-motion': async () => {
    const data = await readHarnessResults();
    const cases = new Set(['ANIMAL01','HUMAN01']);
    const scored = data.runs.filter(r => cases.has(r.caseId) && r.confirmedModel && Number.isFinite(r.score));
    const scenes = new Map(data.datasets.map(d => [d.id, d]));
    const entries = scored.map(r => ({
      label: [scenes.get(r.datasetId).name, r.harness, r.model, r.arm + ' 组'].join(' · '),
      value: r.score.toFixed(3).replace(/\.?0+$/, '') + ' 分' +
        (r.firstQualifiedSeconds == null ? '，未达标' : '，首次达标 ' + r.firstQualifiedSeconds + ' 秒'),
      href: '#/tasks/' + encodeURIComponent(r.id),
    }));
    const codex = data.wiki.find(w => w.id === 'formal-wiki-codex');
    const measured = new Set(scored.map(r=>r.harness+' + '+r.model));
    return {id:'case-motion',title:'人物与动物的运动标注怎么选',category:'正式原片',candidateCount:measured.size,
      summary: codex?.body || '查看有评分的原片答卷、分项判定和达标时间。',
      scope:'按同片、同模型和同一工具组对照。运动题达到 80 分且交齐 5 Hz 的定位框才算合格。',
      entries, links:[...data.datasets.filter(d => cases.has(d.caseId)).map(d=>({label:d.name+' · 题面',href:'#/datasets/'+encodeURIComponent(d.id)})),
        ...(codex?[{label:codex.title,href:'#/wiki?id='+encodeURIComponent(codex.id)}]:[]),
        {label:'查看五个框架的全部运行',href:'#/discover?view=harnesses'}],
      candidates:[...measured].map(name=>({uri:'case-motion:'+name,name,version:'正式原片批次'}))};
  },
  'case-sports': async () => {
    const data = await readSportsEvidence();
    const tasks={timecodes:'裁剪清单 A','timecodes-v2':'字段澄清 B',vision:'看图复核'};
    const entries=data.runs.map(r=>({label:tasks[r.task]+' · '+r.harness,
      value:r.task==='vision' ? r.grade.correct+'/'+r.grade.total+' 判断正确'+(r.grade.falsePass.length?'，误放行 '+r.grade.falsePass.join('、'):'') :
        '起止帧 '+r.grade.absoluteRanges+'/2，区域 '+r.grade.exactSourceCrops+'/2，审核 ID '+r.grade.traceableReviewIds+'/2'+
        (r.files.length?'，成片 '+r.files.map(f=>f.matchedFrames+'/'+f.frames+' 帧').join('、')+'一致':''),
      href:'#/discover?view=harnesses&sports='+encodeURIComponent(r.id)}));
    const pool=[...new Set(data.runs.map(r=>r.harness))];
    return {id:'case-sports',title:'低成本体育裁剪可以交给哪种配置',category:'体育补充',candidateCount:pool.length,
      summary:data.wiki.body,scope:'测试台仅执行通过审核的清单。画面 E 的上边缘截断头部，应交人工复核。',
      entries,links:[{label:data.wiki.title,href:'#/wiki?id='+encodeURIComponent(data.wiki.id)},
        {label:'查看六格图、两段成片与核验包',href:data.bundleUrl}],
      candidates:pool.map(name=>({uri:'case-sports:'+name,name,version:data.model}))};
  },
};
async function publishedCase(id) {
  if(!Object.hasOwn(cases,id)) throw Error('找不到这份实测问询报告。');
  return cases[id]();
}
function listItem(report) {
  return {id:report.id,title:report.title,category:report.category,candidateCount:report.candidateCount};
}
export async function demoInquiry(url, options = {}, store) {
  const method=options.method || 'GET';
  const [, , , section, id]=url.pathname.split('/');
  if(section==='inquiries' && method==='POST' && !id) return createProject(JSON.parse(options.body),store);
  if(section==='inquiries' && method==='GET') {
    if(id==='config') return {available:false,projectOptions:await projectEvidenceChoices(store)};
    if(id?.startsWith('project-')) {
      const saved=await store.get('reports',id);
      if(!saved) throw Error('此浏览器未保存这份项目报告。');
      return saved;
    }
    if(id==='history') return {reports:(await store.list('reports')).filter(r=>r.id.startsWith('project-')).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))};
    if(id) return publishedCase(id);
    const reports=await Promise.all(Object.keys(cases).map(publishedCase));
    return {reports:reports.map(listItem)};
  }
  if(section==='selections' && !id) {
    if(method==='GET') return store.list('selections');
    if(method==='POST') {
      const {reportId,uri,version}=typeof options.body==='string'?JSON.parse(options.body):options.body || {};
      const report=await publishedCase(reportId);
      const candidate=report.candidates.find(c=>c.uri===uri && c.version===version);
      if(!candidate) throw Error('本次实测中没有该配置。');
      const selectionId=reportId+'/'+uri;
      const previous=await store.get('selections',selectionId);
      if(previous) return previous;
      const saved={id:selectionId,reportId,uri,version,name:candidate.name,createdAt:new Date().toISOString()};
      await store.put('selections',saved);return saved;
    }
  }
  throw Error('找不到该问询操作。');
}

function link(item) {
  return '<a href="'+esc(item.href)+'">'+esc(item.label)+'</a>';
}
function renderCase(root,report,ui) {
  root.innerHTML='<article class="panel pad stack"><a href="#/inquiry">返回问询台</a><header><small>'+esc(report.category)+'</small><h1>'+
    esc(report.title)+'</h1></header><p>'+esc(report.summary)+'</p><p>'+esc(report.scope)+'</p><h2>逐次依据</h2><ul>'+
    report.entries.map(r=>'<li>'+link(r)+' · '+esc(r.value)+'</li>').join('')+'</ul><p>'+report.links.map(link).join(' · ')+
    '</p><h2>在新任务中关联实测配置</h2><div class="actions">'+report.candidates.map((c,i)=>'<button class="secondary" data-pick="'+i+'">'+esc(c.name)+'</button>').join('')+'</div></article>';
  for (const button of root.querySelectorAll('[data-pick]')) button.onclick=async()=>{
    try {
      button.disabled=true;const c=report.candidates[Number(button.dataset.pick)];
      const selection=await ui.api('/api/team/selections',{method:'POST',body:JSON.stringify({reportId:report.id,uri:c.uri,version:c.version})});
      ui.go('tasks/new?selection='+encodeURIComponent(selection.id));
    } catch(e){ui.notify(e.message);} finally{button.disabled=false;}
  };
}

export async function mountDemoInquiry(root,{id,ui}) {
  if(id) {
    const report=await ui.api('/api/team/inquiries/'+encodeURIComponent(id));
    root.className='team-inquiry ti-reading';
    if(Object.hasOwn(cases,id)) return renderCase(root,report,ui);
    const box=document.createElement('section');root.replaceChildren(box);
    return renderReportReader(box,report);
  }
  const [archive,history]=await Promise.all([ui.api('/api/team/inquiries'),ui.api('/api/team/inquiries/history')]);
  root.className='di-workspace';
  root.innerHTML='<header class="di-head"><h1>问询台</h1><p>选取与当前交付条件接近的实测，保存本项目的推荐与依据。</p></header>'+
    '<section class="di-scenarios" aria-label="本轮实测问询">'+archive.reports.map(r=>'<a class="di-scenario" href="#/inquiry/'+
      encodeURIComponent(r.id)+'"><div><small>'+esc(r.category)+'</small><h2>'+esc(r.title)+'</h2><footer><span>'+r.candidateCount+
      ' 个实测配置</span><strong>查阅依据 →</strong></footer></div></a>').join('')+'</section><section data-project></section>'+
    (history.reports.length?'<section class="panel pad stack"><h2>本浏览器的项目报告</h2>'+history.reports.map(r=>'<a href="#/inquiry/'+
      encodeURIComponent(r.id)+'">'+esc(r.title)+'</a>').join('')+'</section>':'');
  await mountProjectForm(root.querySelector('[data-project]'),ui);
}
