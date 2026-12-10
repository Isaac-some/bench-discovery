const referenceLabels = {
  teachingRef:'首次教学的记录编号', teachingSessionId:'首次教学会话 ID',
  writeRef:'写入事件编号', writtenMemoryId:'写入的记忆对象 ID',
  loadRef:'加载事件编号', loadSessionId:'答题新会话 ID', loadedMemoryId:'加载的记忆对象 ID',
};
const firstTeaching = ['teachingRef','teachingSessionId','writeRef','writtenMemoryId'];
const fields = [...Object.keys(referenceLabels),'scope','interventions'];
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function firstRefs(project) {
  const result = {};
  for (const {memoryEvidence} of project.bindings || [])
    for (const key of firstTeaching) if (memoryEvidence?.[key]) result[key]=memoryEvidence[key];
  return result;
}

export function memoryEvidenceFields(project) {
  if (project.session !== 'persistent') return '';
  const previous = firstRefs(project);
  const inputs = Object.entries(referenceLabels).map(([key,label]) =>
    '<label class="field">' + label + '<input name="memory-' + key + '" maxlength="128" value="' +
    esc(previous[key]) + '"' + (previous[key] ? ' readonly' : '') + '></label>').join('');
  return '<fieldset data-memory-evidence class="run-components" disabled hidden><legend>本项目的原生记忆记录（选填）</legend>' +
    '<small>填写可在框架日志中回查的编号。保留教学、写入和加载事件之间的关联。请勿粘贴教学原文、地址或访问凭据。</small>' +
    '<div class="form-grid">' + inputs + '<label class="field">该会话加载的记忆范围<select name="memory-scope">' +
    '<option value="">未登记</option><option value="project-only">执行者申报仅加载本项目</option><option value="mixed">涉及其他项目</option></select></label>' +
    '<label class="field">答题期间人工提示或重新讲解次数<input type="number" min="0" step="1" name="memory-interventions" placeholder="未知可留空"></label></div></fieldset>';
}

export function readMemoryEvidence(form) {
  const part = form.querySelector('[data-memory-evidence]');
  if (!part || part.disabled) return null;
  const content = {};
  for (const key of fields) {
    const value = form.elements.namedItem('memory-' + key).value.trim();
    if (value !== '') content[key] = key === 'interventions' ? Number(value) : value;
  }
  return Object.keys(content).length ? content : null;
}

export function recordId(value) {
  // Opaque public-safe references only. Exclude paths, URLs, authentication tokens and free text.
  if (typeof value !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N}_.:-]{0,127}$/u.test(value) ||
      /(?:^(?:sk-|gh[pousr]_|github_pat_|glpat-|xox[baprs]-|AKIA|ASIA|AIza[0-9a-z_-]{35}|Bearer[:_-])|^eyJ[^.]+\.[^.]+\.|(?:token|secret|password|api[_-]?key|密钥|口令):)/i.test(value)) {
    throw Error('请填写非敏感的记录编号或 SHA-256，移除地址、正文与访问凭据。');
  }
  return value;
}

export function bindMemoryEvidence(project, context, input) {
  if (input == null) return null;
  if (context.role !== 'variant' || project.session !== 'persistent' || context.session !== 'persistent')
    throw Error('原生记忆记录需要绑定在本项目加载记忆的框架任务上。');
  if (typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(k=>!fields.includes(k)))
    throw Error('记忆记录包含无法保存的字段。');
  const result = {};
  for (const key of Object.keys(referenceLabels)) if (input[key] != null && input[key] !== '') result[key]=recordId(input[key]);
  if (input.scope != null && input.scope !== '') {
    if (!['project-only','mixed'].includes(input.scope)) throw Error('请选择该会话的记忆范围。');
    result.scope=input.scope;
  }
  if (input.interventions != null) {
    if (!Number.isSafeInteger(input.interventions) || input.interventions<0) throw Error('人工介入次数须为非负整数；未知请留空。');
    result.interventions=input.interventions;
  }
  if (!Object.keys(result).length) return null;
  const prior=firstRefs(project);
  for (const key of firstTeaching) {
    if (prior[key] && result[key] && prior[key]!==result[key]) throw Error('首次教学或写入记录与本项目已绑定的来源不一致。');
    if (prior[key]) result[key]=prior[key];
  }
  return {...result,projectId:project.id,source:'operator'};
}

export async function memoryConditionsDigest(run) {
  if(run?.source==='native' && run.inputSha256 && run.nativeControls){
    const input=JSON.stringify([run.inputSha256,run.nativeControls]);
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input));
    return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  }
  const setup=run?.model?.externalSetup;
  if (run?.source!=='external' || !setup || !['fresh','persistent'].includes(setup.settings?.session) ||
      !run.model.modelId || !run.controlVersion) return null;
  const keys=['harness','model','tool','step','parameter','prompt','environment','input','budget'];
  if (!keys.every(k=>typeof setup[k]==='string' && setup[k].trim())) return null;
  const settings=Object.entries(setup.settings).filter(([key])=>key!=='session').sort(([a],[b])=>a<b?-1:a>b?1:0);
  const value=JSON.stringify([run.controlVersion,run.model.modelId,...keys.map(k=>setup[k]),settings]);
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('');
}

