const apiRoot = '/api/team/native-runs';
const modelProtocols = {'openai-chat':'chat','openai-responses':'responses',anthropic:'messages'};
const protocolNames = {chat:'Chat Completions',responses:'Responses',messages:'Messages'};
const aliases = {claude:['claude code'],codex:['codex cli'],opencode:['opencode'],
  hermes:['hermes','hermes agent'],dsh:['deepseek harness']};
const active = status => ['queued','running','stopping'].includes(status);
const post = data => ({method:'POST',body:JSON.stringify(data)});
const projectUrl = id => '#/tasks/lift?' + new URLSearchParams({project:id});

export function nativeId(name) {
  const text = (name || '').trim().toLowerCase();
  return Object.keys(aliases).find(id => aliases[id].includes(text));
}
export function toolkitDetails(toolkit,u) {
  if (!toolkit) return '<p class="subtle">附加工具包 · 无</p>';
  return '<div class="control-summary"><strong>平台提供的工具包 · '+u.esc(toolkit.name)+'</strong>'+
    '<p>'+u.esc(toolkit.usage)+'</p><small>文件 SHA-256 · <code>'+u.esc(toolkit.sha256)+'</code></small>'+
    '<p class="subtle">可在逐题原答和交付文件中核对框架是否实际采用了这个工具。</p></div>';
}
export function toolkitPicker(toolkits,u) {
  return '<div class="stack"><label class="field">给框架提供的工具包<select name="toolkit">'+
    '<option value="">无附加工具包</option>'+toolkits.map(k=>'<option value="'+u.esc(k.id)+'">'+u.esc(k.name)+
    '</option>').join('')+'</select></label><div data-toolkit-details aria-live="polite"></div></div>';
}
export function bindToolkitPicker(form,toolkits,u,previous) {
  const select=form.elements.toolkit, details=form.querySelector('[data-toolkit-details]');
  const matching=previous && toolkits.find(k=>k.id===previous.id && k.sha256===previous.sha256 && k.usage===previous.usage && k.name===previous.name);
  if (matching) select.value=matching.id;
  const selected=()=>toolkits.find(k=>k.id===select.value);
  function update() {
    const k=selected();
    details.innerHTML=k?toolkitDetails(k,u):'';
  }
  select.addEventListener('change',update);
  update();
  if (previous && !matching) {
    details.textContent='原配置中的工具包版本在本机不可用，请确认此次选择。';
  }
  return selected;
}
function publicInfo(root) {
  root.innerHTML = '<div class="page-head"><div><a class="back" href="#/tasks">← 评测任务</a><h1>本机原生框架</h1></div></div>' +
    '<section class="panel pad stack"><p>原生框架由团队工作台所在电脑执行。已在外部运行的工单可在这里回传原答或登记未交付。</p>' +
    '<div><a class="primary" href="#/tasks/external">回传外部结果</a></div></section>';
}
export async function mountNativeEditor(root,u,search) {
  if (u.publicDemo) return publicInfo(root);
  const projectId = search.get('liftProject');
  const [installed,allModels,allSets,p] = await Promise.all([u.api('/api/team/native-runners'),u.api('/api/team/models'),
    u.api('/api/team/datasets'),projectId ? u.api('/api/team/lift/'+encodeURIComponent(projectId)) : null]);
  const hermesProject = p?.session === 'persistent' && nativeId(p.harness)==='hermes';
  const teaching = hermesProject && search.get('memoryMode')==='teach';
  const loading = hermesProject && !teaching;
  const memoryState = p?.nativeMemory?.status;
  const runners = installed.runners;
  const toolkits = installed.toolkits || [];
  const models = allModels.filter(m=>m.enabled && !m.builtin && (!p || m.modelId === p.model));
  const sets = allSets.filter(d=>!d.archived && d.readyCount && (!p || (d.id===p.datasetId && d.version===p.datasetVersion)));
  const batches = p?.bindings.filter(b=>b.role==='baseline' && !p.bindings.some(v=>v.role==='variant' && v.batch===b.batch)).map(b=>b.batch) || [];
  const option = (value,label) => '<option value="'+u.esc(value)+'">'+u.esc(label)+'</option>';
  root.innerHTML = '<div class="page-head"><div><a class="back" href="'+(p?u.esc(projectUrl(p.id)):'#/tasks/new')+'">← '+(p?'生产对照项目':'组装并运行')+
    '</a><h1>'+(teaching?'首次教学 · Hermes':loading?'加载项目记忆运行 Hermes':'运行本机原生框架')+'</h1><p>'+
    (teaching?'将项目审核约定教给 Hermes，留存这次独立教学的写入回执。':loading?'用新会话读取已保存的项目记忆，再完成本批工单。':'框架在这台电脑读取工单和附件，运行结束后可在任务里查看原答和产物。')+'</p></div></div>' +
    '<form class="panel pad stack control-form" data-native><label class="field">任务名称<input required maxlength="160" name="name" value="'+
    u.esc(p?p.name+' · '+(teaching?'首次教学':p.harness):'')+'" placeholder="例如：体育裁剪 · 首轮"></label>'+
    '<div class="form-grid"><label class="field">本机执行框架<select required name="runner"'+(p?' disabled':'')+'>'+
    runners.map(r=>option(r.id,r.name+' · '+(r.available?'已就绪':'不可用'))).join('')+
    '</select></label><label class="field">执行模型<select required name="modelId">'+(models.length?'':option('','暂无匹配的已启用模型'))+
    models.map(m=>option(m.id,m.name+' · '+m.modelId+' · '+(protocolNames[modelProtocols[m.protocol]] || m.protocol))).join('')+
    '</select><small><a href="#/models">管理模型连接</a></small></label></div>'+
    '<label class="field"'+(teaching?' hidden':'')+'>工单及附件<select name="datasetId" required'+(p?' disabled':'')+'>'+(sets.length?'':option('','暂无可执行的评测集版本'))+
    sets.map(d=>option(d.id,d.name+' · '+d.version.slice(0,8)+' · '+d.readyCount+' 题')).join('')+
    '</select><small data-assets></small></label>'+
    (teaching?'':p?toolkitDetails(p.toolkit,u):toolkitPicker(toolkits,u))+
    (teaching?'<label class="field">教学简报<textarea name="teachingBrief" rows="4" required maxlength="4000" placeholder="填写需要沿用的审核约定"></textarea><small>只填项目规则，工单答案请留在评测集中。简报只用于这次教学。</small></label>':'')+
    '<div class="form-grid"><label class="field">任务时限（秒）<input type="number" name="timeoutSeconds" min="1" max="3600" step="1" value="240" required></label>'+
    (p && !teaching?'<label class="field">配对批次<select name="batch" required>'+(batches.length?'':option('','先登记待对照的裸模型任务'))+
    batches.map(b=>option(b,'批次 '+b)).join('')+'</select></label>':'')+'</div>'+
    '<div class="control-summary" aria-live="polite" data-condition></div><p role="alert" class="error"></p>'+
    '<div class="actions"><button type="submit" class="primary">'+(teaching?'启动首次教学':loading?'加载记忆并启动':'启动原生框架')+'</button> <a class="text-link" href="#/tasks">查看评测任务</a></div></form>';
  const form = root.querySelector('form'), f = form.elements, condition=form.querySelector('[data-condition]'), button=form.querySelector('button');
  const projectRunner = p && nativeId(p.harness);
  const selectedToolkit=p?()=>p.toolkit:bindToolkitPicker(form,toolkits,u);
  if (p) f.runner.value = projectRunner || '';
  else {
    const first = runners.find(r=>r.available && models.some(m=>r.protocols.includes(modelProtocols[m.protocol])));
    if (first) f.runner.value=first.id;
  }
  if (sets.some(d=>d.id===search.get('dataset'))) f.datasetId.value=search.get('dataset');
  const pickModel = () => {
    const runner = runners.find(r=>r.id===f.runner.value);
    const compatible = m=>runner?.protocols.includes(modelProtocols[m.protocol]);
    if (!models.some(m=>m.id===f.modelId.value && compatible(m))) {
      const next = models.find(compatible);
      if (next) f.modelId.value=next.id;
    }
  };
  pickModel();
  function update() {
    const runner=runners.find(r=>r.id===f.runner.value), model=models.find(m=>m.id===f.modelId.value), set=sets.find(d=>d.id===f.datasetId.value);
    const counts=Object.entries(set?.attachmentCounts || {});
    form.querySelector('[data-assets]').textContent=set ? counts.length ? counts.map(([type,n])=>type+' × '+n).join(' · ') : '本工单仅含文本。' : '';
    const reasons=[];
    if (!runner?.available) reasons.push(runner?.detail || '所选框架在本机不可用。');
    if (!teaching && p?.toolkit && !toolkits.some(k=>k.id===p.toolkit.id && k.sha256===p.toolkit.sha256 && k.usage===p.toolkit.usage && k.name===p.toolkit.name))
      reasons.push('冻结的工具包在本机不可用或版本已变，请恢复同一版本后启动。');
    if (!model) reasons.push('请先配置并启用匹配的模型连接。');
    else if (runner && !runner.protocols.includes(modelProtocols[model.protocol])) reasons.push('当前模型协议与所选框架不兼容。');
    if (!set) reasons.push('请先导入有可测题目的工单。');
    if (teaching && memoryState!=='empty') reasons.push(memoryState==='ready'?'本项目已有首次教学记录。':'请先回项目查看教学状态。');
    if (loading && memoryState!=='ready') reasons.push('先完成首次教学并取得写入回执。');
    if (p && !teaching && ((!hermesProject && p.session!=='fresh') || !projectRunner || !batches.length))
      reasons.push('本机对照需要匹配的框架和已登记、尚未配对的同批裸模型。');
    condition.innerHTML = '<strong>'+u.esc(runner?.name || '本机框架')+'</strong><p>支持协议 · '+u.esc(runner?.protocols.map(s=>protocolNames[s]||s).join(' / ') || '未提供')+
      '</p><p>'+u.esc(reasons.length ? reasons.join(' ') : '启动后将使用 '+model.modelId+' 的模型服务执行本单。')+'</p>';
    button.disabled=Boolean(reasons.length);
    return !reasons.length;
  }
  form.onchange = e => { if (e.target === f.runner) pickModel(); update(); };
  update();
  const key=crypto.randomUUID();
  form.onsubmit = async event => {
    event.preventDefault();
    if (!update() || !form.reportValidity()) return;
    const error=form.querySelector('[role=alert]');
    error.textContent=''; button.disabled=true;
    try {
      const run=await u.api(apiRoot,post({name:f.name.value.trim(),runner:f.runner.value,modelId:f.modelId.value,datasetId:f.datasetId.value,
        ...(!p && selectedToolkit()?{toolkit:selectedToolkit()}:{}),
        timeoutSeconds:Number(f.timeoutSeconds.value),requestId:key,...(p?{projectId:p.id}:{}),...(teaching?{memoryMode:'teach',teachingBrief:f.teachingBrief.value.trim()}:p?{batch:f.batch.value,...(loading?{memoryMode:'load'}:{})}:{})}));
      u.go('tasks/'+encodeURIComponent(run.id));
    } catch(e) { error.textContent=e.message; update(); }
  };
}

