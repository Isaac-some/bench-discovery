import { controlVersion, externalControls, prepareExternalPlan, checkControlPlan, compareControlRun, inputMismatch } from './team-control.js';
import { sampleBrowserVideo } from './browser-frames.js';
import { arithmeticAnswer } from './demo-arithmetic.js';
import { scoreTeamAnswer } from './team-score.js';
import { targetUrl, checkAsset, directAttachments, recordProvidedImage, requestFor, readOutput, videoInputConfig, browserExecutionVersion, recordedBrowserVersion, controlledModelSettings } from './team-model-protocols.js';

const remoteProtocols = new Set(['openai-chat','openai-responses','anthropic','gemini']);

const builtin = {
  id: 'builtin:arithmetic',
  name: '本地算术基线',
  modelId: 'arithmetic-rules-v1',
  protocol: 'offline',
  inputs: ['text'],
  enabled: true,
  builtin: true,
};
const keys = new Map();
const active = new Map();
const channel =
  typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('bench-public-evaluation-stop-v1')
    : null;
if (channel) channel.onmessage = ({ data }) => active.get(data)?.abort();
const now = () => new Date().toISOString();
const rules = new Set(['json', 'numeric', 'exact', 'sequence', 'choice', 'ocr-text']);

function text(value, label, limit = 200) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > limit)
    throw Error(label + '需填写 1–' + limit + ' 个字符。');
  return value.trim();
}
function modelUrl(raw) {
  const url = URL.parse(raw);
  const local = ['127.0.0.1', 'localhost', '[::1]'];
  if (
    !url ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !(url.protocol === 'https:' || (url.protocol === 'http:' && local.includes(url.hostname)))
  )
    throw Error('请输入 HTTPS 服务地址；本机接口可使用 HTTP。密钥请填在单独的输入框。');
  return url.href.replace(/\/+$/, '');
}
function keyFor(model) {
  const entry = keys.get(model.id);
  return entry && entry.baseUrl === model.baseUrl && entry.protocol === model.protocol ? entry.key : '';
}
function confirmDestination(model, destination) {
  if (destination !== model.baseUrl) throw Error('请核对模型服务地址并确认发送。');
}
function base64(bytes) {
  if (bytes.toBase64) return bytes.toBase64();
  const chunks = [];
  // Each chunk is a multiple of 3 bytes so only the last can contain base64 padding.
  for (let i = 0; i < bytes.length; i += 24576)
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(i, i+24576))));
  return chunks.join('');
}
async function partsFor(row, model, store, signal) {
  const parts = [{ text: row.sentInput }];
  let size = 0;
  if (model.videoInput?.mode==='provided-images') row.providedImageInputs=[];
  for (const asset of directAttachments(row.attachments,model,row.sampleId)) {
    const mime = checkAsset(asset, model);
    const { blob } = await store.get('assets', asset.id) || {};
    if (!blob || blob.type.split(';')[0].toLowerCase() !== mime)
      throw Error('找不到此题的附件或格式不匹配。');
    size += blob.size;
    if (size > 70 * 1024 * 1024) throw Error('本题附件超过内联请求容量，请使用较短片段。');
    const bytes=new Uint8Array(await blob.arrayBuffer());
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    const sha256=Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('');
    (row.rawAssetDigests ||= []).push(sha256);
    if (row.providedImageInputs) recordProvidedImage(row,asset,bytes,sha256);
    if (mime.startsWith('video/') && model.videoInput?.mode === 'frames') {
      const frames = await sampleBrowserVideo(blob,model.videoInput.count,signal);
      (row.frameInputs ||= []).push({assetId:asset.id,seconds:frames.map(f => f.time)});
      const fingerprints = [];
      for (const frame of frames) {
        const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(frame.data)));
        fingerprints.push(Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join(''));
      }
      (row.frameDigests ||= []).push(fingerprints);
      for (const f of frames) parts.push({text:'视频帧 · ' + f.time.toFixed(3) + ' 秒'},{mime:'image/jpeg',data:f.data});
    } else if (mime.startsWith('text/') || mime === 'application/json') parts.push({text:await blob.text()});
    else parts.push({mime,data:base64(bytes)});
  }
  return parts;
}
async function predict(model, apiKey, parts, signal) {
  if (model.builtin) return {output:arithmeticAnswer(parts[0].text)};
  const path = targetUrl(model.baseUrl,model.protocol,model.modelId);
  const { headers, body } = requestFor(model, parts, apiKey);
  if (model.protocol === 'anthropic') {
    headers['anthropic-dangerous-direct-browser-access'] = 'true';
    body.max_tokens = 256;
  } else if (model.protocol === 'gemini') body.generationConfig = {maxOutputTokens:256};
  else if (model.protocol === 'openai-responses') body.max_output_tokens = 256;
  else body.max_tokens = 256;
  let res;
  try {
    res = await fetch(path, {
      method:'POST', headers, credentials:'omit', redirect:'error', referrerPolicy:'no-referrer',
      signal:AbortSignal.any([signal, AbortSignal.timeout(45000)]), body:JSON.stringify(body),
    });
  } catch {
    throw Error(signal.aborted ? '已停止任务。' : '浏览器无法读取服务响应，请检查跨域访问（CORS）、服务地址和网络。');
  }
  if (!res.ok) {
    await res.body?.cancel();
    throw Error('模型服务返回 HTTP ' + res.status + '，请检查浏览器访问权限、模型配置及额度。');
  }
  return readOutput(model.protocol,await res.json());
}
async function getModel(id, store) {
  const m = id === builtin.id ? builtin : await store.get('models', id);
  if (!m) throw Error('找不到模型配置。');
  return m;
}
async function models(id, action, options, data, store) {
  if (!id && options.method !== 'POST')
    return [builtin, ...(await store.list('models')).map((m) => ({ ...m, keyConfigured: !!keyFor(m) }))];
  const old = id ? await getModel(id, store) : null;
  if (action === 'check' && options.method === 'POST') {
    if (!old.enabled) throw Error('模型已停用。');
    if (!old.builtin) confirmDestination(old, data.destination);
    const started = performance.now();
    await predict(old, keyFor(old), [{text: old.builtin ? '2 + 2' : 'Reply with OK.'}], new AbortController().signal);
    return { ok: true, latencyMs: Math.round(performance.now() - started) };
  }
  if (options.method !== 'POST' || action || old?.builtin) throw Error('此模型操作不可用。');
  if (!remoteProtocols.has(data.protocol)) throw Error('模型协议无效。');
  const record = {
    id: id || crypto.randomUUID(),
    name: text(data.name, '显示名称', 160),
    modelId: text(data.modelId, '模型 ID', 250),
    baseUrl: modelUrl(data.baseUrl),
    protocol: data.protocol,
    enabled: data.enabled !== false,
    inputs: ['text', ...(data.inputs?.includes('image') ? ['image'] : []),
      ...(data.protocol === 'gemini' && data.inputs?.includes('video') ? ['video'] : [])],
    updatedAt: now(),
  };
  targetUrl(record.baseUrl, record.protocol, record.modelId);
  const key = (data.apiKey || '').trim();
  if (key.length > 4096 || /[\r\n]/.test(key)) throw Error('密钥格式无效。');
  await store.put('models', record);
  if (key) keys.set(record.id, { baseUrl: record.baseUrl, protocol: record.protocol, key });
  else if (old?.baseUrl !== record.baseUrl || old?.protocol !== record.protocol) keys.delete(record.id);
  return { ...record, keyConfigured: !!keyFor(record) };
}

