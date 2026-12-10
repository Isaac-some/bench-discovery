import {liftTimelineEvidence,compareLiftTimeline} from './team-lift-timeline.js';
import {bindMemoryEvidence} from './team-lift-memory.js';
// Both team and static workspaces freeze one dataset version and one base model.
function requireValue(ok, message) {
  if (!ok) throw Error(message);
}
function field(value, name, max = 200) {
  requireValue(typeof value === 'string' && value.trim() && value.trim().length <= max, '请填写有效的' + name);
  return value.trim();
}
const finite = n => typeof n === 'number' && Number.isFinite(n);
const scenarioFields = ['monthlyVolume','laborHourly','manualMinutes','reviewMinutes','frameworkUnitCost','developmentCost','maintenanceMonthly','customMinutes','customUnitCost','months'];
function scenarioOf(input) {
  if (!input) return null;
  requireValue(['USD','CNY'].includes(input.currency),'请注明场景测算币种');
  const result = {currency:input.currency};
  for (const key of scenarioFields) {
    const n=input[key];
    result[key] = n === '' || n == null ? null : n;
    requireValue(result[key]===null || finite(n) && n>=0 && (key!=='months' || n>0),'场景测算参数无效');
  }
  return result;
}
export function modelLiftScenario(input) {
  const s=scenarioOf(input) || {};
  const has=(...keys)=>keys.every(k=>finite(s[k]));
  const unit=(mins,fees)=>has('laborHourly',mins,fees) ? s.laborHourly*s[mins]/60+s[fees] : null;
  const framework=unit('reviewMinutes','frameworkUnitCost'), custom=unit('customMinutes','customUnitCost');
  const fixed=has('developmentCost','maintenanceMonthly','months') ? s.developmentCost/s.months+s.maintenanceMonthly : null;
  return {
    manualMonthly:has('monthlyVolume','laborHourly','manualMinutes') ? s.monthlyVolume*s.laborHourly*s.manualMinutes/60 : null,
    frameworkMonthly:finite(framework)&&has('monthlyVolume') ? framework*s.monthlyVolume : null,
    customMonthly:finite(custom)&&finite(fixed)&&has('monthlyVolume') ? custom*s.monthlyVolume+fixed : null,
    breakEvenVolume:finite(framework)&&finite(custom)&&finite(fixed)&&framework>custom ? Math.ceil(fixed/(framework-custom)) : null,
  };
}
export function prepareLiftPlan(spec, dataset) {
  requireValue(dataset && spec.datasetId===dataset.id && typeof dataset.version==='string' && dataset.version,'请选择已有的确切题集版本');
  const sampleIds = (dataset.samples || []).filter(s=>dataset.archived || s.ready && s.goldStatus==='confirmed').map(s=>s.id);
  requireValue(sampleIds.length>0 && new Set(sampleIds).size===sampleIds.length,'评测集缺少可配对的独立题目');
  requireValue(['fresh','persistent'].includes(spec.session),'请选择独立冷启动或持久会话');
  const passScore=spec.passScore??100;
  if(spec.toolkit)requireValue(/^[a-z][a-z0-9-]{0,63}$/.test(spec.toolkit.id) && /^[a-f0-9]{64}$/.test(spec.toolkit.sha256) &&
    typeof spec.toolkit.name==='string' && spec.toolkit.name.trim() && typeof spec.toolkit.usage==='string' && spec.toolkit.usage.trim(),'登记的工具版本无效');
  requireValue(finite(passScore)&&passScore>=0&&passScore<=100,'达标线必须在 0 至 100 分之间');
  const times=spec.observationSeconds ?? [];
  requireValue(Array.isArray(times) && times.every(t=>finite(t) && t>=0 &&
    Number.isSafeInteger(Math.round(t*1000)) && Math.round(t*1000)/1000===t),
    '预定观察时刻须填从执行开始计算的非负秒数，最多三位小数。');
  requireValue(new Set(times).size===times.length,'预定观察时刻不能重复。');
  return {name:field(spec.name,'项目名'),datasetId:dataset.id,datasetVersion:dataset.version,datasetName:dataset.name,
    model:field(spec.model,'模型 ID'),harness:field(spec.harness,'执行框架'),session:spec.session,passScore,
    ...(spec.toolkit?{toolkit:{id:spec.toolkit.id,name:spec.toolkit.name,sha256:spec.toolkit.sha256,usage:spec.toolkit.usage}}:{}),
    observationSeconds:[...times].sort((a,b)=>a-b),
    notes:spec.notes ? field(spec.notes,'说明',2000) : '',sampleIds,scenario:scenarioOf(spec.scenario)};
}
export function liftPreflight(spec, dataset) {
  const plan = prepareLiftPlan(spec,dataset);
  const warnings = [];
  if (dataset.archived) warnings.push('归档题集仅可绑定同版本留档，当前题面没有可用于直跑的本地判分材料。');
  if (plan.session === 'persistent') warnings.push('持久记忆的实际读写须另有证据，申报的会话状态只作记录。');
  return {ok:true,plan,warnings};
}
function execution(run) {
  if(run.source==='native') return {model:run.model?.modelId,harness:run.model?.controlSettings?.runner,bare:false,source:'native'};
  if (run.kind==='harness-evaluation')
    return {model:run.harnessModel,harness:run.harness,bare:false,source:'archive'};
  if (run.source==='direct') {
    const runner=run.model?.controlSettings?.runner;
    return {model:run.model?.modelId,harness:runner || '',bare:['团队执行器 v1','浏览器执行器 v1'].includes(runner),source:'direct'};
  }
  if (run.source==='external') {
    const setup=run.model?.externalSetup;
    const harness=setup?.harness?.trim() || '';
    return {model:setup?.model,harness,bare:/^(direct|裸模型|直连|模型直连|裸模型直连)$/iu.test(harness),source:'external'};
  }
  return {model:null,harness:null,bare:false,source:'unknown'};
}
const normalized = s => String(s||'').trim().toLowerCase().replace(/^hermes agent$/,'hermes');
const sameRunner = (a,b) => normalized(a)===normalized(b) ||
  [a,b].every(v=>/^opencode(?: 1\.19\.6)?$/i.test(String(v)));