function scheduledHistory(r,u){
  const scans=r.scheduledObservations;
  if(!scans?.length) return r.observations?.length ? '<section class="panel pad"><h2>交付时间记录</h2><p>本次只保存交付数量的状态变更。没有可供核对的历史版本指纹。</p></section>' : '';
  const items=r.items||[],required=[...new Set(items.flatMap(i=>i.requiredFiles||[]))];
  const finalFiles=new Map((r.artifacts||[]).map(f=>[f.name,f.sha256]));
  const text={pending:'等待预定扫描',failed:'扫描失败，缺观测',ended:'任务已结束，未扫描',missed:'未完成扫描，缺观测'};
  const versions=(a,b)=>r.finalArchiveState!=='archived'?'终态版本待核对':!b?'终态未留存':a===b?'与终态同版':'与终态不同版';
  const rows=scans.map(p=>{
    const header=u.esc(p.seconds)+' 秒 · ';
    if(p.state!=='observed')return '<li>'+header+u.esc(text[p.state]||'缺观测')+
      (Number.isFinite(p.startedAfterMs)?'（于 '+u.esc(p.startedAfterMs/1000)+' 秒开始）':'')+'</li>';
    const answers=new Map(p.answers.map(a=>[a.sampleId,a])),files=new Map(p.files.map(f=>[f.name,f]));
    const capture=header+'实际扫描 '+u.esc(p.startedAfterMs/1000)+'–'+u.esc(p.observedAfterMs/1000)+' 秒';
    const list=items.map(i=>{
      const a=answers.get(i.sampleId);
      const empty=p.duplicateSamples?.includes(i.sampleId)?'题号重复，未取原答':p.answerFileState==='invalid'?'答卷文件未能解析':'当时未收到可读原答';
      const url=apiRoot+'/'+encodeURIComponent(r.id)+'/artifacts/'+encodeURIComponent(a?.sha256||'')+'?download=1';
      return '<li>'+u.esc(i.sampleId)+' · '+(a?'<a href="'+u.esc(url)+'">下载当时原答</a> · '+u.esc(versions(a.sha256,i.outputSha256))+
        ' · <code>'+u.esc(a.sha256)+'</code>':empty)+'</li>';
    }).join('');
    const outputs=required.map(name=>{
      const f=files.get(name);
      return '<li>'+u.esc(name)+' · '+(f?u.esc(versions(f.sha256,finalFiles.get(name)))+
        ' · <code>'+u.esc(f.sha256)+'</code>':'当时未读到合规的非空文件')+'</li>';
    }).join('');
    return '<li><details><summary>'+capture+' · 原答 '+answers.size+'/'+items.length+'，必交文件 '+files.size+'/'+required.length+
      '</summary><ul>'+list+outputs+'</ul></details></li>';
  }).join('');
  return '<section class="panel pad stack"><h2>预定时点与交付版本</h2><p>扫描起止按执行时钟记录。原答可回读，必交文件保存当时的内容指纹。终态交付文件可从下方下载。</p><ul>'+rows+'</ul></section>';
}
function artifactMarkup(a,runId,u) {
  const name = u.esc(a.name), bytes=Number.isFinite(a.bytes)?new Intl.NumberFormat('zh-CN').format(a.bytes)+' 字节':'';
  const url = URL.parse(a.url || '',location.origin);
  const allowed = url?.origin===location.origin && url.pathname.startsWith(apiRoot+'/'+encodeURIComponent(runId)+'/');
  const href = allowed ? u.esc(url.pathname+url.search) : '';
  const video=/\.(mp4|webm|mov)$/i.test(a.name);
  const img=/\.(jpg|jpeg|png|webp)$/i.test(a.name);
  const preview = href && video ? '<video class="media" controls preload="none" aria-label="'+name+'" src="'+href+'"></video>' :
    href && img ? '<details><summary>查看图片</summary><img class="media" loading="lazy" alt="'+name+'" src="'+href+'"></details>' : '';
  return '<li><strong>'+name+'</strong> · '+bytes+(href?' · <a class="text-link" download="'+name+'" href="'+href+'?download=1">下载文件</a>':'')+
    '<small>SHA-256 · '+u.esc(a.sha256)+'</small>'+preview+'</li>';
}