function finish(run, status) {
  run.status = status;
  run.finishedAt = now();
  for (const row of run.items)
    if (row.status === 'queued') {
      row.status = 'cancelled';
      row.error = '此次任务已停止，未执行此题。';
    }
}
function scoreRow(run, row, output) {
  row.output = output;
  row.score = scoreTeamAnswer(row.rule, row.expected, output);
  row.status = row.score === 100 ? 'passed' : 'failed';
  run.processed++;
  run.scored++;
  if (row.score === 100) run.passed++;
  run.failed = run.scored - run.passed;
  run.score = (run.passed * 100) / run.scored;
}
function failRow(run, row, message) {
  row.status = 'error';
  row.error = message;
  run.errors++;
  run.processed++;
}
async function execute(run, controller, apiKey, store) {
  const executionStart = performance.now();
  const baseline = run.controlPlan ? await store.get('runs',run.controlPlan.baselineRunId) : null;
  for (const [i, row] of run.items.entries()) {
    if (controller.signal.aborted) break;
    const start = performance.now();
    try {
      // Standard answers, categories and filenames stay in browser storage.
      const parts = await partsFor(row,run.model,store,controller.signal);
      if (baseline) {
        const issue = inputMismatch(baseline.items[i],row,run.controlPlan.variable);
        if (issue) throw Error(issue);
      }
      controller.signal.throwIfAborted();
      const result = await predict(run.model, apiKey, parts, controller.signal);
      if (controller.signal.aborted) break;
      if (result.reportedModel) row.reportedModel = result.reportedModel;
      scoreRow(run, row, result.output);
    } catch (error) {
      if (controller.signal.aborted) break;
      failRow(run, row, error.message);
      // Stop a remote batch at the first service failure. There are no automatic paid retries.
      if (!run.model.builtin) break;
    } finally {
      const observedAt = performance.now();
      row.durationMs = Math.round(observedAt - start);
      if (['passed','failed','error'].includes(row.status)) row.observedAfterMs = Math.ceil(observedAt - executionStart);
    }
    if (!run.model.builtin || (i + 1) % 32 === 0) {
      await store.put('runs', run);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  finish(
    run,
    controller.signal.aborted ? 'cancelled' : run.errors ? (run.scored ? 'partial' : 'failed') : 'completed',
  );
  run.elapsedMs = Math.ceil(performance.now() - executionStart);
  await store.put('runs', run);
}

function lockRun(id, fn) {
  const locks = globalThis.navigator?.locks;
  // Modern browsers keep an executing tab's lock until its work completes or the tab closes.
  return locks
    ? locks.request('bench-demo-run:' + id, { ifAvailable: true }, (lock) => fn(!!lock))
    : fn(!active.has(id));
}
async function readableRun(run, store) {
  if (!run) throw Error('找不到此评测任务。');
  if (run.status !== 'running' || active.has(run.id)) return run;
  return lockRun(run.id, async (free) => {
    if (!free) return run;
    const latest = await store.get('runs', run.id);
    if (latest?.status === 'running') {
      finish(latest, 'cancelled');
      await store.put('runs', latest);
    }
    return latest;
  });
}
async function visibleRun(run) {
  if (!run.model) return run;
  const {baseUrl,apiKey,...model} = run.model;
  if (run.source === 'direct') model.evaluationVersion = await recordedBrowserVersion(run);
  return {...run,model};
}
function publicSummary(run) {
  const { items, ...summary } = run;
  return visibleRun(summary);
}
async function snapshot(ids, model, store) {
  if (!Array.isArray(ids) || !ids.length) throw Error('请选择评测集。');
  const datasets = [],
    items = [];
  for (const id of new Set(ids)) {
    const set = await store.get('datasets', id);
    if (!set) throw Error('评测集已不存在。');
    const eligible = set.samples.filter((s) => s.ready && s.goldStatus === 'confirmed');
    if (!eligible.length) throw Error('该评测集没有可测样本：' + set.name);
    datasets.push({
      id,
      name: set.name,
      version: set.version,
      count: eligible.length,
      skipped: set.samples.length - eligible.length,
    });
    for (const s of eligible) {
      if (!rules.has(s.rule)) throw Error('包含未支持的评分规则。');
      if (model?.builtin && s.attachments?.length)
        throw Error('本地算术基线仅支持文本题。带附件的题目可选择支持该格式的访客模型，或回传外部结果。');
      if (model) for (const asset of directAttachments(s.attachments || [],model,s.id)) checkAsset(asset,model);
      items.push({
        datasetId: id,
        sampleId: s.id,
        capabilityId: s.capabilityId,
        category: s.category,
        rule: s.rule,
        expected: s.expected,
        input: s.input,
        answerFormat: s.answerFormat || '',
        sentInput: model?.builtin
          ? s.input
          : model
            ? [s.input, s.answerFormat].filter(Boolean).join('\n\n')
            : null,
        attachments: s.attachments || [],
        status: 'queued',
      });
    }
  }
  return { datasets, items };
}
function gradeImport(run, outputs) {
  if (!Array.isArray(outputs) || outputs.length !== run.total)
    throw Error('回传结果必须覆盖全部可测题目，每题一条。');
  const map = new Map();
  for (const entry of outputs) {
    if (entry?.outcome === 'no-delivery') {
      if (Object.hasOwn(entry,'output')) throw Error('未交付的题目不能同时回传原答。');
      if (typeof entry.reason !== 'string' || !entry.reason.trim() || entry.reason.trim().length > 500)
        throw Error('请填写未交付原因（1–500 字）。');
    } else if (!entry || Object.hasOwn(entry,'outcome') || Object.hasOwn(entry,'reason') ||
      typeof entry.output !== 'string' || !entry.output.trim() || new TextEncoder().encode(entry.output).length > 512 * 1024)
      throw Error('外部原始回答为空或过大。');
    const key = JSON.stringify([entry.datasetId,entry.sampleId]);
    if (map.has(key)) throw Error('外部逐题结果包含重复题目。');
    map.set(key,entry);
  }
  for (const row of run.items) {
    const entry = map.get(JSON.stringify([row.datasetId,row.sampleId]));
    if (!entry) throw Error('外部输出的评测集版本或题目 ID 与已选题目不符。');
    if (entry.outcome === 'no-delivery') {
      row.deliveryOutcome = entry.outcome;
      row.deliveryReason = entry.reason.trim();
      row.output = null;
      row.score = null;
      failRow(run,row,row.deliveryReason);
    } else scoreRow(run,row,entry.output);
  }
  finish(run, run.errors === 0 ? 'completed' : run.scored === 0 ? 'failed' : 'partial');
}
async function start(data, external, store) {
  const requestId = data.draftId || data.requestId || crypto.randomUUID();
  if (typeof requestId !== 'string' || !/^[a-zA-Z0-9_-]{1,160}$/.test(requestId))
    throw Error('任务请求编号无效。');
  const id = 'run-' + requestId;
  // Publishing a saved draft twice returns its first run, including across simultaneous tabs.
  return new Promise((resolve, reject) => {
    lockRun(id, async (free) => {
      const stored = await store.get('runs', id);
      if (stored) return resolve(publicSummary(stored));
      if (!free) throw Error('任务正在发布，请稍后查看任务列表。');
      if (data.draftId && !(await store.get('drafts', data.draftId))) throw Error('找不到要发布的草稿。');
      const name = text(data.name, '任务名称');
      if (external && data.solutionDetails != null && (typeof data.solutionDetails !== 'string' || data.solutionDetails.length > 1200))
        throw Error('方案组成说明最多 1200 字。');
      const model = external
        ? {
            name: text(data.solutionName, '方案名称'),
            modelId: text(data.solutionVersion, '方案版本'),
            ...(data.solutionDetails?.trim() ? {composition:data.solutionDetails.trim()} : {}),
            protocol: 'external',
          }
        : {...await getModel(data.modelId, store), videoInput:videoInputConfig(data.videoInput)};
      if (external && data.externalSetup != null) {
        model.externalSetup = externalControls(data.externalSetup);
        if (model.composition) throw Error('使用结构化运行配置时请将组成说明移入对应字段。');
      }
      if (!external && !model.enabled) throw Error('该执行模型已停用。');
      if (!external && !model.builtin) confirmDestination(model, data.destination);
      const selection = data.selectionId ? await store.get('selections', data.selectionId) : null;
      if (data.selectionId && !selection) throw Error('找不到关联的候选方案。');
      const { datasets, items } = await snapshot(data.datasetIds, external ? null : model, store);
      if (!external) {
        if (!items.some(row => row.attachments.some(a => a.mime?.startsWith('video/')))) {
          if (model.videoInput.mode === 'frames') throw Error('抽帧仅适用于含视频附件的评测集。');
          if (model.videoInput.mode === 'provided-images') throw Error('使用视频代理图仅适用于含视频附件的评测集。');
          delete model.videoInput;
        }
        if (!model.builtin) {
          model.evaluationVersion = await browserExecutionVersion(model);
          if (!model.evaluationVersion) throw Error('无法确定该模型配置的测评版本。');
          model.identityVersion = 1;
          model.controlSettings = await controlledModelSettings(model,'浏览器执行器 v1');
        }
      }
      if (!external && !model.builtin) {
        const mimeCounts = {};
        for (const row of items) for (const asset of directAttachments(row.attachments,model,row.sampleId))
          mimeCounts[asset.mime] = (mimeCounts[asset.mime] || 0) + 1;
        if (Object.entries(mimeCounts).some(([mime,n]) => data.attachmentCounts?.[mime] !== n))
          throw Error('附件数量已变更，请重新核对发送内容。');
      }
      const run = {
        id,
        requestId,
        ...(external || !model.builtin ? {controlVersion} : {}),
        name,
        model,
        modelId: model.id || model.modelId,
        datasets,
        items,
        selection,
        selectionId: selection?.id || null,
        source: external ? 'external' : model.builtin ? 'offline' : 'direct',
        status: 'running',
        evidenceStatus: 'browser',
        createdAt: now(),
        finishedAt: null,
        total: items.length,
        errors: 0,
        scored: 0,
        processed: 0,
        passed: 0,
        failed: 0,
        score: null,
      };
      if (data.controlPlan != null) {
        const ref = data.controlPlan;
        if (typeof ref?.baselineRunId !== 'string') throw Error('请选择基线任务。');
        const base = await store.get('runs',ref.baselineRunId);
        const registered = typeof ref.planId === 'string' ? await store.get('controlPlans',ref.planId) : null;
        run.controlPlan = checkControlPlan(base,run,ref,registered);
      }
      if (external) gradeImport(run, data.outputs);
      await store.put('runs', run);
      if (data.draftId) await store.remove('drafts', data.draftId);
      resolve(publicSummary(run));
      if (external) return;
      const controller = new AbortController();
      active.set(id, controller);
      try {
        await execute(run, controller, keyFor(model), store);
      } finally {
        active.delete(id);
      }
    }).catch(reject);
  });
}
export async function demoRuns(url, options = {}, store) {
  const [, section, id, action] = url.pathname
    .replace(/^\/api\/team\//, '/')
    .split('/')
    .map(decodeURIComponent);
  const data = options.body ? JSON.parse(options.body) : {};
  if (section === 'models') return models(id, action, options, data, store);
  if (section === 'drafts') {
    if (options.method !== 'POST') return store.list('drafts');
    if (data.id && !(await store.get('drafts', data.id))) throw Error('草稿已发布，请刷新。');
    const draft = {
      id: data.id || crypto.randomUUID(),
      name: text(data.name, '任务名称'),
      datasetIds: data.datasetIds || [],
      modelId: data.modelId || '',
      videoInput: data.videoInput,
      selectionId: data.selectionId || '',
      updatedAt: now(),
    };
    await store.put('drafts', draft);
    return draft;
  }
  if (section !== 'runs') throw Error('找不到评测接口。');
  if (id === 'control-plans') {
    if (options.method === 'POST' && !action) {
      if (typeof data.baselineRunId !== 'string') throw Error('请选择基线任务。');
      const base = await store.get('runs',data.baselineRunId);
      const form = prepareExternalPlan(base,data.variable,data.value);
      const entry = {...form,id:crypto.randomUUID(),createdAt:now()};
      await store.put('controlPlans',entry);
      return entry;
    }
    if (!options.method || options.method === 'GET') {
      if (!action) return store.list('controlPlans');
      const entry = await store.get('controlPlans',action);
      if (!entry) throw Error('实验登记不存在。');
      return entry;
    }
    throw Error('实验登记不支持此操作。');
  }
  if (options.method === 'POST' && (!id || id === 'external')) return start(data, id === 'external', store);
  if (!id) {
    const runs = await Promise.all(
      (await store.list('runs')).map(async (r) => publicSummary(await readableRun(r, store))),
    );
    return runs.sort((a,b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }
  const run = await readableRun(await store.get('runs', id), store);
  if (options.method === 'POST' && action === 'cancel' && run.status === 'running') {
    active.get(id)?.abort();
    channel?.postMessage(id);
  }
  const view = await visibleRun(run);
  if (run.controlPlan)
    view.control = compareControlRun(await store.get('runs',run.controlPlan.baselineRunId),run);
  return view;
}
