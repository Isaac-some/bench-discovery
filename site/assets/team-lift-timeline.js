import {recordId} from './team-lift-memory.js';
// A checkpoint is evidence at its own time. Missing observations on the other side remain unknown.
const statuses = new Set(['no-delivery','partial','delivered','accepted']);
const archiveStatus = {absent:'no-delivery',partial:'partial',delivered:'delivered',qualified:'accepted',objective_pass:'delivered'};
const nonnegative = n => Number.isFinite(n) && n>=0;
const timeOrNull = n => nonnegative(n) ? n : null;
function requireValue(ok,message) { if (!ok) throw Error(message); }

function externalCheckpoints(points) {
  let prior=-1;
  return points.map(p=>{
    requireValue(p && typeof p==='object' && !Array.isArray(p) && Object.keys(p).every(k=>['seconds','status','ref'].includes(k)),
      '外部时间观察只接受秒数、交付状态和证据编号');
    const ms=Math.round(p.seconds*1000);
    requireValue(nonnegative(p.seconds) && Number.isSafeInteger(ms) && ms/1000===p.seconds && p.seconds>prior,
      '观察秒数须严格递增，同一秒点只能登记一次，精度为毫秒');
    requireValue(statuses.has(p.status),'交付观察状态无效');
    const ref=recordId(p.ref);
    prior=p.seconds;
    return {seconds:p.seconds,status:p.status,ref,source:'declared'};
  });
}

function scheduledPoint(scan,run,threshold){
  const point={seconds:scan.seconds,scanState:scan.state,source:'platform',ref:run.id,
    startedSeconds:Number.isFinite(scan.startedAfterMs)?scan.startedAfterMs/1000:null,
    observedSeconds:Number.isFinite(scan.observedAfterMs)?scan.observedAfterMs/1000:null};
  if(scan.state!=='observed')return {...point,status:null};
  const answers=scan.answers||[],files=scan.files||[];
  const required=new Set(run.items.flatMap(i=>i.requiredFiles||[])),names=new Set(files.map(f=>f.name));
  const graded=answers.filter(a=>Number.isFinite(a.score));
  const full=answers.length===run.total && run.total>0;
  const allFiles=[...required].every(f=>names.has(f));
  return {...point,status:full && allFiles?'delivered':answers.length||files.length?'partial':'no-delivery',
    totalItems:run.total,deliveredItems:answers.length,gradedItems:graded.length,passedItems:graded.filter(a=>a.score>=threshold).length,
    requiredFiles:required.size,observedFiles:files.length,
    ...(graded.length===run.total && run.total>0?{score:graded.reduce((sum,a)=>sum+a.score,0)/run.total,sampleIds:graded.map(a=>a.sampleId)}:{})};
}

function platformCheckpoints(run,plan,timeline) {
  const items=run.items || [];
  const returned=item=>typeof item.output==='string' && item.output.trim().length>0;
  const events=items.filter(item=>nonnegative(item.observedAfterMs)).sort((a,b)=>a.observedAfterMs-b.observedAfterMs);
  const completeMs=timeOrNull(run.elapsedMs);
  if (!items.length || !events.length && completeMs===null || items.some(item=>returned(item) && !nonnegative(item.observedAfterMs))) return [];
  const lastEvent=events.at(-1)?.observedAfterMs ?? 0;
  // On interruption there may be no end-of-execution stamp. Only earlier, observed time can be covered.
  const endMs=completeMs===null ? lastEvent : Math.max(completeMs,lastEvent);
  const seconds=new Set(events.map(e=>e.observedAfterMs/1000));
  for(const t of plan.observationSeconds || []) if(nonnegative(t) && t<=endMs/1000) seconds.add(t);
  const threshold=Number.isFinite(plan.passScore)?plan.passScore:100;
  const scoredIds=[];
  let offset=0, delivered=0,passed=0,scoreSum=0;
  return [...seconds].sort((a,b)=>a-b).map(t=>{
    while(offset<events.length && events[offset].observedAfterMs/1000<=t) {
      const item=events[offset++];
      if(!returned(item)) continue;
      delivered++;
      timeline.firstArtifactSeconds ??= item.observedAfterMs/1000;
      if(['passed','failed'].includes(item.status) && Number.isFinite(item.score)) {
        scoredIds.push(item.sampleId);
        scoreSum+=item.score;
        if(item.score>=threshold) passed++;
      }
    }
    const allScored=scoredIds.length===items.length;
    const allPassed=allScored && passed===items.length;
    if(allPassed) timeline.firstPlatformPassSeconds ??= t;
    return {seconds:t,source:'platform',ref:run.id,status:delivered===0?'no-delivery':delivered===items.length?'delivered':'partial',
      totalItems:items.length,deliveredItems:delivered,gradedItems:scoredIds.length,passedItems:passed,platformAllPassed:allPassed,
      ...(allScored?{score:scoreSum/items.length,sampleIds:[...scoredIds]}:{})};
  });
}