function memoryRecord(run,u) {
  if (!['teach','load'].includes(run.memoryMode)) return '';
  const receipt=run.memoryReceipt, teach=run.memoryMode==='teach';
  const linked=!teach && run.teachingRunId ? '<a class="text-link" href="#/tasks/'+encodeURIComponent(run.teachingRunId)+'">查看首次教学任务</a>' : '';
  const digest=teach?receipt?.writtenSha256:receipt?.loadedSha256;
  return '<section class="panel pad stack"><h2>项目记忆回执</h2><p>'+(teach?'首次教学会话':'加载项目记忆的新会话')+'</p>'+
    (receipt?.kind==='hermes-project-memory' ? '<dl><dt>Hermes 原生会话编号</dt><dd>'+u.esc(receipt.nativeSessionId || '未观察到')+'</dd>'+
    (teach?'<dt>原生记忆工具完成写入</dt><dd>'+(receipt.nativeMemoryToolCompleted?'已观察到':'未观察到')+'</dd>':'')+'<dt>'+
    (teach?'写入对象 SHA-256':'加载对象 SHA-256')+'</dt><dd>'+u.esc(digest || '未观察到')+'</dd><dt>会话结束状态</dt><dd>'+
    u.esc(({finished:'正常结束',interrupted:'已中断',reset:'已重置'})[receipt.status] || receipt.status)+'</dd></dl>':
    '<p class="subtle">尚无原生记忆事件回执。</p>')+linked+'</section>';
}

