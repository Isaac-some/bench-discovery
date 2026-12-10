// The recording format identifies the scorer and request adapter used by both arms.
// Bump it when their semantics change. Old runs can still be opened independently.
export const controlVersion = 1;
export const externalFields = ['harness','model','tool','step','parameter','prompt','environment','input','budget'];

function cleanValue(value) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 400)
    throw Error('实验设置每项须填写 1–400 字；未使用可填“无”。');
  if (/(?:bearer\s+\S+|\bsk-[\w-]{12,}|(?:api[_-]?key|password|secret|密钥|口令)\s*[:=：]\s*\S)/i.test(value))
    throw Error('实验设置只记录运行条件，请移除凭据。');
  return value.trim();
}
export function externalControls(input) {
  if (input == null) return null;
  if (typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(key => !externalFields.includes(key) && key !== 'settings'))
    throw Error('外部执行配置格式无效。');
  const result = Object.fromEntries(externalFields.map(key => [key,cleanValue(input[key])]));
  const settings = input.settings ?? {};
  if (!settings || typeof settings !== 'object' || Array.isArray(settings) || Object.keys(settings).length > 40)
    throw Error('具名设置最多 40 项，每项须为一个值。');
  result.settings = {};
  for (const key of Object.keys(settings).sort()) {
    if (!/^[a-zA-Z][a-zA-Z0-9._-]{0,95}$/.test(key) ||
        /(?:__proto__|constructor|prototype|password|secret|(?:access|auth|refresh)[._-]?token|^token$|api[_-]?key)/i.test(key))
      throw Error('设置名称须是普通的步骤或参数名，例如 tracker.window，请勿记录凭据。');
    result.settings[key] = cleanValue(settings[key]);
  }
  return result;
}
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const rowKey = row => JSON.stringify([row.datasetId,row.sampleId]);
const hasScore = row => ['passed','failed'].includes(row.status) && [0,100].includes(row.score) && typeof row.output === 'string';
export function directPrompt(value) {
  if (value == null) return '';
  if (typeof value !== 'string' || value.trim().length > 2000)
    throw Error('运行提示词须为不超过 2000 字的文本。');
  return value.trim();
}
export function directInput(prompt, question, answerFormat) {
  return [prompt,question,answerFormat].filter(Boolean).join('\n\n');
}
function promptEvidenceMatches(run) {
  const prompt = run.model.prompt ?? '';
  return prompt === (run.model.controlSettings?.prompt ?? '') &&
    run.items.every(row => row.sentInput === directInput(prompt,row.input,row.answerFormat));
}
function settingsOf(run) {
  if (run.source !== 'external') {
    const recorded = run.model.controlSettings;
    if (recorded?.runner === '团队执行器 v1') return {...recorded,prompt:recorded.prompt ?? ''};
    return recorded;
  }
  const setup = run.model.externalSetup;
  if (!setup) return null;
  return Object.fromEntries([
    ...externalFields.map(k=>[k,setup[k]]),
    ...Object.entries(setup.settings ?? {}).map(([k,v])=>['settings.'+k,v]),
  ]);
}
function checkBaseline(run) {
  if (!run || run.controlVersion !== controlVersion || !settingsOf(run) || run.status !== 'completed' ||
      !run.items?.length || !run.items.every(hasScore)) throw Error('基线需要使用当前实验配置完整跑完全部题目。');
}
function canVary(run,key) {
  if (run.source === 'external') return Object.hasOwn(settingsOf(run),key);
  return run.source === 'direct' && (key === 'model' || (key === 'runner' && ['团队执行器 v1','OpenCode 1.19.6'].includes(run.model.controlSettings?.runner)) || (key === 'videoInput' && run.model.videoInput) ||
    (key === 'prompt' && ['团队执行器 v1','OpenCode 1.19.6'].includes(run.model.controlSettings?.runner)));
}
export function prepareExternalPlan(baseline, variable, value) {
  checkBaseline(baseline);
  if (baseline.source !== 'external' || !canVary(baseline,variable)) throw Error('请从外部基线选择一个已登记的可变项。');
  const externalSetup = externalControls(baseline.model.externalSetup);
  const next = cleanValue(value);
  if (settingsOf(baseline)[variable] === next) throw Error('实验变体的值必须不同于基线。');
  if (variable.startsWith('settings.')) externalSetup.settings[variable.slice(9)] = next;
  else externalSetup[variable] = next;
  return {baselineRunId:baseline.id,variable,value:next,externalSetup};
}
function questions(run) {
  // Compare the actual question and answer instructions separately from the separately frozen prefix.
  const prefix = run.source === 'direct' && run.model.prompt ? run.model.prompt+'\n\n' : '';
  return run.items.map(row=>[
    row.datasetId,row.sampleId,row.input,row.answerFormat ?? '',
    prefix && row.sentInput?.startsWith(prefix) ? row.sentInput.slice(prefix.length) : row.sentInput ?? null,
    row.expected,row.rule,
    row.capabilityId ?? null,row.dictionaryVersion ?? null,
    (row.attachments || []).map(a=>[a.id,a.mime]),
  ]);
}
function compareConfiguration(base, variant) {
  const a=settingsOf(base), b=settingsOf(variant);
  const keys=new Set([...Object.keys(a),...Object.keys(b)]);
  const changed=[...keys].filter(key=>!same(a[key],b[key]));
  const packs = run => run.datasets.map(d=>[d.id,d.version,d.count,d.skipped]);
  if (!same(packs(base),packs(variant))) changed.push('dataset');
  if (!same(questions(base),questions(variant))) changed.push('questions');
  return changed;
}
export function checkControlPlan(base, variant, request, registered) {
  checkBaseline(base);
  const variable=request?.variable;
  if (request?.baselineRunId !== base.id || typeof variable !== 'string' ||
      base.source !== variant.source || !canVary(base,variable) || !settingsOf(variant))
    throw Error('执行方式和可变项须对应基线，外部任务须填写结构化运行配置。');
  if (base.source === 'direct' && variable === 'prompt' && base.model.id !== variant.model.id)
    throw Error('只改提示词的实验必须保持同一模型配置。');
  if (base.source === 'direct' && variable === 'runner' && (base.model.id!==variant.model.id || !promptEvidenceMatches(base) || !promptEvidenceMatches(variant)))
    throw Error('执行框架对照须保持相同注册模型、任务提示词和实际题面。');
  if (base.source === 'direct' && variable === 'prompt' && (!promptEvidenceMatches(base) || !promptEvidenceMatches(variant)))
    throw Error('实际发送文本无法与冻结的提示词、题面和答题格式对应。');
  if (base.source === 'external' && (!registered || !request.planId || registered.id !== request.planId ||
      registered.baselineRunId !== base.id || registered.variable !== variable ||
      !same(externalControls(variant.model.externalSetup),registered.externalSetup)))
    throw Error('回传配置与事前登记不符。连带改动请另建普通任务。');
  const changed=compareConfiguration(base,variant);
  if (changed.length !== 1 || changed[0] !== variable) {
    const details=changed.join('、') || '没有变化';
    throw Error('单变量实验未满足固定条件（'+details+'）。连带改动请另建普通任务。');
  }
  return {baselineRunId:base.id,variable,...(registered ? {planId:registered.id,registeredAt:registered.createdAt}: {})};
}
export function compareControlRun(base, run) {
  const {baselineRunId,variable}=run.controlPlan;
  const result={baselineRunId,variable,status:'insufficient',changed:[],missing:[],pairs:[],deltaPoints:null};
  if (!base || !settingsOf(base) || !settingsOf(run)) {
    result.missing.push('未找到基线运行快照'); return result;
  }
  result.changed=compareConfiguration(base,run);
  result.before=settingsOf(base)[variable];
  result.after=settingsOf(run)[variable];
  const index=new Map(base.items.map(row=>[rowKey(row),row]));
  let paired=0, delta=0;
  for (const row of run.items) {
    const prior=index.get(rowKey(row));
    if (!prior) continue;
    if (prior && hasScore(prior) && hasScore(row)) {
      paired++;
      delta+=row.score-prior.score;
    }
    result.pairs.push({datasetId:row.datasetId,sampleId:row.sampleId,baselineOutput:prior.output,
      variantOutput:row.output ?? null,baselineScore:prior.score,variantScore:row.score ?? null});
    if (run.source === 'direct' && hasScore(row)) {
      const issue = inputMismatch(prior,row,variable);
      if (issue) result.missing.push(row.sampleId+'：'+issue);
    }
  }
  if (['running','queued'].includes(run.status)) { result.status='pending'; return result; }
  if (run.source === 'direct') {
    if (variable === 'prompt' && (!promptEvidenceMatches(base) || !promptEvidenceMatches(run)))
      result.missing.push('实际发送文本与提示词实验快照不符');
    const observed = side => [...new Set(side.items.map(row => row.reportedModel).filter(Boolean))];
    const baseline = observed(base), variant = observed(run);
    result.reportedModels = {baseline, variant};
    result.modelCoverageIncomplete = [...base.items,...run.items].some(row => hasScore(row) && !row.reportedModel);
    if (variable === 'prompt' && result.modelCoverageIncomplete)
      result.missing.push('模型回报缺失，无法核实提示词实验两侧使用了同一模型');
    if (variable === 'runner' && result.modelCoverageIncomplete)
      result.missing.push('模型回报缺失，无法核实执行框架实验两侧使用了同一模型');
    if (baseline.length > 1 || variant.length > 1) {
      result.missing.push('同一组内服务回报了多个模型，无法归因到一个固定配置');
    } else if (baseline.length && variant.length) {
      if (variable === 'model' && baseline[0] === variant[0])
        result.missing.push('两组请求了不同模型，但服务回报的模型相同');
      if (variable !== 'model' && baseline[0] !== variant[0])
        result.missing.push('服务回报的模型发生变化，超出了登记的变项');
    }
  }
  if (run.status !== 'completed' || paired !== base.items.length || paired !== run.items.length)
    result.missing.push('部分题目没有两侧的完整原答与得分');
  if (result.changed.length !== 1 || result.changed[0] !== variable)
    result.missing.push('除被测项外，运行配置还存在差异');
  if (!result.missing.length) {
    result.status=run.source === 'external' ? 'declared' : 'verified';
    result.deltaPoints=delta/paired;
  }
  return result;
}

// Compare observations, never the tested step's output or the provider response.
export function inputMismatch(base, variant, variable) {
  if (!base?.attachments?.length) return '';
  if (base.providedImageInputs || variant.providedImageInputs) {
    const images = row => row.providedImageInputs?.map(a=>[a.assetId,a.sha256]) ??
      row.attachments.flatMap((a,i)=>a.mime?.split(';')[0].toLowerCase()==='image/jpeg'?[[a.id,row.rawAssetDigests?.[i]]]:[]);
    if (!same(images(base),images(variant))) return '工单代理图内容与基线不符';
    if (variable === 'videoInput' || base.providedImageInputs && variant.providedImageInputs) return '';
    return '视频输入方式与基线不符';
  }
  if (!base.rawAssetDigests || !same(base.rawAssetDigests,variant.rawAssetDigests))
    return '原始附件内容与基线不符';
  if (variable !== 'videoInput' && (!same(base.frameInputs || [],variant.frameInputs || []) ||
      !same(base.frameDigests || [],variant.frameDigests || []))) return '实际输入模型的视频帧与基线不符';
  return '';
}
