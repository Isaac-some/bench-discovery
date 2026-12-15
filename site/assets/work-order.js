import { order } from './work-order-data.js';
import { report } from './team-inquiry-record.js';
import { renderReportReader, reportTime, requirementsHtml, contextHtml } from './team-report-reader.js';
import { basket, remember } from './team-basket.js';
import { readRequirementDocument } from './requirement-document.js';
import { extractProjectDraft } from './team-profile-draft.js';
import { capabilityDictionary } from './capability-dictionary.mjs';
import { configure, plan, result, renderToolResult } from './team-tool-check.js';
import { mountPairEditor } from './team-inquiry-pairs.js';

export function workOrderStep(base, params) {
  if (base === 'inquiry' && !params.has('mode')) return 'compose';
  if (base === 'inquiry/work-order') return 'question';
  if (base === 'inquiry/work-order-report') return 'report';
  if (base === 'tasks/new' && (!params.has('selection') || params.get('selection') === 'work-order') &&
      [...params.keys()].every(key => ['selection','dataset','draft'].includes(key))) return 'basket';
  if (base === 'tasks/tool-check') {
    if (params.has('run')) return params.get('run') === result.id ? 'result' : '';
    return 'plan';
  }
  return '';
}

const drafts={compose:{notes:'',files:[]},question:{notes:order.prompt,files:[]}};
const examples=[
  ['文档转语料', order.prompt],
  ['原片分镜','从原片找出镜头切点，再整理成可交付的分镜表。保留旁白、逐镜描述、运镜和逐镜手稿，并做整包质检。哪些候选已有可核验的依据？'],
  ['运动标注','每 0.2 秒跟踪人物，交动作起止、主体轨迹和完整性判断。有哪些可组合的工具？'],
  ['音频质检','怎么验收单人 48 kHz 录音，检查背景音、杂音以及文字标注和原声是否一致？'],
  ['3D 白模','怎样从视频复刻可编辑的 3D 白模，交付对象、相机和运动轨迹？'],
  ['专家题目质检','能用哪些 Agent 和模型辅助专家出题，再检查题面、附件、参考解和评分项会不会冲突？如何校准评分？'],
];

