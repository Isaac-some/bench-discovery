import { arithmeticAnswer } from './demo-arithmetic.js';
import { scoreTeamAnswer } from './team-score.js';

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
const rules = new Set(['numeric', 'exact', 'sequence', 'choice']);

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
  return entry && entry.baseUrl === model.baseUrl ? entry.key : '';
}
function confirmDestination(model, destination) {
  if (destination !== model.baseUrl) throw Error('请核对模型服务地址并确认发送。');
}
async function predict(model, apiKey, input, signal) {
  if (model.builtin) return arithmeticAnswer(input);
  const address = modelUrl(model.baseUrl);
  const path = address.endsWith('/chat/completions')
    ? address
    : address + (new URL(address).pathname === '/' ? '/v1' : '') + '/chat/completions';
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = 'Bearer ' + apiKey;
  let res;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers,
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]),
      body: JSON.stringify({
        model: model.modelId,
        messages: [{ role: 'user', content: input }],
        max_tokens: 256,
      }),
    });
  } catch {
    throw Error(signal.aborted ? '已停止任务。' : '连接中断或超时，请确认服务允许浏览器跨域访问。');
  }
  if (!res.ok) {
    await res.body?.cancel();
    throw Error('模型服务返回 HTTP ' + res.status + '，请检查配置及额度。');
  }
  const value = (await res.json()).choices?.[0]?.message?.content;
  if (typeof value !== 'string' || !value.trim()) throw Error('模型响应缺少文字回答。');
  return value;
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
    await predict(old, keyFor(old), old.builtin ? '2 + 2' : 'Reply with OK.', new AbortController().signal);
    return { ok: true, latencyMs: Math.round(performance.now() - started) };
  }
  if (options.method !== 'POST' || action || old?.builtin) throw Error('此模型操作不可用。');
  if (data.protocol !== 'openai-chat') throw Error('浏览器直连支持 OpenAI Chat Completions 协议。');
  const record = {
    id: id || crypto.randomUUID(),
    name: text(data.name, '显示名称', 160),
    modelId: text(data.modelId, '模型 ID', 250),
    baseUrl: modelUrl(data.baseUrl),
    protocol: 'openai-chat',
    enabled: data.enabled !== false,
    inputs: ['text'],
    updatedAt: now(),
  };
  const key = (data.apiKey || '').trim();
  if (key.length > 4096 || /[\r\n]/.test(key)) throw Error('密钥格式无效。');
  await store.put('models', record);
  if (key) keys.set(record.id, { baseUrl: record.baseUrl, key });
  else if (old?.baseUrl !== record.baseUrl) keys.delete(record.id);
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
  for (const [i, row] of run.items.entries()) {
    if (controller.signal.aborted) break;
    const start = performance.now();
    try {
      // Only the question and its public output-format instruction cross the model boundary.
      const result = await predict(run.model, apiKey, row.sentInput, controller.signal);
      if (controller.signal.aborted) break;
      scoreRow(run, row, result);
    } catch (error) {
      if (controller.signal.aborted) break;
      failRow(run, row, error.message);
      // Stop a remote batch at the first service failure. There are no automatic paid retries.
      if (!run.model.builtin) break;
    } finally {
      row.durationMs = Math.round(performance.now() - start);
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
  if (!run) throw Error('找不到本浏览器的任务。');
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
function publicSummary(run) {
  const { items, ...summary } = run;
  return summary;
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
      if (model && s.attachments?.length)
        throw Error('当前执行器支持文本题。带附件的题目可使用「回传外部结果」完成评测。');
      items.push({
        datasetId: id,
        sampleId: s.id,
        category: s.category,
        rule: s.rule,
        expected: s.expected,
        input: s.input,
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
  const map = new Map(outputs.map((o) => [JSON.stringify([o?.datasetId, o?.sampleId]), o?.output]));
  for (const row of run.items) {
    const answer = map.get(JSON.stringify([row.datasetId, row.sampleId]));
    if (typeof answer !== 'string' || !answer.trim()) throw Error('缺少有效文字回答：' + row.sampleId);
    scoreRow(run, row, answer);
  }
  finish(run, 'completed');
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
      const model = external
        ? {
            name: text(data.solutionName, '方案名称'),
            modelId: text(data.solutionVersion, '方案版本'),
            protocol: 'external',
          }
        : await getModel(data.modelId, store);
      if (!external && !model.enabled) throw Error('该执行模型已停用。');
      if (!external && !model.builtin) confirmDestination(model, data.destination);
      const selection = data.selectionId ? await store.get('selections', data.selectionId) : null;
      if (data.selectionId && !selection) throw Error('找不到关联的候选方案。');
      const { datasets, items } = await snapshot(data.datasetIds, external ? null : model, store);
      const run = {
        id,
        requestId,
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
      selectionId: data.selectionId || '',
      updatedAt: now(),
    };
    await store.put('drafts', draft);
    return draft;
  }
  if (section !== 'runs') throw Error('找不到评测接口。');
  if (options.method === 'POST' && (!id || id === 'external')) return start(data, id === 'external', store);
  if (!id)
    return Promise.all(
      (await store.list('runs')).map(async (r) => publicSummary(await readableRun(r, store))),
    );
  const run = await readableRun(await store.get('runs', id), store);
  if (options.method === 'POST' && action === 'cancel' && run.status === 'running') {
    active.get(id)?.abort();
    channel?.postMessage(id);
  }
  return run;
}