export function liftTimelineEvidence(run, manual, plan={}) {
  requireValue(manual===undefined || Array.isArray(manual),'分时观察须为数组');
  const notes=manual || [];
  const archived=run.kind==='harness-evaluation';
  const external=run.source==='external' && !archived;
  requireValue(external || !notes.length,'原生运行时间线来自执行记录，不接受事后手填');
  const source=archived?'archive':external?(notes.length?'declared':'unknown'):run.source==='direct'?'platform':'unknown';
  const timeline={source,firstArtifactSeconds:null,firstQualifiedSeconds:null,firstPlatformPassSeconds:null,
    firstObservedArtifactSeconds:null,firstObservedQualifiedSeconds:null,wallSeconds:null,clockBasis:'unknown'};
  if(run.source==='native'){
    timeline.source='platform';
    timeline.wallSeconds=nonnegative(run.elapsedMs)?run.elapsedMs/1000:null;
    timeline.clockBasis=timeline.wallSeconds===null?'unknown':'native-execution';
    const events=run.observations||[];
    const end=timeline.wallSeconds;
    const scans=new Map((run.scheduledObservations||[]).map(s=>[s.seconds,s]));
    const seenFiles=[...events.filter(e=>e.files>0).map(e=>e.observedAfterMs),
      ...[...scans.values()].filter(s=>s.state==='observed' && s.files?.length).map(s=>s.observedAfterMs)].filter(nonnegative);
    timeline.firstObservedArtifactSeconds=seenFiles.length?seenFiles.reduce((a,b)=>Math.min(a,b))/1000:null;
    const seconds=new Set([...events.map(e=>e.observedAfterMs/1000),...scans.keys()]);
    for(const t of plan.observationSeconds||[])if(end!==null && t<=end)seconds.add(t);
    const checkpoints=[];
    let pos=0,last=null;
    for(const t of [...seconds].sort((a,b)=>a-b)){
      while(pos<events.length && events[pos].observedAfterMs/1000<=t)last=events[pos++];
      const scan=scans.get(t);
      if(scan){
        const point=scheduledPoint(scan,run,Number.isFinite(plan.passScore)?plan.passScore:100);
        checkpoints.push(point);
        continue;
      }
      if(!last)continue;
      const full=last.delivered===run.total;
      checkpoints.push({source:'platform',ref:run.id,seconds:t,observedSeconds:last.observedAfterMs/1000,legacyChange:true,
        status:full&&!last.missingRequired?'delivered':last.files||last.delivered?'partial':'no-delivery',
        totalItems:run.total,deliveredItems:last.delivered,gradedItems:last.delivered,passedItems:last.passed,
        afterEnd:end!==null && t>end,
        ...(full?{score:100*last.passed/run.total,sampleIds:run.items.map(i=>i.sampleId)}:{})});
    }
    return {timeline,checkpoints};
  }
  if(archived) {
    timeline.firstArtifactSeconds=timeOrNull(run.firstArtifactSeconds);
    timeline.firstQualifiedSeconds=timeOrNull(run.firstQualifiedSeconds);
    timeline.wallSeconds=timeOrNull(run.elapsedSeconds);
    if(timeline.wallSeconds!==null) timeline.clockBasis='native-execution';
    const checkpoints=(run.checkpoints||[]).filter(p=>nonnegative(p.seconds)&&Object.hasOwn(archiveStatus,p.state)).map(p=>({
      seconds:p.seconds,status:archiveStatus[p.state],ref:run.sourceSha256 || run.id,source:'archive',
      objectivePass:p.state==='objective_pass',afterEnd:timeline.wallSeconds!==null && p.seconds>timeline.wallSeconds,
      ...(Number.isFinite(p.score)?{score:p.score,sampleIds:[run.caseId]}:{}),
      ...(p.files ? {files:{...p.files}} : {}),
    }));
    return {checkpoints,timeline};
  }
  if(external) {
    const checkpoints=externalCheckpoints(notes);
    timeline.firstObservedArtifactSeconds=checkpoints.find(p=>p.status!=='no-delivery')?.seconds??null;
    timeline.firstObservedQualifiedSeconds=checkpoints.find(p=>p.status==='accepted')?.seconds??null;
    return {checkpoints,timeline};
  }
  if(run.source==='direct') {
    if(nonnegative(run.elapsedMs)) {
      timeline.wallSeconds=run.elapsedMs/1000;
      timeline.clockBasis='platform-execution';
    }
    return {checkpoints:platformCheckpoints(run,plan,timeline),timeline};
  }
  return {checkpoints:[],timeline};
}