export function memoryStatus(binding, projectId) {
  const e=binding.memoryEvidence;
  if (!e) return {ready:false,label:binding.sessionEvidence==='declared' && binding.memoryControlsSha256?'仅申报会话条件':'无记忆事件记录'};
  if (!['operator','platform'].includes(e.source) || e.projectId!==projectId) return {ready:false,label:'记录未关联本项目'};
  if (!Object.keys(referenceLabels).every(k=>e[k])) return {ready:false,label:'已登记部分记录编号'};
  if (e.teachingSessionId===e.loadSessionId) return {ready:false,label:'教学与答题使用同一会话'};
  if (e.writtenMemoryId!==e.loadedMemoryId) return {ready:false,label:'写入与加载对象不同'};
  if (e.writeRef===e.loadRef) return {ready:false,label:'写入与加载缺少各自的事件编号'};
  if (e.scope!=='project-only') return {ready:false,label:e.scope==='mixed'?'加载涉及其他项目':'加载范围未知'};
  if (e.interventions==null) return {ready:false,label:'人工介入次数未知'};
  if (e.interventions>0) return {ready:false,label:'答题期间有人工介入'};
  return {ready:true,label:e.source==='platform'?'平台已核对跨会话写入和加载的内容摘要':'已关联执行者提供的记录编号'};
}

export function memoryObservations(warm, coldProjects=[]) {
  if (warm.session!=='persistent') return [];
  const warmBindings=warm.bindings || [];
  const observations=[];
  for (const cold of coldProjects) {
    if (!cold || cold.id===warm.id || cold.session!=='fresh' || cold.model!==warm.model ||
        cold.harness!==warm.harness || cold.datasetId!==warm.datasetId || cold.datasetVersion!==warm.datasetVersion ||
        cold.passScore!==warm.passScore || !Array.isArray(cold.sampleIds) ||
        cold.sampleIds.length!==warm.sampleIds.length || !warm.sampleIds.every(id=>cold.sampleIds.includes(id))) continue;
    for (const w of warmBindings.filter(b=>b.role==='variant')) {
      const baseline=warmBindings.find(b=>b.role==='baseline' && b.batch===w.batch);
      const c=cold.bindings?.find(b=>b.role==='variant' && b.batch===w.batch);
      if (!baseline || !c || c.runId===w.runId || !cold.bindings.some(b=>b.role==='baseline' && b.batch===w.batch && b.runId===baseline.runId)) continue;
      const conditionMatch = Boolean(w.memoryControlsSha256 && w.memoryControlsSha256===c.memoryControlsSha256);
      const coldRows=new Map(c.units?.map(i=>[i.sampleId,i]));
      const warmRows=new Map(w.units?.map(i=>[i.sampleId,i]));
      const items=warm.sampleIds.map(sampleId=>{
        const before=coldRows.get(sampleId)?.score, after=warmRows.get(sampleId)?.score;
        const status=!Number.isFinite(before)||!Number.isFinite(after)?'unjudged':
          before>=warm.passScore?(after>=warm.passScore?'bothCorrect':'regressed'):(after>=warm.passScore?'corrected':'bothWrong');
        return {sampleId,before:before??null,after:after??null,status};
      });
      const paired=items.filter(i=>i.status!=='unjudged').length;
      const corrected=items.filter(i=>i.status==='corrected').length, regressed=items.filter(i=>i.status==='regressed').length;
      const status=memoryStatus(w,warm.id);
      const reason=!conditionMatch?'缺少一致的运行条件记录':!status.ready?status.label:!paired?'两端尚无可配对分数':null;
      observations.push({coldId:cold.id,coldName:cold.name,batch:w.batch,baselineId:baseline.runId,coldRunId:c.runId,
        warmRunId:w.runId,items,paired,corrected,regressed,reason,net:reason || !paired ? null : (corrected-regressed)/paired});
    }
  }
  return observations;
}

export function memoryEvidenceLines(binding,projectId) {
  const e=binding.memoryEvidence;
  if (!e) return [memoryStatus(binding,projectId).label];
  return [memoryStatus(binding,projectId).label,
    ...Object.entries(referenceLabels).filter(([k])=>e[k]).map(([k,label])=>label+' · '+e[k]),
    '加载范围 · '+({ 'project-only':e.source==='platform'?'仅加载该项目已教学的文件':'执行者申报仅本项目',mixed:'涉及其他项目' }[e.scope] || '未登记'),
    '人工介入 · '+(e.interventions==null?'未记录':e.interventions+' 次')];
}
