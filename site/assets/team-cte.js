// Public records are immutable. Private notes and bookmarks belong to this browser only.
const noteStore='bench.public.cte.notes.v1';
function localNotes(){
  try {
    const notes=JSON.parse(localStorage.getItem(noteStore)||'[]');
    return notes.filter(n=>typeof n.id==='string' && n.id.startsWith('note-') && typeof n.title==='string' && typeof n.content==='string' && Array.isArray(n.tags));
  } catch { return []; }
}
const icons={
  book:'<path d="M3 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-3H3zm18 0h-6a3 3 0 0 0-3 3v14a4 4 0 0 1 4-3h5z"/>',
  exp:'<path d="M9 18h6m-5 3h4M8 15c0-2-3-3-3-7a7 7 0 0 1 14 0c0 4-3 5-3 7z"/>',
  case:'<path d="M3 7h18v13H3zM8 7V4h8v3M3 12h18m-10 0v2h2v-2"/>',
  run:'<path d="M9 5h12M9 12h12M9 19h12M3 4l2 1-2 1zm0 7 2 1-2 1zm0 7 2 1-2 1z"/>',
  note:'<path d="M5 3h14v14l-4 4H5zM9 8h6m-6 4h4m2 9v-4h4"/>',
  reset:'<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
  filter:'<path d="M2 4h20l-8 9v6l-4 2v-8z"/>',
  add:'<path d="M12 4v16M4 12h16"/>',search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  star:'<path d="m12 2 3 6.5 7 1-5 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-5 7-1z"/>',
  edit:'<path d="m15 5 4 4M4 21l5-1L21 8a3 3 0 0 0-4-4L5 16z"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M16 5V3H3v13h2"/>',
  delete:'<path d="M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7"/>',
  link:'<path d="m9 15 6-6M9 6l1-1a6 6 0 1 1 9 9l-1 1m-3 3-1 1a6 6 0 1 1-9-9l1-1"/>',
  close:'<path d="m6 6 12 12m0-12L6 18"/>',
};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[k]}</svg>`;
const types={exp:'全部经验',case:'案例',run:'执行轨迹',note:'手记',archive:'待补证与撤回'};
const labels={verified:'已验证',candidate:'候选',conflict:'有反例',insufficient:'证据不足',withdrawn:'已撤回',active:'参与重排'};
const attrs=[['task','任务','tasks'],['model','模型','models'],['harness','框架','harnesses'],['tool','工具','tools'],['project','项目','projects'],['status','状态','statuses']];
const shelf='bench.public.cte.favorites.v1';

const uniq=a=>[...new Set(a.filter(Boolean))];
const norm=s=>String(s||'').normalize('NFKC').toLowerCase().trim();
const badge=r=>r.kind==='exp'?r.raw.withdrawn?'withdrawn':r.raw.active?'active':r.raw.status:r.kind;
function readStars(){try{return new Set(JSON.parse(localStorage.getItem(shelf))||[])}catch{return new Set()}}
const pageSize=10;

export function mountCte(root,ui,params,index){
  const {esc,notify}=ui, param=new URLSearchParams(params);
  if(!param.has('kind')&&param.get('id')?.startsWith('note-'))param.set('kind','note');
  let notes=localNotes();
  if(!root.isConnected)return;
  let rows=[],shown=[],current,editing=false,listPage=0,bannerTimer,searchTimer;
  const favorites=readStars(),openTraces=new Set(),tracePages=new Map();
  const find=s=>root.querySelector(s);
  const text=v=>esc(Array.isArray(v)?v.join('、'):String(v??''));
  const field=(label,value)=>value&&value.length!==0?`<div><dt>${label}</dt><dd>${text(value)}</dd></div>`:'';

  const btn=(action,k,title,word='',extras='')=>`<button type="button" data-act="${action}" aria-label="${esc(title)}" title="${esc(title)}" ${extras}>${icon(k)}${esc(word)}</button>`;
  const options=(items,sel)=>items.map(v=>`<option value="${esc(v.id||v)}" ${(v.id||v)===sel?'selected':''}>${esc(v.name||v)}</option>`).join('');
  const link=id=>'#/cte?'+new URLSearchParams({id});
  const path=(id='')=>{let next=new URLSearchParams(param);if(id)next.set('id',id);else next.delete('id');return '#/cte'+(next.size?'?'+next:'')};
  const filters=index.filters;
  filters.statuses=Object.entries(labels).map(([id,name])=>({id,name}));
  const cap=new Map(filters.capabilities.map(c=>[c.id,c.name]));
  const searchFields=attrs.map(([k,name,key])=>`<label>${name}<select aria-label="${name}" name="${k}"><option value="">全部${name}</option>${options(filters[key],param.get(k))}</select></label>`).join('');
  root.className='lib';
  root.innerHTML=`<section class="lib-wrap panel"><div class="lib-top">
    <div class="lib-brand">${icon('book')}</div><div class="lib-heading"><h1>CTE 知识库</h1><p data-overview></p></div>
    <div class="lib-buttons">${btn('reset','reset','重置搜索和筛选','重置')}${btn('new','add','新建手记','新建手记','class="lib-primary"')}</div></div>
    <section class="lib-scenery" aria-label="数据生产常用场景"><h2>数据生产常用场景</h2><div class="lib-scenes" data-scenes></div></section>
    <details class="lib-queue" data-queue></details>
    <div class="lib-tools"><label class="lib-search">${icon('search')}<input type="search" name="q" aria-label="搜索知识库" placeholder="搜索任务、经验、标签或工具" value="${esc(param.get('q')||'')}"><kbd>⌘ K</kbd></label>
    <select name="kind" aria-label="内容类型"><option value="">推荐与候选</option>${options(Object.entries(types).map(([id,name])=>({id,name})),param.get('kind'))}</select>
    <select name="capability" aria-label="能力"><option value="">全部能力</option>${options(filters.capabilities,param.get('capability'))}</select>
    <select name="sort" aria-label="排序">${options([{id:'default',name:'经验优先'},{id:'new',name:'最近更新'},{id:'az',name:'标题排序'}],param.get('sort'))}</select>
    ${btn('filter','filter','更多筛选','筛选','aria-controls="cte-extra" aria-expanded="false"')}
    ${btn('favoriteOnly','star','只看收藏','收藏','aria-pressed="false"')}</div>
    <div class="lib-extra" id="cte-extra" hidden>${searchFields}</div>
    <div class="lib-split"><div class="lib-left"><nav aria-label="知识条目" class="lib-list"></nav><div class="lib-foot"></div></div>
    <article class="lib-content" tabindex="-1"></article></div><div class="lib-notice" role="status" hidden></div>
    </section><div class="lib-bottom"><span role="status" data-count></span><a href="#/standards?section=cte">了解案例、轨迹与经验 ↗</a></div>`;
  const input=find('[name=q]'),list=find('.lib-list'),detail=find('.lib-content'),extra=find('.lib-extra'),banner=find('.lib-notice');
  const controls=[...root.querySelectorAll('.lib-tools select,.lib-extra select,.lib-search input')];
  const caption=r=>r.kind==='exp'?labels[badge(r)]:types[r.kind];
  const statusTag=r=>`<span class="lib-badge" data-level="${esc(badge(r))}">${esc(caption(r))}</span>`;
  const tags=(r,n=4)=>r.tags.slice(0,n).map(t=>`<span class="lib-tag" title="${esc(t)}">${esc(t)}</span>`).join('');
  const date=r=>r.time?new Date(r.time).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'}):'';
  function rebuild(){
    const {cases,trajectories,experiences}=index;
    const byCase=Map.groupBy(trajectories,t=>t.caseId),byId=new Map(trajectories.map(t=>[t.id,t]));
    const findCase=new Map(cases.map(c=>[c.id,c]));
    function item(kind,raw,c,records,title,summary,keywords=[]){
      const ids=raw.capabilityIds||c?.capabilityIds||[];
      const tags=uniq([...(raw.tags||[]),...ids.map(k=>cap.get(k)),kind==='run'?raw.harness:c?.title!==title?c?.title:'',...(raw.tools||[]).slice(0,2)]);
      const tokens=[raw.id,title,summary,...tags,...ids,...keywords,c?.title,c?.goal,c?.object,c?.constraints,c?.delivery];
      return {id:raw.id,kind,title,summary,c,raw,records,tags,ids,keywords:norm(tokens.join(' ')),
        time:raw.updated||records.map(t=>t.startedAt).filter(Boolean).sort().at(-1)};
    }
    rows=[
      ...experiences.map(e=>item('exp',e,findCase.get(e.caseId),uniq([...e.runIds,...e.opposingRunIds]).map(k=>byId.get(k)).filter(Boolean),e.title,e.decision,[e.summary,e.conditions,e.verification,e.counterexample,...e.actions])),
      ...notes.map(n=>item('note',n,findCase.get(n.caseId),byCase.get(n.caseId)||[],n.title,n.summary||n.content.split('\n')[0],[n.content])),
      ...cases.map(c=>item('case',c,c,byCase.get(c.id)||[],c.title,c.goal)),
      ...trajectories.map(t=>item('run',t,findCase.get(t.caseId),[t],t.task+'　'+t.harness,t.model+'　'+t.outcome,[t.phase,t.conversion,t.received,t.delivery,t.contribution])),
    ];
    for(const t of trajectories)t.lookup=norm([t.task,t.id,t.project,t.model,t.harness,t.phase,t.outcome,...t.tools].join(' '));
    const summary=index.summary;
    find('[data-overview]').textContent=summary.active+' 条参与重排　'+summary.candidate+' 条候选　'+summary.conflict+' 条需复核';
    drawQueue();
  }

  const scenes=[
    ['video','视频标注','定位镜头边界、动作区间，核对关键帧和时间轴。',/视频|镜头|关键帧|动作区间|shot-boundary|video-|action-interval/],
    ['image','图像标注','识别物体属性，核对目标位置和图像变化。',/图像|图片|照片|静态图|标注框|多视角|attribute-recognition|cross-view-correspondence/],
    ['document','文档解析与提取','提取文字与表格，回到原文逐项核对。',/文档|工单转|pdf|ocr\b|扫描件|document-text-extraction|source-localization|cross-document-join/i],
  ];
  const inScene=(row,scene)=>{
    const c=row.c;
    return !!c&&scene[3].test([c.title,c.object,c.goal,...(c.capabilityIds||[])].join(' '));
  };
  const archived=r=>r.kind==='exp'&&(r.raw.hidden||r.raw.withdrawn||(!r.raw.active&&r.raw.status==='insufficient'));
  function drawScenes(){
    const currentScene=scenes.find(([key])=>param.get('scene')===key);
    find('[name=kind]').options[0].textContent=currentScene?'相关经验与案例':'推荐与候选';
    find('[data-scenes]').innerHTML=scenes.map(scene=>{
      const [key,name,hint]=scene;
      const available=rows.filter(r=>(r.kind==='case'||r.kind==='exp')&&!archived(r)&&inScene(r,scene));
      const n=available.filter(r=>r.kind==='case').length;
      const active=currentScene===scene;
      const href=active?'#/cte':available.length?'#/cte?scene='+key:'#/discover?q='+encodeURIComponent(name);
      return `<a class="lib-scene" href="${href}" ${active?'aria-current="true"':''}>
        <strong>${name} ${active?'×':'↗'}</strong><span>${hint}</span>
        <small>${available.length?`${n} 个案例　${available.length-n} 条经验${active?'　·　清除筛选':''}`:'暂无案例或经验，去发现查找资源 →'}</small></a>`;
    }).join('');
    const strip=find('[data-scenes]'),selected=strip.querySelector('[aria-current]');
    if(strip.scrollWidth>strip.clientWidth)strip.scrollLeft=selected?selected.getBoundingClientRect().left-strip.getBoundingClientRect().left+strip.scrollLeft+(selected.offsetWidth-strip.clientWidth)/2:0;
    return currentScene;
  }
  function refreshControls(){
    const active=attrs.filter(([k])=>param.has(k)).length;
    const fb=find('[data-act=filter]');fb.innerHTML=icon('filter')+'筛选'+(active?' '+active:'');
    fb.setAttribute('aria-expanded',String(!extra.hidden));
    const sb=find('[data-act=favoriteOnly]');
    sb.innerHTML=icon('star')+'收藏 ('+rows.filter(r=>favorites.has(r.id)).length+')';
    sb.setAttribute('aria-pressed',String(param.has('fav')));
  }
  function filter(keep=false){
    refreshControls();
    const {model,harness,tool,task,project,capability,status,kind,sort,id}=Object.fromEntries(param);
    const terms=norm(input.value).split(/\s+/).filter(Boolean),hasAttrs=model||harness||tool||task||project;
    const matches=t=>(!task||t.task===task)&&(!model||t.model===model)&&(!harness||t.harness===harness)&&(!project||t.project===project)&&(!tool||t.tools.includes(tool));
    const scene=drawScenes();
    shown=rows.filter(r=>{
      if(scene&&!inScene(r,scene))return false;
      const retained=archived(r);
      if(r.id!==id){
        if(kind==='archive'?!retained:kind?kind!==r.kind:!status&&!param.has('fav')&&((r.kind!=='exp'&&(!scene||r.kind!=='case'))||retained))return false;
      }
      if(param.has('fav')&&!favorites.has(r.id)||capability&&!r.ids.includes(capability))return false;
      if(status&&(r.kind!=='exp'||!(status===badge(r)||status==='verified'&&r.raw.status==='verified')))return false;
      const left=terms.filter(t=>!r.keywords.includes(t));
      return (!hasAttrs&&!left.length)||r.records.some(t=>matches(t)&&left.every(w=>t.lookup.includes(w)));
    });
    if(sort==='az')shown.sort((a,b)=>a.title.localeCompare(b.title,'zh'));
    if(sort==='new')shown.sort((a,b)=>(b.time||'').localeCompare(a.time||''));
    if(!keep)listPage=0;
    const selected=shown.find(r=>r.id===id);
    if(id&&!selected&&rows.some(r=>r.id===id)&&!keep){param.delete('id');history.replaceState(null,'',path())}
    current=selected||shown[0];
    if(selected)listPage=Math.floor(shown.indexOf(selected)/pageSize);
    if(listPage*pageSize>=shown.length)listPage=0;
    drawList();
    if(id&&!rows.some(r=>r.id===id)){detail.innerHTML='<h2>这条记录不存在或已移除</h2><a href="#/cte">返回知识库</a>';return}
    present();
  }
  function drawList(){
    list.innerHTML=shown.slice(listPage*pageSize,(listPage+1)*pageSize).map((r,i)=>`<a class="lib-row" data-row="${i}" href="${esc(path(r.id))}" ${current===r?'aria-current="page"':''}>
      <div class="lib-line">${icon(r.kind)}<b>${esc(r.title)}</b>${favorites.has(r.id)?'<span class="lib-star">'+icon('star')+'</span>':''}${statusTag(r)}</div>
      <div class="lib-summary" title="${esc(r.summary)}">${esc(r.summary)}</div><div class="lib-tags">${tags(r,2)}<small>${r.kind==='case'?r.raw.trajectoryCount+' 条轨迹':r.kind==='exp'?r.raw.independent+' 道独立题':date(r)}</small></div></a>`).join('')||'<p class="muted pad">没有匹配条目</p>';
    const pages=Math.ceil(shown.length/pageSize);
    find('.lib-foot').innerHTML=pages>1?`<button data-listpage="-1" ${listPage?'':'disabled'}>上一页</button><small>${listPage+1} / ${pages}</small><button data-listpage="1" ${listPage+1===pages?'disabled':''}>下一页</button>`:'';
    find('[data-count]').textContent=`共 ${shown.length.toLocaleString()} 条结果`;
  }
  const traceLink = t => t.toolCheck?`<a href="#/tasks/tool-check?run=${encodeURIComponent(t.toolCheck)}">查看单测原件和逐项判定 ↗</a>`:
    t.archiveId?`<a href="#/tasks/${encodeURIComponent(t.archiveId)}">原任务 ↗</a>`:'';
  function versionField(label,name,version){
    const value=typeof version==='string'&&version.startsWith(name)?version:[name,version||'版本未披露'].filter(Boolean).join(' · ');
    const fingerprint=value.match(/[a-f0-9]{24,64}$/i)?.[0];
    if(!fingerprint)return field(label,value);
    const short=value.slice(0,-fingerprint.length)+fingerprint.slice(0,12)+'…';
    return `<div><dt>${label}</dt><dd><details class="cte-version"><summary>${text(short)} <span>完整指纹</span></summary><code>${text(fingerprint)}</code></details></dd></div>`;
  }
  function trace(t,expanded){
    const opposing=current.raw.opposingRunIds?.includes(t.id);
    const summary=`<summary>
      <div class="cte-time-head"><b>${text(t.task||t.project)}</b>
        ${current.raw.opposingRunIds?.length?`<span class="lib-badge" data-level="${opposing?'conflict':'active'}">${opposing?'反方证据':'支持证据'}</span>`:''}
        <time>${t.startedAt?text(new Date(t.startedAt).toLocaleString('zh-CN')):''}</time>
      </div>
      <div class="cte-facts"><span><small>模型</small>${text(t.model)}</span><span><small>框架</small>${text(t.harness)}</span>
        <span><small>结果</small>${text(t.outcome)}${Number.isFinite(t.score)?'　'+t.score+' 分':''}</span></div>
      <span class="cte-time-foot">${text(t.phase)} <em>展开证据</em></span>
    </summary>`;
    const start=`<details data-trace="${esc(t.id)}" class="cte-trace" ${expanded?'open':''}>${summary}`;
    return start+`<dl>${t.harness==='工具独立执行'?field('工具与版本',t.phase):versionField('模型与版本',t.model,t.modelVersion)}${t.harness==='工具独立执行'?'':t.harness==='模型直连'?field('框架与版本',t.harness):versionField('框架与版本',t.harness,t.harnessVersion)}${field('原始材料',t.material)}${field('工具转换',t.conversion)}${field('送入模型',t.received)}${field('完成判断',t.judgment)}${field('交付结果',t.delivery)}${field('可证贡献',t.contribution)}${field('恢复过程',t.recovery)}${field('证据边界',t.evidence)}</dl>
    <div class="actions"><a href="${link(t.id)}">定位这条轨迹</a> ${traceLink(t)}</div></details>`;
  }
  function steps(r){
    const v=r.raw;
    if(r.kind==='exp')return v.actions;
    if(r.kind==='case')return ['对象　'+v.object,'限制　'+v.constraints,'交付　'+v.delivery];
    if(r.kind==='note')return v.content.split('\n');
    return [v.material,v.conversion,v.received,v.judgment,v.delivery,v.contribution].filter(Boolean);
  }
  function plain(r){
    const v=r.raw;
    return [r.title,r.summary,...steps(r),v.conditions,v.counterexample,v.verification,r.kind==='exp'&&v.summary!==r.summary?v.summary:''].filter(Boolean).join('\n');
  }
  function present(){
    editing=false;
    for(const f of controls)f.disabled=false;
    const r=current;
    if(!r){detail.innerHTML='<h2>没有符合条件的条目</h2><p>试试减少筛选条件，或换一个关键词。</p>'+btn('reset','reset','清空条件','清空条件');return}
    const v=r.raw,star=favorites.has(r.id);
    const refs=index.experiences.filter(e=>e.caseId===r.c?.id&&r.id!==e.id);
    const editable=r.kind==='note';
    detail.innerHTML=`<div class="lib-head"><h2>${text(r.title)}</h2>
    <div class="lib-buttons">
      ${btn('star','star',star?'取消收藏':'收藏条目','',`aria-pressed="${star}"`)}
      ${btn('copy','copy','复制正文','复制')}${btn('link','link','复制链接')}
      ${btn('edit','edit',editable?'编辑手记':'另存为手记')}
      ${editable?btn('delete','delete','删除手记'):''}
    </div></div>
    <p class="lib-intro">${text(r.summary)}</p><div class="lib-tags">${statusTag(r)}${tags(r,10)}<small>${r.kind==='note'?'更新于 '+date(r):''}</small></div>
    ${r.kind==='exp'?review(v):''}
    ${r.kind==='run'?'':`<ol class="lib-lines">${steps(r).map(x=>`<li>${text(x)||' '}</li>`).join('')}</ol>`}
    ${r.kind==='exp'?`<dl>${field('适用条件',v.conditions)}${v.summary!==v.decision?field('实测结果',v.summary):''}${field('适用材料',v.input)}${field('执行条件',v.execution)}${field('工具版本',v.toolVersion)}${field('验收要求',v.acceptance)}${field('适用边界',v.counterexample)}${field('验证依据',v.verification)}</dl>`:''}
    ${editable?'<p class="muted">手记仅保存在当前浏览器，不影响推荐。</p>':''}
    <div class="lib-related">${r.c?.datasetId?`<a href="#/datasets/${encodeURIComponent(r.c.datasetId)}">关联题集 ↗</a>`:''}${r.c&&r.c!==v?`<a href="${link(r.c.id)}">案例 · ${text(r.c.title)} ↗</a>`:''}
      ${refs.map(e=>`<a href="${link(e.id)}">经验 · ${text(e.title)} ↗</a>`).join('')}</div>
    ${r.records.length?`<h3>执行轨迹 <small>${r.records.length} 条</small></h3><div data-records></div><div class="lib-foot" data-pager></div>`:''}`;
    if(r.records.length){r.records.sort((a,b)=>(a.startedAt||'').localeCompare(b.startedAt||''));drawTraces()}
  }
  function drawTraces(){
    const r=current,p=tracePages.get(r.id)||0,pages=Math.ceil(r.records.length/pageSize);
    find('[data-records]').innerHTML=r.records.slice(p*pageSize,(p+1)*pageSize).map(t=>trace(t,r.kind==='run'||openTraces.has(t.id))).join('');
    find('[data-pager]').innerHTML=pages>1?`<button data-tracepage="-1" ${p?'':'disabled'}>上一页</button><small>${p+1} / ${pages}</small><button data-tracepage="1" ${p+1===pages?'disabled':''}>下一页</button>`:'';
  }
  detail.addEventListener('toggle',e=>{
    const el=e.target,id=el.dataset.trace;
    if(id&&el.isConnected)el.open?openTraces.add(id):openTraces.delete(id);
  },true);
  function editor(r){
    const n=r?.kind==='note'?r.raw:null;
    editing=true;
    clearTimeout(searchTimer);
    for(const f of controls)f.disabled=true;
    const cases=index.cases.map(c=>({id:c.id,name:c.title}));
    banner.hidden=true;
    detail.innerHTML=`<form class="lib-editor"><div class="lib-head"><h2>${n?'编辑':'新建'}手记</h2>${btn('cancel','close','取消编辑')}</div>
      <p class="muted">手记仅保存在当前浏览器，不参与推荐。</p>
      <label>标题<input required name="title" maxlength="100" value="${text(r?.title?.slice(0,100))}" placeholder="哪个决定值得复用？"></label>
      <label>简述<input name="summary" maxlength="300" value="${text((n?.summary??r?.summary)?.slice(0,300))}" placeholder="说明适用范围"></label>
      <div class="lib-note-meta"><label>关联案例<select name="caseId"><option value="">暂不关联</option>${options(cases,r?.c?.id)}</select></label>
      <label>标签<input name="tags" value="${text((n?.tags||r?.tags?.filter(t=>t.length<=32).slice(0,12)||[]).join('，'))}" placeholder="用逗号分隔，最多 12 个"></label></div>
      <label>正文<textarea name="content" maxlength="6000" rows="7" required placeholder="逐行填写做法、反例和验证依据">${text(n?.content??(r?plain(r):''))}</textarea></label>
      <div class="lib-buttons">${btn('cancel','close','放弃编辑','取消')}<button class="lib-primary" type="submit">保存手记</button></div></form>`;
    const form=find('.lib-editor');
    form.onsubmit=e=>{
      e.preventDefault();
      const data=Object.fromEntries(new FormData(form));
      data.tags=uniq(data.tags.split(/[,，、]/).map(t=>t.trim()));
      if(n)Object.assign(data,{id:n.id,version:n.version});
      saveNote(data).catch(err=>notify(err.message));
    };
    form.elements.title.focus({preventScroll:true});
    if(detail.getBoundingClientRect().bottom>innerHeight||detail.getBoundingClientRect().top<0)
      detail.scrollIntoView({block:'start'});
  }
  function reset(id){
    for(const k of [...param.keys()])param.delete(k);
    for(const el of controls)if(el.tagName==='INPUT')el.value='';else el.selectedIndex=0;
    extra.hidden=true;
    if(id){
      param.set('id',id);
      if(notes.some(n=>n.id===id)){param.set('kind','note');find('[name=kind]').value='note'}
    }
    history.replaceState(null,'',path(id));
    filter();
    list.scrollTop=0;
    locate();
  }
  function locate(){
    const row=list.querySelector('[aria-current]');
    if(row)list.scrollTop=Math.max(0,row.offsetTop-list.clientHeight/2+row.clientHeight/2);
  }
  function message(s,label,fn){
    clearTimeout(bannerTimer);
    banner.textContent=s;banner.hidden=false;
    if(fn){
      const b=document.createElement('button');b.type='button';b.textContent=label;
      b.onclick=()=>{banner.hidden=true;fn().catch(err=>notify(err.message))};banner.append(b);
    }
    bannerTimer=setTimeout(()=>banner.hidden=true,fn?9000:2400);
  }
  async function saveNote(data){
    const id=data.id || 'note-'+crypto.randomUUID();
    const before=notes.find(n=>n.id===id);
    const next=notes.filter(n=>n.id!==id);
    if(data.operation!=='delete')next.unshift({...data,id,updated:new Date().toISOString()});
    try{localStorage.setItem(noteStore,JSON.stringify(next))}
    catch {notify('浏览器无法保存手记，请检查本地存储。');return}
    notes=next;
    rebuild();
    if(data.operation==='delete'){
      param.delete('id');history.replaceState(null,'',path());filter();
      message('已删除手记','撤销',()=>saveNote(before));
    } else {reset(id);message('手记已保存至当前浏览器')}
  }
  function drawQueue(){
    const {trajectories,cases,candidate}=index.summary;
    find('[data-queue]').innerHTML=`<summary>证据整理 <span>已整理完毕</span></summary>
      <div class="lib-queue-body">
        <div><b>${trajectories} 条原始记录</b><p>可展开查看各次执行和交付结果。</p></div>
        <div><b>${cases} 类案例</b><p>同题重复执行只计一道独立题。</p></div>
        <div><b>${candidate} 条候选经验</b><p>等待人工审核。</p>
          <button type="button" data-prototype-test>整理新增证据</button></div>
      </div>`;
  }
  const tipsOnly=v=>!v.toolProof&&v.evidenceStatus!=='verified'&&v.configs&&!v.configs.some(c=>c.rankingRunIds?.length);
  function review(v){
    const state=v.withdrawn?'withdrawn':v.active?'active':v.status;
    const choices=['active','candidate','insufficient','withdrawn'];
    const origin=v.source==='tool-check'?'确定性规则归纳'+(v.activation==='manual'?' · 人工启用':''):
      v.activation==='manual'?'人工启用，未验证独立增益':v.evidenceStatus==='verified'?'实验验证':
      v.source==='model'?'AI 提议'+(v.curator?' · 请求模型 '+v.curator:''):'人工整理';
    const reason=v.paused||v.status==='conflict'?v.reason:
      v.withdrawn?'已撤回，后续推荐不再采用这条经验。原始证据和历史报告已保留。':
      v.status==='insufficient'&&!v.active?'当前证据不足，暂不影响推荐。'+(v.evidenceStatus==='insufficient'?v.reason:''):
      tipsOnly(v)?'缺少可用于比较的通过记录。仅供核对验收条件，不提高推荐顺位。':
      v.activation==='manual'?'仅在任务、版本和验收条件一致时调整同类候选的顺序。原始成绩不变。':v.reason;
    return `<section class="lib-review">
      <div class="lib-review-title"><strong>${text(origin)}</strong><span>涉及 ${v.independent} 道独立题</span></div>
      <p role="status">${text(reason)}</p>
      <div class="lib-buttons">${choices.map(k=>`<button type="button" data-decision="${k}" ${k===state?'aria-pressed="true" disabled':''}
        ${k==='active'&&!v.eligible?'disabled':''}>${text(k==='withdrawn'?'撤回':labels[k])}</button>`).join('')}</div>
      <form class="lib-confirm" hidden>
        <label><span data-explain></span><input name="reason" maxlength="500" placeholder="处理理由（可选）"></label>
        <div class="lib-buttons"><button type="button" data-act="cancel-decision">取消</button><button type="submit" class="lib-primary">确认</button></div>
      </form>
      ${v.history.length?`<details class="lib-log"><summary>处理历史（${v.history.length}）</summary>
        <ol>${v.history.slice().reverse().map(h=>`<li><time>${text(new Date(h.changedAt).toLocaleString('zh-CN'))}</time> ${text(labels[h.decision])}${h.reason?'　'+text(h.reason):''}</li>`).join('')}</ol></details>`:''}
    </section>`;
  }
  function askDecision(r,decision){
    const form=find('.lib-confirm');
    form.hidden=false;
    form.querySelector('[data-explain]').textContent=decision==='active'?
      (r.raw.evidenceStatus==='verified'?'恢复已验证经验，仅影响后续推荐。':tipsOnly(r.raw)?'本次启用仅提供验收提示，不提升顺位。':'人工启用后，仅影响符合场景和版本的新推荐，不计作实验验证。'):
      '改为「'+labels[decision]+'」后，不再影响后续推荐。原始成绩和历史报告保留。';
    form.querySelector('[type=submit]').textContent='确认'+(decision==='withdrawn'?'撤回':labels[decision]);
    form.onsubmit=e=>{e.preventDefault(); ui.unsupported();};
    form.elements.reason.focus();
  }
  function search(){
    clearTimeout(searchTimer);
    for(const f of controls)f.value.trim()&&f.value!=='default'?param.set(f.name,f.value.trim()):param.delete(f.name);
    param.delete('id');history.replaceState(null,'',path());
    filter();list.scrollTop=0;
  }
  function choose(r){
    if(!r)return;
    param.set('id',r.id);
    if(location.hash!==path(r.id))history.pushState(null,'',path(r.id));
    current=r;
    list.querySelector('[aria-current]')?.removeAttribute('aria-current');
    list.querySelector(`[data-row="${shown.indexOf(r)%pageSize}"]`)?.setAttribute('aria-current','page');
    present();
    if(matchMedia('(max-width:760px)').matches)detail.scrollIntoView({block:'start'});
  }
  input.oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(search,140)};
  for(const f of controls)if(f!==input)f.onchange=()=>search();
  root.onclick=async e=>{
    const b=e.target.closest('button,[data-row],.lib-scene');
    if(!b||b.disabled)return;
    const a=b.dataset.act,r=current;
    if(editing&&b.matches('.lib-scene,[data-row],[data-listpage],[data-act=new],[data-act=reset],[data-act=favoriteOnly]')){e.preventDefault();notify('请先保存或取消当前手记');return}
    try{
      if(b.hasAttribute('data-row')&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();choose(shown[listPage*pageSize+Number(b.dataset.row)])}
      if(b.dataset.listpage){listPage+=Number(b.dataset.listpage);drawList();list.scrollTop=0;choose(shown[listPage*pageSize])}
      if(b.dataset.tracepage){tracePages.set(r.id,(tracePages.get(r.id)||0)+Number(b.dataset.tracepage));drawTraces();find('[data-records]').scrollIntoView({block:'nearest'})}
      if(a==='reset'){reset();input.focus()}
      if(a==='filter'){extra.hidden=!extra.hidden;refreshControls()}
      if(a==='favoriteOnly'){param.has('fav')?param.delete('fav'):param.set('fav','1');search()}
      if(a==='star'){
        favorites.has(r.id)?favorites.delete(r.id):favorites.add(r.id);
        try{localStorage.setItem(shelf,JSON.stringify([...favorites]))}catch{notify('浏览器未允许保存收藏')}
        if(param.has('fav'))search();else{drawList();const now=favorites.has(r.id);b.setAttribute('aria-pressed',String(now));b.title=now?'取消收藏':'收藏条目';b.setAttribute('aria-label',b.title);refreshControls()}
      }
      if(a==='new'||a==='edit')editor(a==='edit'?r:null);
      if(a==='cancel'){present();detail.focus()};
      if(a==='delete')await saveNote({id:r.id,operation:'delete',version:r.raw.version});
      if(b.dataset.decision)askDecision(r,b.dataset.decision);
      if(a==='cancel-decision')find('.lib-confirm').hidden=true;
      if(a==='copy'||a==='link'){await navigator.clipboard.writeText(a==='copy'?plain(r):new URL(link(r.id),location.href).href);message(a==='copy'?'已复制正文':'已复制链接')}
    }catch(err){b.disabled=false;notify(err.message)}
  };
  function key(e){
    if(editing){
      if(e.key==='Escape'){e.preventDefault();present();detail.focus()}
      if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();find('form').requestSubmit()}
      return;
    }
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();input.focus();input.select();return}
    if(e.target===input){
      if(e.key==='Escape'){input.value='';search()}
      if(e.key==='ArrowDown'||e.key==='Enter'){e.preventDefault();search();list.querySelector('a')?.focus();if(e.key==='Enter'&&current)choose(current)}
    }else if(list.contains(e.target)){
      if(e.key==='Escape')input.focus();
      if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const el=e.key==='ArrowUp'?e.target.previousElementSibling||input:e.target.nextElementSibling;el?.focus()}
    }
  }
  rebuild();extra.hidden=!attrs.some(([k])=>param.has(k));filter();locate();
  if(param.has('id')&&matchMedia('(max-width:760px)').matches)detail.scrollIntoView({block:'start'});
  document.addEventListener('keydown',key);
  return ()=>{clearTimeout(searchTimer);clearTimeout(bannerTimer);document.removeEventListener('keydown',key)};
}