async function compose(root, ui, draft) {
  const {esc}=ui;
  root.innerHTML=`<div class="page-head"><div><h1>问询台</h1><p>用团队 Wiki 和已有实测，为需求挑选值得试的方案。</p></div></div>
    <div class="inquiry-host"><section class="team-inquiry stack">
    <div class="panel pad ti-compose"><form class="stack">
      <div class="row between wrap"><h2>新建问询</h2><span class="ti-model-state">未接入 AI</span></div>
      <div class="pi-composer pi-chat">
        <label class="pi-brief"><strong>任务与验收要求</strong>
          <textarea name="notes" rows="3" maxlength="48000" placeholder="描述要交付的结果，以及你会怎样验收。"></textarea></label>
        <ul class="pi-files" data-files hidden></ul>
        <div class="pi-tools"><label class="pi-attach"><input type="file" name="document" accept=".docx,.txt,.md"
          aria-label="选择需求文档" aria-describedby="pi-formats" multiple><span><b aria-hidden="true">＋</b> 添加文档</span></label>
          <button type="button" class="pi-extract" data-extract>先核对需求</button>
          <button type="submit" class="pi-send" aria-label="查询证据" title="查询证据"><span>查询证据</span><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 16V4m-5 5 5-5 5 5"/></svg></button>
        </div>
      </div><small id="pi-formats" class="pi-format">支持 DOCX、Markdown、TXT，每份最多 5 MB。</small>
      <span class="pi-status" data-file-count aria-live="polite"></span><span role="status" aria-live="polite" data-status></span>
      <div class="ti-quick" role="group" aria-label="快捷问询">${examples.map(([label],i)=>`<button type="button" data-quick="${i}">${esc(label)}</button>`).join('')}</div>
      <div data-requirements aria-live="polite"></div>
    </form></div>
    <section class="panel pad stack ti-archive">
      <div class="row between wrap"><h2>团队问询记录</h2><a href="#/inquiry?mode=comparison">项目方案比较</a></div>
      <input type="search" data-archive-search placeholder="搜索历史需求" aria-label="搜索历史需求">
      <div class="ti-history-meta"><span data-total></span><button type="button" class="text" data-clear-search hidden>清空搜索</button></div>
      <div data-history aria-live="polite"></div>
    </section></section></div>`;
  const find=selector=>root.querySelector(selector);
  const form=find('form'), notes=form.elements.notes, files=form.elements.document;
  const preview=find('[data-requirements]'), status=find('[data-status]');
  notes.value=draft.notes;
  function refresh(){
    draft.notes=notes.value;
    status.textContent='';
    preview.replaceChildren();
    const list=find('[data-files]');
    list.hidden=!draft.files.length;
    list.innerHTML=draft.files.map((f,i)=>`<li><span>${esc(f.fileName)}</span><button type="button" class="text" data-remove="${i}" aria-label="移除 ${esc(f.fileName)}">移除</button></li>`).join('');
    const empty=!notes.value.trim() && !draft.files.length;
    find('[data-extract]').disabled=empty||files.disabled;
    find('[type=submit]').disabled=empty||files.disabled;
    find('[type=submit]').toggleAttribute('data-prototype-test', !matches());
  }
  notes.oninput=refresh;
  find('[data-files]').onclick=e=>{
    const el=e.target.closest('[data-remove]');
    if(!el)return;
    draft.files.splice(Number(el.dataset.remove),1);refresh();
  };
  find('.ti-quick').onclick=e=>{
    const el=e.target.closest('[data-quick]');
    if(!el)return;
    notes.value=examples[Number(el.dataset.quick)][1];refresh();notes.focus();
  };
  files.onchange=async()=>{
    const chosen=[...files.files];
    files.value='';files.disabled=true;refresh();
    let error='';
    try {
      const parsed=[];
      for (const file of chosen){
        if (file.size>5*1024*1024) throw Error('每份文档不能超过 5 MB。');
        const text=(await readRequirementDocument(file)).trim();
        if(!text) throw Error('文档没有可读正文。');
        parsed.push({fileName:file.name,text});
      }
      if([...draft.files,...parsed].reduce((s,f)=>s+f.text.length,0)>48000) throw Error('文档正文合计不能超过 48,000 字符。');
      draft.files.push(...parsed);
    } catch(e){error=e.message}
    finally {files.disabled=false;refresh();status.textContent=error;}
  };
  const materials=()=>[...draft.files,...(notes.value.trim()?[{fileName:'任务与验收要求',text:notes.value.trim()}]:[])];
  const matches=()=>materials().length===1 && materials()[0].text===order.prompt;
  refresh();
  find('[data-extract]').onclick=()=>{
    const input=materials();
    if(!input.length)return;
    if(matches()){
      const fileName=input[0].fileName;
      const axes=report.requirements.map(row=>({...row,evidence:null,sources:row.sources.map(s=>({...s,fileName}))}));
      preview.innerHTML=requirementsHtml(axes)+`<details open><summary>验收条件待实测 · ${order.criteria.length} 条</summary><ul>${order.criteria.map(s=>`<li>${esc(s)} <small>${esc(fileName)}</small></li>`).join('')}</ul></details>`+
        contextHtml(report.context.filter(c=>!c.acceptance).map(c=>({...c,fileName})));
    } else {
      const {axes,hardConditions}=extractProjectDraft(input,capabilityDictionary);
      preview.innerHTML=requirementsHtml(axes.map(a=>({...a,name:a.label})))+contextHtml(hardConditions.map(c=>({...c,role:'constraint'})));
      if(!preview.textContent.trim())preview.textContent='暂未匹配到明确的能力，请补充交付物和验收要求。';
    }
    const heading=preview.querySelector('.rr-demand th:nth-child(3)');
    if(heading)heading.textContent='要求优先级';
  };
  form.addEventListener('submit',e=>{
    e.preventDefault();
    if(!matches())return ui.unsupported();
    ui.go('inquiry/work-order-report');
  });
  const search=find('[data-archive-search]'), clear=find('[data-clear-search]');
  const rows=[{...report,title:order.prompt}];
  function draw(){
    const term=search.value.trim().toLowerCase();
    const hits=rows.filter(r=>r.title.toLowerCase().includes(term));
    clear.hidden=!search.value;
    find('[data-total]').textContent=hits.length+' 个需求 · '+hits.length+' 份报告';
    find('[data-history]').innerHTML=hits.length?`<ul class="stack ti-history">${hits.map(r=>`<li><a data-history-id="${esc(r.id)}" href="#/inquiry/${encodeURIComponent(r.id)}">${esc(r.title)}</a>
      <small>${esc(reportTime(r.createdAt)||r.category)} · ${esc(r.candidateCount??0)} 个候选</small></li>`).join('')}</ul>`:'没有符合的历史需求。清空搜索可查看全部。';
  }
  search.oninput=draw;
  clear.onclick=()=>{search.value='';draw();search.focus()};
  draw();
  try {
    const [archive,history]=await Promise.all([ui.api('/api/team/inquiries'),ui.api('/api/team/inquiries/history')]);
    rows.push(...history.reports,...archive.reports);draw();
  } catch(e){status.textContent=e.message}
}

export async function mountWorkOrder(root, step, ui) {
  const search=new URLSearchParams(location.hash.split('?')[1]);
  switch(step){
    case 'compose':
    case 'question': return compose(root,ui,drafts[step]);
    case 'basket': return mountPairEditor(root,ui,search);
    case 'plan': return configure(root,ui,search,{plans:[plan],runs:[result]});
    case 'result': root.innerHTML=renderToolResult(result,ui);return;
    case 'report': {
      root.innerHTML='<div class="inquiry-host"><section class="team-inquiry ti-reading"><section data-report></section></section></div>';
      const target=root.querySelector('[data-report]');
      const stop=renderReportReader(target,report,{basket,onSelectCandidate:c=>{
        const id=c.name==='PyMuPDF4LLM'?'work-order':c.uri;
        const added=remember({id,uri:c.uri,name:c.name,version:c.version||'',reportId:report.id},c);
        ui.notify(added?'已加入候选区，可继续选择':'已在候选区');
        return true;
      }});
      target.querySelector('.sol-basket').href='#/tasks/new';
      return stop;
    }
  }
}