function ordered(value) {
  if(Array.isArray(value)) return value.map(ordered);
  if(!value || typeof value!=='object') return value;
  return Object.fromEntries(Object.keys(value).sort().map(key=>[key,ordered(value[key])]));
}
function controlRecord(run,id) {
  const settings=run.model?.controlSettings;
  if(id.source!=='direct' || !settings?.runner || !settings.endpoint || !settings.protocol || !settings.model ||
      !settings.sampling || !Array.isArray(settings.inputs) || !Object.hasOwn(settings,'videoInput') || !run.controlVersion) return null;
  const {runner,...regulated}=settings;
  return JSON.stringify(ordered({adapter:run.controlVersion,settings:{...regulated,prompt:settings.prompt??''}}));
}
function runUnits(plan,run,identity) {
  if(identity.source==='archive') return [{sampleId:run.caseId,score:run.score,verified:run.confirmedModel===true,
    input:null,rule:null,tokens:run.unknownReceiptIds?.length ? null : run.knownTokens}];
  const rows=run.items || [];
  return rows.map(item=>{
    requireValue(item.datasetId===plan.datasetId,'任务含其他题集');
    const score=finite(item.score)&&['passed','failed'].includes(item.status) ? item.score : null;
    const trace=item.runnerTrace;
    const verified=identity.source==='direct' && item.reportedModel===plan.model && typeof item.sentInput==='string' &&
      (identity.bare || trace?.runner===identity.harness && trace.reportedModel===plan.model &&
        trace.streamComplete===true && trace.requests===1 && trace.tools===0 && Boolean(trace.binarySha256));
    if (item.reportedModel) requireValue(item.reportedModel===plan.model,'回执模型与冻结模型不同');
    const tokens=item.usage?.total_tokens ?? item.usage?.totalTokens;
    const delivery = item.deliveryOutcome === 'no-delivery'
      ? {deliveryOutcome:item.deliveryOutcome,deliveryReason:item.deliveryReason} : {};
    const frameKey=JSON.stringify(item.providedImageInputs?.map(a=>[a.assetId,a.sha256]) ?? item.frameDigests ?? []);
    return {sampleId:item.sampleId,score,verified,...delivery,input:item.sentInput??null,rule:item.rule??null,frameKey,tokens:finite(tokens)?tokens:null};
  });
}
export function attachLiftRun(project, meta, run, memoryControlsSha256=null) {
  requireValue(run && run.id===meta.runId && ['completed','partial','failed','cancelled'].includes(run.status),'请选择已结束的真实任务');
  const role=meta.role,batch=field(meta.batch,'批次',80);
  requireValue(['baseline','variant'].includes(role),'对照条件无效');
  const bindings=project.bindings || [];
  requireValue(!bindings.some(b=>b.batch===batch&&b.role===role || b.runId===run.id),'同一条件或运行已登记');
  const base=bindings.find(b=>b.batch===batch&&b.role==='baseline');
  requireValue(role==='baseline'||base,'请先登记该批次的裸模型基线');
  const ds=run.datasets || [];
  requireValue(ds.length===1 && ds[0].id===project.datasetId && ds[0].version===project.datasetVersion,'运行的题集或冻结版本不符');
  const id=execution(run);
  requireValue(id.model===project.model,'运行模型与冻结的确切模型 ID 不符');
  requireValue(role==='baseline'?id.bare:!id.bare && sameRunner(id.harness,project.harness),'运行框架与该条件不符');
  const setup=run.model?.externalSetup;
  const declaredInput=id.source==='external' ? {prompt:setup.prompt,input:setup.input} : null;
  if (base?.declaredInput && declaredInput)
    requireValue(base.declaredInput.prompt===declaredInput.prompt && base.declaredInput.input===declaredInput.input,
      '两次外部回传登记的任务提示词或输入处理不同');
  if (base && run.controlPlan?.baselineRunId)
    requireValue(run.controlPlan.baselineRunId===base.runId,'该变体登记的基线任务与本批次基线不同');
  const units=runUnits(project,run,id);
  requireValue(units.length===project.sampleIds.length && new Set(units.map(u=>u.sampleId)).size===units.length &&
    units.every(u=>project.sampleIds.includes(u.sampleId)),'运行未覆盖同一组题目');
  if(base) {
    const prior=new Map(base.units.map(u=>[u.sampleId,u]));
    for(const u of units){
      const b=prior.get(u.sampleId);
      requireValue(!(u.input!=null&&b.input!=null&&u.input!==b.input || u.rule&&b.rule&&u.rule!==b.rule),'两组实际输入或判分规则不同');
    }
  }
  const cost=meta.costUsd??null;
  requireValue(cost===null || finite(cost)&&cost>=0,'费用须为非负美元数');
  const source=cost===null ? null : field(meta.costSource,'费用依据',400);
  const progress=liftTimelineEvidence(run,meta.checkpoints,project);
  const elapsed=progress.timeline.wallSeconds===null ? null : progress.timeline.wallSeconds*1000;
  const session=role==='baseline'?'fresh':project.session;
  const claimed=run.model?.externalSetup?.settings?.session;
  if(claimed) requireValue(claimed===session,'回传的会话条件与冻结约定不符');
  if(id.source==='direct' || id.source==='archive')
    requireValue(session==='fresh','该运行采用独立冷启动，无法作为持久会话证据');
  if(id.source==='native'){
    requireValue(run.memoryMode!=='teach' && session===(run.session||'fresh'),'原生运行与冻结的会话条件不符');
    requireValue(session==='fresh' || run.projectId===project.id,'记忆记录属于其他项目');
    requireValue(run.toolkit?.sha256===project.toolkit?.sha256,'工具与项目冻结版本不符');
    requireValue(meta.memoryEvidence==null,'本机记忆事件从执行器自动归集');
  }
  const memoryEvidence=bindMemoryEvidence(project,{role,batch,session,runId:run.id,source:id.source,claimedSession:claimed},
    id.source==='native'?run.memoryEvidence:meta.memoryEvidence);
  if(memoryEvidence && id.source==='native')memoryEvidence.source='platform';
  const binding={role,batch,runId:run.id,model:id.model,harness:id.harness,session,memoryControlsSha256,...progress,
    ...(declaredInput ? {declaredInput} : {}),...(memoryEvidence ? {memoryEvidence} : {}),
    sessionEvidence:id.source==='external'?(claimed?'declared':'unreported'):'recorded',source:id.source,controls:controlRecord(run,id),
    verified:units.every(u=>u.verified) && session!=='persistent',units,elapsedMs:finite(elapsed)?elapsed:null,
    timingEvidence:finite(elapsed)?'observed':'unknown',
    costUsd:cost,costSource:source,costEvidence:cost===null?'unknown':'declared'};
  return {...project,bindings:[...bindings,binding]};
}
// Older imports stored the SQLite aggregation's zero without an underlying time measurement.
export function restoreLiftProject(project) {
  const staleExternal=b=>b.source==='external' && b.elapsedMs===0 && !b.timingEvidence;
  const legacySum=b=>b.source==='direct' && !b.timeline && finite(b.elapsedMs);
  if(!project?.bindings?.some(b=>staleExternal(b) || legacySum(b))) return project;
  return {...project,bindings:project.bindings.map(b=>{
    if(legacySum(b)) return {...b,itemDurationTotalMs:b.elapsedMs,elapsedMs:null,timingEvidence:'unknown'};
    return staleExternal(b)?{...b,elapsedMs:null,timingEvidence:'unknown'}:b;
  })};
}
export function compareLift(project) {
  project=restoreLiftProject(project);
  const counts={corrected:0,regressed:0,bothCorrect:0,bothWrong:0,unjudged:0};
  const bindings=project.bindings||[], batches=[...new Set(bindings.map(b=>b.batch))],items=[];
  let verifiedPaired=0,verifiedNet=0;
  for(const batch of batches){
    const sides=['baseline','variant'].map(role=>bindings.find(b=>b.role===role&&b.batch===batch));
    const maps=sides.map(s=>new Map((s?.units||[]).map(u=>[u.sampleId,u])));
    for(const sampleId of project.sampleIds){
      const [b,v]=maps.map(m=>m.get(sampleId));
      let status='unjudged';
      if(finite(b?.score)&&finite(v?.score)){
        const before=b.score>=project.passScore,after=v.score>=project.passScore;
        status=before?(after?'bothCorrect':'regressed'):(after?'corrected':'bothWrong');
      }
      const verified=Boolean(status!=='unjudged'&&b.verified&&v.verified&&b.input!=null&&b.input===v.input&&
        b.frameKey===v.frameKey && sides[0].controls!=null && sides[0].controls===sides[1].controls && sides[1]?.session!=='persistent');
      if(verified){verifiedPaired++;verifiedNet+=Number(status==='corrected')-Number(status==='regressed');}
      counts[status]++;
      items.push({batch,sampleId,baselineScore:b?.score??null,variantScore:v?.score??null,status,verified});
    }
  }
  const paired=items.length-counts.unjudged;
  const sum=(role,field)=>{
    const s=bindings.filter(b=>b.role===role);
    return s.length && s.every(b=>finite(b[field])) ? s.reduce((n,b)=>n+b[field],0) : null;
  };
  return {counts,paired,timeline:compareLiftTimeline(project),expected:items.length,netLift:paired?(counts.corrected-counts.regressed)/paired:null,
    items,verifiedPaired,verifiedNetLift:verifiedPaired?verifiedNet/verifiedPaired:null,
    cost:{baselineUsd:sum('baseline','costUsd'),variantUsd:sum('variant','costUsd')},
    timing:{baselineMs:sum('baseline','elapsedMs'),variantMs:sum('variant','elapsedMs')}};
}