function comparableBindings(a,b,ids) {
  if(!a || a.source!==b?.source) return false;
  if(a.source==='archive') return true; // Archived runs already matched the same version of the case.
  if(a.source!=='direct' || !a.controls || a.controls!==b.controls) return false;
  const byId=rows=>new Map((rows || []).map(row=>[row.sampleId,row]));
  const left=byId(a.units),right=byId(b.units);
  return ids.every(id=>{
    const x=left.get(id),y=right.get(id);
    return typeof x?.input==='string' && x.input===y?.input && Boolean(x.rule) && x.rule===y.rule &&
      typeof x.frameKey==='string' && x.frameKey===y.frameKey;
  });
}

export function compareLiftTimeline(project) {
  const batches=new Map();
  for(const b of project.bindings || []) {
    if(!batches.has(b.batch)) batches.set(b.batch,{});
    batches.get(b.batch)[b.role]={binding:b,points:new Map((b.checkpoints || []).map(c=>[c.seconds,c]))};
  }
  const planned=new Set(project.observationSeconds || []);
  const rows=[];
  const expected=project.sampleIds || [];
  const sameScope=point=>Number.isFinite(point?.score) && point.sampleIds?.length===expected.length &&
    expected.length>0 && expected.every(id=>point.sampleIds.includes(id));
  for(const [batch,sides] of batches) {
    const seconds=new Set([...planned,...(sides.baseline?.points.keys()||[]),...(sides.variant?.points.keys()||[])]);
    const compatible=comparableBindings(sides.baseline?.binding,sides.variant?.binding,expected);
    for(const t of [...seconds].sort((a,b)=>a-b)) {
      const baseline=sides.baseline?.points.get(t)??null,variant=sides.variant?.points.get(t)??null;
      const sameClock=!(baseline?.scanState || variant?.scanState) ||
        (baseline?.observedSeconds??t)===(variant?.observedSeconds??t);
      const paired=compatible && sameClock && sameScope(baseline)&&sameScope(variant);
      rows.push({batch,seconds:t,planned:planned.has(t),baseline,variant,expectedItems:expected.length,
        scoredPairs:paired?expected.length:0,deltaScore:paired?variant.score-baseline.score:null});
    }
  }
  return rows;
}
