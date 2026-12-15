import { controlVersion, externalControls, prepareExternalPlan, checkControlPlan, compareControlRun } from './team-control.js';
import { arithmeticAnswer } from './demo-arithmetic.js';
import { scoreTeamAnswer } from './team-score.js';

const unavailable = '在线原型不支持此项演示。未接入 AI，暂不支持配置 AI，并非落地产品。';
const builtin = {
  id: 'builtin:arithmetic',
  name: '本地算术基线',
  modelId: 'arithmetic-rules-v1',
  protocol: 'offline',
  inputs: ['text'],
  enabled: true,
  builtin: true,
};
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
async function execute(run, controller, store) {
  const executionStart = performance.now();
  for (const [i, row] of run.items.entries()) {
    if (controller.signal.aborted) break;
    const start = performance.now();
    try {
      scoreRow(run, row, arithmeticAnswer(row.sentInput));
    } catch (error) {
      failRow(run, row, error.message);
    } finally {
      const observedAt = performance.now();
      row.durationMs = Math.round(observedAt - start);
      if (['passed','failed','error'].includes(row.status)) row.observedAfterMs = Math.ceil(observedAt - executionStart);
    }
    if ((i + 1) % 32 === 0) {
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
function visibleRun(run) {
  // Display legacy result labels without carrying forward connection settings.
  if (run.source !== 'direct' || !run.model) return run;
  const { id, name, modelId, evaluationVersion, runner, videoInput } = run.model;
  return { ...run, model: { id, name, modelId, evaluationVersion, runner, videoInput } };
}
function publicSummary(run) {
  const { items, ...summary } = run;
  return visibleRun(summary);
}
async function snapshot(ids, external, store) {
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
      if (!external && s.attachments?.length)
        throw Error('算术基线仅支持文本题。带附件的题目可回传外部结果。');
      items.push({
        datasetId: id,
        sampleId: s.id,
        capabilityId: s.capabilityId,
        category: s.category,
        rule: s.rule,
        expected: s.expected,
        input: s.input,
        answerFormat: s.answerFormat || '',
        sentInput: external ? null : s.input,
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
  if (!external && data.modelId !== builtin.id) throw Error(unavailable);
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
        : { ...builtin };
      if (external && data.externalSetup != null) {
        model.externalSetup = externalControls(data.externalSetup);
        if (model.composition) throw Error('使用结构化运行配置时请将组成说明移入对应字段。');
      }
      const selection = data.selectionId ? await store.get('selections', data.selectionId) : null;
      if (data.selectionId && !selection) throw Error('找不到关联的候选方案。');
      const { datasets, items } = await snapshot(data.datasetIds, external, store);
      const run = {
        id,
        requestId,
        ...(external ? {controlVersion} : {}),
        name,
        model,
        modelId: model.id || model.modelId,
        datasets,
        items,
        selection,
        selectionId: selection?.id || null,
        source: external ? 'external' : 'offline',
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
        await execute(run, controller, store);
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
  if (section === 'drafts') {
    if (options.method !== 'POST') return store.list('drafts');
    if (data.id && !(await store.get('drafts', data.id))) throw Error('草稿已发布，请刷新。');
    const draft = {
      id: data.id || crypto.randomUUID(),
      name: text(data.name, '任务名称'),
      datasetIds: data.datasetIds || [],
      modelId: builtin.id,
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
