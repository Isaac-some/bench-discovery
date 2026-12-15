import { demoStore } from './demo-store.js';
import { basket, storeBasket, remember } from './team-basket.js';
import { plan, eligiblePlans, planUrl } from './team-tool-check.js';

export async function mountPairEditor(root,ui,search){
  const {esc,notify}=ui;
  const selection=search.get('selection')==='work-order' ? {
    id:'work-order',uri:'tool:PyMuPDF4LLM',name:'PyMuPDF4LLM',version:'2.2',reportId:'work-order-report'
  } : null;
  const draftIdParam=search.get('draft');
  const draft=draftIdParam ? await demoStore.get('drafts',draftIdParam) : null;
  if (draftIdParam && !draft) throw Error('未在当前浏览器找到这份草稿。');
  const datasets=await ui.api('/api/team/datasets');
  if(selection)remember(selection,selection);
  const picks=draft?.picks||basket(), initial=draft?.datasetIds||search.getAll('dataset');
  const empty=()=>({namedTools:[]});
  let rows=draft?.pairs||[empty()],draftId=draft?.id,busy=false;

  const classify=s=>s.uri.startsWith('harness:')?'框架':s.uri.startsWith('model:')?'模型':s.uri.startsWith('solution:')?'方案':'工具';
  const link=s=>`<a href="#/inquiry/${encodeURIComponent(s.reportId)}">问询依据</a>`;

  const suggestions=()=>[...new Set(picks.flatMap(s=>classify(s)==='工具'?[s.name]:(s.tools||[])).filter(Boolean))];
  root.innerHTML=`<div class="pair-page"><header class="page-head"><div><a class="text-link" href="#/tasks">← 评测任务</a>
    <h1>配置评测任务</h1></div>
    <div class="actions"><a class="secondary" href="#/inquiry">从问询台选资源</a>
    <a class="secondary" href="#/tasks/tool-check" data-tool-config>工具单测</a></div></header>
    <section class="panel pad pair-pool"><h2>候选区</h2><div data-picks></div></section>
    <form><section class="panel pad">
    <div class="pair-header"><h2>搭配方案</h2><button type="button" class="secondary" data-new>＋ 添加一套</button></div>
    <p class="muted">每行对应一套方案。可以添加工具、选择评测集并保存草稿。</p>
    <div data-pairs></div><datalist id="pair-tools"></datalist>
    </section><section class="panel pad"><h2>任务与题集</h2>
    <div class="form-grid"><label class="field">任务名称<input name="name" required maxlength="160" placeholder="例如，核对分镜的切点" value="${esc(draft?.name||'')}"></label>
    <label class="field">重复遍数<input name="repeats" type="number" min="1" step="1" required value="${esc(draft?.repeats??1)}"></label></div>
    <fieldset><legend>评测集　<a class="text-link" href="#/datasets">管理题集</a></legend><div class="pair-sets">${datasets.map(s=>`<label><input type="checkbox" name="datasetIds" value="${esc(s.id)}" ${initial.includes(s.id)?'checked':''}><span>${esc(s.name)} <small>${s.sampleCount} 题${s.rules?.includes('rubric')?' · 原题锁定，需框架':s.rules?.includes('spatial-reconstruction')?' · 需框架':''}${s.sampleCount!==s.readyCount?' · '+s.readyCount+' 就绪':''}</small></span></label>`).join('')||'<a href="#/datasets">导入评测集</a>'}</div></fieldset>
    <details ${draft?.instruction||draft?.purpose?'open':''}><summary>执行设置与对照条件</summary>
    <label class="field">评测目的<input name="purpose" maxlength="300" value="${esc(draft?.purpose||'')}"></label>
    <div class="form-grid"><label class="field">单次时限（秒）<input name="timeoutSeconds" type="number" required min="1" max="3600" value="${esc(draft?.timeoutSeconds??240)}"></label>
    </div><label class="field">附加指令<textarea name="instruction" maxlength="2000">${esc(draft?.instruction||'')}</textarea></label>
    <label><input type="checkbox" name="compareInstruction" ${draft?.compareInstruction?'checked':''}> 对有点名或指令的方案，追加一组无提示对照</label>
    </details></section><div class="panel pad pair-actions"><div><strong data-total></strong><span data-status role="status"></span></div>
    <button class="secondary" type="submit" data-draft>保存草稿</button><button class="primary" type="button" data-preview data-prototype-test>启动前预览</button></div></form>
    </div>`;
  const find=s=>root.querySelector(s),form=find('.pair-page form'),status=find('[data-status]');
  const plans=[plan];
  function toolOption(candidate){
    const matches=eligiblePlans(plans,candidate.id);
    if(!candidate.id||!matches.length)return '<small>可在每套中单独添加</small>';
    const href=matches.length===1?planUrl(matches[0].id,candidate.id):'#/tasks/tool-check?selection='+encodeURIComponent(candidate.id);
    return `<a class="tc-link" href="${esc(href)}">单测此工具 · ${matches.length} 套题</a>`;
  }
  function candidates(){
    const active=picks.find(s=>s.id&&s.id===selection?.id&&eligiblePlans(plans,s.id).length);
    find('[data-tool-config]').href='#/tasks/tool-check'+(active?'?selection='+encodeURIComponent(active.id):'');
    find('[data-picks]').innerHTML=picks.map((s,i)=>`<div class="pair-pick ${s.fresh?'fresh':''}"><span>${rows.some(r=>r.selectionId&&r.selectionId===s.id)?'已采用 · ':s.fresh?'新增 · ':''}${classify(s)}</span>
      <b>${esc(s.name)}</b>${link(s)} ${classify(s)==='工具'?toolOption(s):'<button type="button" data-prototype-test>采用</button>'}
      <button type="button" data-drop="${i}" aria-label="移出候选区 ${esc(s.name)}">×</button></div>`).join('')||'<p class="muted">从问询报告加入方案或工具，也可以在下方直接搭配。未采用的候选不计入执行。</p>';
    find('#pair-tools').innerHTML=suggestions().map(t=>`<option value="${esc(t)}"></option>`).join('');
    storeBasket(picks.map(s=>({...s,fresh:false})));
  }
  function draw(){
    find('[data-pairs]').innerHTML=rows.map((r,i)=>`<div class="pair-row" data-row="${i}"><strong>${String(i+1).padStart(2,'0')}</strong>
      <label class="field">模型 · 必选<select disabled><option>未接入 AI</option></select></label>
      <label class="field">Harness<select disabled><option>模型直连</option></select></label>
      <div class="pair-tool"><label class="field">点名工具 / Skill<span><input aria-label="第 ${i+1} 套工具" list="pair-tools" maxlength="120" value="${esc(toolDrafts.get(r)||'')}" placeholder="输入或选用，回车添加" data-tool><button type="button" class="secondary" data-add>添加</button></span></label>
      <div>${r.namedTools.map((t,j)=>`<button type="button" data-remove="${j}" aria-label="移除 ${esc(t)}">${esc(t)} ×</button>`).join('')}</div>
      <div class="pair-suggest">${suggestions().map((t,k)=>r.namedTools.includes(t)?'':`<button type="button" data-suggest="${k}">＋ ${esc(t)}</button>`).join('')}</div></div>
      <div class="pair-ops"><button type="button" data-copy>复制</button><button type="button" data-delete>删除</button></div></div>`).join('');
    update();
  }
  function update(){
    const ids=new Set(new FormData(form).getAll('datasetIds'));
    const questions=datasets.filter(set=>ids.has(set.id)).reduce((n,set)=>n+set.readyCount,0);
    find('[data-total]').textContent=questions+' 道题 · '+rows.length+' 套方案';
    status.textContent='';
  }
  const toolDrafts=new WeakMap();
  form.oninput=e=>{
    if(e.target.hasAttribute('data-tool'))toolDrafts.set(rows[+e.target.closest('[data-row]').dataset.row],e.target.value);
    update();
  };
  form.onchange=update;
  form.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing&&e.target.hasAttribute('data-tool')){e.preventDefault();e.target.nextElementSibling.click()}
  };
  find('.pair-page').onclick=e=>{
    const b=e.target.closest('button');if(!b||busy)return;
    const el=b.closest('[data-row]'),i=Number(el?.dataset.row),d=b.dataset;
    if('drop' in d){picks.splice(+d.drop,1);candidates();draw();return}

    if('new' in d)rows.push(empty());
    else if('copy' in d)rows.splice(i+1,0,structuredClone(rows[i]));
    else if('delete' in d)rows.splice(i,1);
    else if('remove' in d)rows[i].namedTools.splice(+d.remove,1);
    else if('add' in d||'suggest' in d){
      const t='suggest' in d?suggestions()[+d.suggest]:el.querySelector('[data-tool]').value.trim();
      if(!t)return notify('请先输入一个工具或 Skill 名称');
      if(rows[i].namedTools.length>=40)return notify('每套最多点名 40 个工具');
      if(!rows[i].namedTools.includes(t))rows[i].namedTools.push(t);
      if('add' in d)toolDrafts.delete(rows[i]);
    }else return;
    candidates();draw();
    if('add' in d||'remove' in d)find(`[data-row="${i}"] [data-tool]`).focus();
    if('new' in d)find('[data-pairs] .pair-row:last-child [data-tool]').focus();
  };
  form.onsubmit=async event=>{
    event.preventDefault();
    if(busy || !form.reportValidity())return;
    const pending=[...form.querySelectorAll('[data-tool]')].find(v=>v.value.trim());
    if(pending){pending.focus();notify('有一个未添加的工具，请先添加或清空');return}
    const fields=new FormData(form);
    const name=fields.get('name').trim();
    if(!name) return notify('请填写任务名称。');
    busy=true;
    try{
      draftId ||= crypto.randomUUID();
      await demoStore.put('drafts',{id:draftId,name,picks,pairs:rows,
        purpose:fields.get('purpose'), instruction:fields.get('instruction'),
        compareInstruction:fields.has('compareInstruction'),repeats:Number(fields.get('repeats')),
        timeoutSeconds:Number(fields.get('timeoutSeconds')),datasetIds:fields.getAll('datasetIds'),
        updatedAt:new Date().toISOString()});
      if(!root.isConnected)return;
      history.replaceState(history.state,'','#/tasks/new?draft='+encodeURIComponent(draftId));
      status.textContent='草稿已保存';
    }catch(error){status.textContent=error.message}finally{busy=false}
  };
  candidates();
  draw();
}