export async function mountNativeResult(root,u,id) {
  if (u.publicDemo) return publicInfo(root);
  const path=apiRoot+'/'+encodeURIComponent(id);
  let alive=true,timer,stage='',awaitingBinding=0;
  async function refresh() {
    const r=await u.api(path);
    if (!alive || !root.isConnected) return;
    const items=r.items||[], files=r.artifacts||[];
    const stamp=JSON.stringify([r.status,r.bindingStatus,r.processed,files.length,r.error,r.confirmedModel,r.memoryReceipt,items.map(i=>[i.status,i.score,i.observedAfterMs])]);
    if (stage!==stamp) {
      stage=stamp;
      const runner=r.model?.controlSettings?.runner || r.runner || r.model?.runner || '本机原生框架';
      const teaching = r.memoryMode==='teach';
      root.innerHTML='<div class="page-head"><div><a class="back" href="#/tasks">← 评测任务</a><h1>'+u.esc(r.name)+'</h1><p>'+
        u.esc([runner,r.model?.modelId,protocolNames[modelProtocols[r.model?.protocol]] || r.protocol || r.model?.protocol].filter(Boolean).join(' · '))+'</p></div><div class="actions">'+
        u.pill(r.status,r.status==='stopping'?'正在停止并归档':undefined)+(active(r.status)&&r.status!=='stopping'?'<button class="secondary" data-native-stop>停止任务</button>':'')+'</div></div>'+
        '<section class="panel pad stack"><h2>运行结果</h2><p>'+(teaching?'独立教学任务': '已判分 '+u.esc(r.scored ?? items.filter(i=>i.score!=null).length)+' / '+u.esc(r.total ?? items.length)+' 题')+
        (Number.isFinite(r.elapsedMs)?' · 实际耗时 '+(Math.round(r.elapsedMs/100)/10)+' 秒':'')+'</p>'+
        (typeof r.confirmedModel==='boolean'?'<p>模型回执 · '+(r.confirmedModel?'已核实模型身份':'模型身份待核实')+'</p>':'')+
        (r.error?'<p class="error">'+u.esc(r.error)+'</p>':'')+
        (r.projectId?'<p><a class="text-link" href="'+u.esc(projectUrl(r.projectId)+(r.bindingStatus==='failed'?'&'+new URLSearchParams({run:r.id,role:'variant',batch:r.batch}):''))+
          '">'+(r.bindingStatus==='bound'?'回到项目查看同批对照':r.bindingStatus==='failed'?'返回项目手动绑定':'返回生产对照项目')+'</a>'+
          (r.bindingError?' · '+u.esc(r.bindingError):'')+'</p>':'')+'<p class="error" role="alert"></p></section>'+
        (teaching?'':'<section class="panel pad stack"><h2>本次工具条件</h2>'+toolkitDetails(r.toolkit,u)+'</section>')+
        memoryRecord(r,u)+(teaching?'':scheduledHistory(r,u))+(teaching?'': '<section class="panel pad stack"><h2>交付文件 · '+files.length+'</h2>'+
        (r.missingFiles?.length?'<p>未收齐的文件 · '+r.missingFiles.map(u.esc).join('、')+'</p>':'')+
        (files.length?'<ul>'+files.map(a=>artifactMarkup(a,r.id,u)).join('')+'</ul>':'<p class="subtle">'+(active(r.status)?'任务结束后可在这里下载已归档的产物。':'本次没有归档文件。')+'</p>')+'</section>'+
        '<section class="panel pad stack"><h2>逐题原答</h2>'+items.map(i=>'<details><summary>'+u.esc(i.sampleId)+' · '+
          (i.deliveryOutcome==='no-delivery'?'未交付 · 未评分':Number.isFinite(i.score)?u.esc(i.score)+' 分':u.pill(i.status))+'</summary><p>'+u.esc(i.input || '')+'</p>'+
          '<small>'+(i.deliveryOutcome==='no-delivery'?'未交付原因':i.error?'错误原因':'原始回答')+'</small><pre class="run-prompt">'+
          u.esc(i.deliveryReason || i.error || (i.rawOutput ?? i.output) || (active(r.status)?'等待交付':'无原答'))+'</pre></details>').join('')+'</section>');
      const stop=root.querySelector('[data-native-stop]');
      if (stop) stop.onclick=async()=>{
        stop.disabled=true;
        try { await u.api(path+'/cancel',post({})); clearTimeout(timer); await refresh(); }
        catch(e){ const error=root.querySelector('[role=alert]'); if(error)error.textContent=e.message; stop.disabled=false; }
      };
    }
    if (active(r.status) || (r.projectId && r.memoryMode!=='teach' && (!r.bindingStatus || r.bindingStatus==='pending') && awaitingBinding++ < 10)) {
      clearTimeout(timer);
      timer=setTimeout(()=>refresh().catch(e=>u.notify(e.message)),1000);
    }
  }
  await refresh();
  return ()=>{alive=false;clearTimeout(timer);};
}
