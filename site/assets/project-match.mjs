import { capabilityById, categoryCapabilities } from './capability-dictionary.mjs';

function text(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw Error('项目画像缺少' + label);
  return value.trim();
}
function unique(items, key, label) {
  if (!Array.isArray(items) || new Set(items.map(key)).size !== items.length)
    throw Error('项目画像中的' + label + '无效或重复');
  return items;
}
function axisKey(axis) {
  return JSON.stringify([
    axis.capabilityId,
    axis.scene,
    axis.datasetId,
    axis.datasetVersion,
    axis.ruleId,
    axis.ruleVersion,
  ]);
}
export function projectProfile(input) {
  if (
    !Array.isArray(input?.axes) ||
    !input.axes.length ||
    !Array.isArray(input.candidates) ||
    !input.candidates.length
  )
    throw Error('项目画像需要至少一个能力维度和一个候选版本');
  const hardConditions = unique(
    (input.hardConditions || []).map((v) => text(v, '硬条件')),
    (v) => v,
    '硬条件',
  );
  const candidates = input.candidates.map((c) => {
    const name = text(c.name, '方案名称'),
      version = text(c.version, '方案版本');
    const checks = (c.checks || []).map((check) => {
      if (!hardConditions.includes(check.condition) || !['met', 'conflict'].includes(check.status))
        throw Error('硬条件核对必须对应本项目条件，并注明满足或冲突');
      return {
        condition: check.condition,
        status: check.status,
        evidence: text(check.evidence, '核对依据'),
      };
    });
    return {
      name,
      version,
      ...(c.uri ? { uri: text(c.uri, '候选标识') } : {}),
      checks: unique(checks, (v) => v.condition, '核对记录'),
    };
  });
  const axes = input.axes.map((a) => {
    const cap = capabilityById.get(a.capabilityId);
    if (!cap || !Number.isFinite(a.weight) || a.weight < 0 || a.weight > 100)
      throw Error('能力 ID 或维度权重无效（权重范围 0 至 100）');
    if (
      a.minPercent != null &&
      (!Number.isFinite(a.minPercent) || a.minPercent < 0 || a.minPercent > 100)
    )
      throw Error('维度通过门槛必须为 0 至 100');
    if (
      a.targetPercent != null &&
      (!Number.isFinite(a.targetPercent) || a.targetPercent < 0 || a.targetPercent > 100)
    )
      throw Error('维度所需水平必须为 0 至 100');
    if (a.priority != null && !['ordinary', 'focus'].includes(a.priority)) throw Error('维度类型无效');
    return {
      priority: a.priority ?? 'focus',
      targetPercent: a.targetPercent ?? null,
      capabilityId: cap.id,
      label: a.label ? text(a.label, '维度名称') : cap.name,
      datasetId: text(a.datasetId, '题集标识'),
      datasetVersion: text(String(a.datasetVersion ?? ''), '题集版本'),
      scene: text(a.scene, '场景'),
      ruleId: text(a.ruleId, '评分规则'),
      ruleVersion: text(String(a.ruleVersion ?? '1'), '评分规则版本'),
      weight: a.weight,
      minPercent: a.minPercent ?? null,
    };
  });
  unique(axes, axisKey, '维度');
  unique(candidates, (c) => JSON.stringify([c.name, c.version, c.uri ?? '']), '候选');
  const named = candidates.filter((c) => !c.uri);
  if (
    named.some((c) => candidates.filter((v) => v.name === c.name && v.version === c.version).length > 1)
  )
    throw Error('同名同版本的不同配置必须逐个指定候选标识');
  return { axes, candidates, hardConditions };
}

function measure(axis, candidate, rows, ambiguous) {
  const records = rows.filter(
    (r) =>
      r.modelName === candidate.name &&
      r.modelVersion === candidate.version &&
      (!candidate.uri || r.uri === candidate.uri),
  );
  const runs = ambiguous
    ? []
    : records.map((r) => ({
        taskId: r.taskId,
        ...(r.composition ? {composition:r.composition} : {}),
        sampleIds: r.sampleIds,
        passed: r.passed,
        evaluated: r.evaluated,
        total: r.total,
        uri: r.uri,
      }));
  // Preserve the entire range across repeats. Retrying the same questions adds no weight.
  const low = runs.length ? Math.min(...runs.map((r) => (100 * r.passed) / r.total)) : 0;
  const high = runs.length
    ? Math.max(...runs.map((r) => (100 * (r.passed + r.total - r.evaluated)) / r.total))
    : 100;
  const complete = runs.length > 0 && runs.every((r) => r.evaluated === r.total);
  return {
    ...axis,
    runs,
    low,
    high,
    complete,
    blocked: axis.minPercent != null && high < axis.minPercent,
    gap: ambiguous
      ? '同名同版本对应多个配置，需指定候选标识。'
      : !runs.length
        ? '缺少该题组下可追溯的逐题实测。'
        : !complete
          ? '有题未完成评分。'
          : low !== high
            ? '相同条件下的复测存在差异。'
            : null,
  };
}
// Reuse pre-1.1 measurements only when their original task establishes the owner and the full denominator.
export function restoreObservation(row, getRun) {
  const declaredExternal = row.source === 'external' && row.modelId.startsWith('external:');
  if (row.dictionaryVersion && (row.identityVersion === 1 || declaredExternal || (!getRun && !row.source))) return row;
  const run = getRun?.(row.taskId);
  if (!run || (run.source === 'direct' && !run.model.identityVersion)) return null;
  if (
    run.model.id !== row.modelId ||
    !run.datasets.some((d) => d.id === row.datasetId && String(d.version) === row.datasetVersion)
  )
    return null;
  const fullVersion = run.model.evaluationVersion || run.model.modelId;
  const formerVersion = fullVersion.replace(/ · 配置 [a-f0-9]{32}$/, '');
  const externalTask = run.source === 'external' && row.modelVersion === run.model.modelId;
  if (!externalTask && row.modelVersion !== formerVersion && row.modelVersion !== fullVersion) return null;
  if (row.dictionaryVersion) {
    if (row.source && run.source !== row.source) return null;
    return {...row, modelVersion:fullVersion, identityVersion:run.model.identityVersion};
  }
  const legacyCap = categoryCapabilities.get(row.scene);
  if (
    ['change-recognition', 'action-recognition'].includes(row.capabilityId) &&
    legacyCap !== row.capabilityId
  )
    return null;
  const items = run.items.filter(
    (q) =>
      q.datasetId === row.datasetId &&
      q.rule === row.ruleId &&
      (q.category || '未分类') === row.scene &&
      (q.capabilityId || legacyCap) === row.capabilityId,
  );
  const evaluated = items.filter((q) => ['passed', 'failed'].includes(q.status)).length;
  if (
    !items.length ||
    evaluated !== row.evaluated ||
    items.filter((q) => q.status === 'passed').length !== row.passed
  )
    return null;
  return {
    ...row,
    dictionaryVersion: '1.0.0',
    modelVersion: run.model.evaluationVersion || run.model.modelId,
    identityVersion: run.model.identityVersion,
    total: items.length,
    sampleIds: items.map((q) => q.sampleId),
    candidateType: run.source === 'external' ? '外部方案' : '模型配置',
    uri: (run.source === 'external' ? 'solution:' : 'model:') + run.model.id,
  };
}

export async function matchProject(db, profile, getDataset, getRun) {
  const read = db.prepare(`SELECT measurement FROM team_inquiry_measurements WHERE capability_id=?
    AND scene=? AND dataset_id=? AND dataset_version=? AND rule_id=? AND rule_version=? ORDER BY task_id`);
  const groups = profile.axes.map((a) =>
    read
      .all(a.capabilityId, a.scene, a.datasetId, a.datasetVersion, a.ruleId, a.ruleVersion)
      .map((r) => restoreObservation(JSON.parse(r.measurement), getRun))
      .filter((r) => r && r.sampleIds?.length === r.total && r.total > 0),
  );
  return matchProjectObservations(profile, groups, getDataset);
}

export async function matchProjectObservations(profile, groups, getDataset) {
  const totalWeight = profile.axes.reduce((n, a) => n + a.weight, 0);
  const datasets = new Map();
  const candidates = await Promise.all(
    profile.candidates.map(async (c) => {
      const ambiguous =
        !c.uri &&
        new Set(
          groups
            .flat()
            .filter((r) => r.modelName === c.name && r.modelVersion === c.version)
            .map((r) => r.uri),
        ).size > 1;
      const axes = profile.axes.map((a, i) => measure(a, c, groups[i], ambiguous));
      const conditions = profile.hardConditions.map(
        (condition) =>
          c.checks.find((x) => x.condition === condition) || { condition, status: 'unknown' },
      );
      const excluded =
        axes.some((a) => a.blocked) || conditions.some((check) => check.status === 'conflict');
      const pending = axes.some((a) => a.gap) || conditions.some((check) => check.status === 'unknown');
      const credit = (a, bound) =>
        Math.min(a[bound], a.priority === 'ordinary' ? (a.targetPercent ?? 100) : 100);
      const score = (bound) =>
        totalWeight ? axes.reduce((n, a) => n + credit(a, bound) * a.weight, 0) / totalWeight : null;
      const lower = score('low'),
        upper = score('high');
      const focus = axes.filter((a) => a.priority === 'focus' && a.targetPercent != null);
      const focusMet = focus.every((a) => a.low >= a.targetPercent);
      const focusPossible = focus.every((a) => a.high >= a.targetPercent);
      const nextAxis = axes
        .filter((a) => a.gap)
        .sort(
          (a, b) =>
            Number(b.minPercent != null && b.low < b.minPercent) -
              Number(a.minPercent != null && a.low < a.minPercent) ||
            b.weight * (b.high - b.low) - a.weight * (a.high - a.low),
        )[0];
      const nextCondition = conditions.find((check) => check.status === 'unknown');
      let question = null;
      if (!excluded && !ambiguous && !nextCondition && nextAxis && getDataset) {
        if (!datasets.has(nextAxis.datasetId))
          datasets.set(
            nextAxis.datasetId,
            getDataset(nextAxis.datasetId).catch((error) => {
              if (error.status === 404 || error.code === 'ENOENT') return null;
              throw error;
            }),
          );
        const set = await datasets.get(nextAxis.datasetId);
        if (set && String(set.version) === nextAxis.datasetVersion && nextAxis.ruleVersion === '1') {
          const row = set.samples.find(
            (q) =>
              q.ready &&
              q.goldStatus === 'confirmed' &&
              (q.capabilityId || categoryCapabilities.get(q.category)) === nextAxis.capabilityId &&
              (q.category || '未分类') === nextAxis.scene &&
              q.rule === nextAxis.ruleId,
          );
          if (row)
            question = {
              datasetId: set.id,
              datasetName: set.name,
              datasetVersion: set.version,
              sampleId: row.id,
              input: row.input,
              attachments: (row.attachments || []).map((a) => a.name),
            };
        }
      }
      let nextTest = null;
      if (!excluded && ambiguous) nextTest = '先选择要测试的具体配置标识，再使用该配置的题组记录。';
      else if (!excluded && nextCondition)
        nextTest =
          '核对「' + nextCondition.condition + '」并保存该版本的依据。符合可继续比较，已知冲突则剔除。';
      else if (!excluded && nextAxis) {
        const task = question
          ? '复核 ' + question.datasetName + ' 的 ' + question.sampleId + ' 题：' + question.input
          : '取一条「' +
            nextAxis.scene +
            '」样本，请该版本完成「' +
            nextAxis.label +
            '」，保留输入、独立参考答案及原答。';
        nextTest =
          task +
          ' 按 ' +
          nextAxis.ruleId +
          ' 核对，再按完整题组更新该轴。' +
          (nextAxis.minPercent != null
            ? '最高可能值低于 ' + nextAxis.minPercent + '% 时剔除，否则重算项目首选。'
            : '该轴得分变化后重算项目首选。');
      }
      return {
        name: c.name,
        version: c.version,
        uri: c.uri || null,
        axes,
        conditions,
        lower,
        upper,
        focusMet,
        focusPossible,
        excluded,
        pending,
        nextTest,
        question,
      };
    }),
  );
  const eligible = candidates.filter((c) => !c.excluded);
  const preferredGroup = eligible.some((c) => c.focusMet)
    ? eligible.filter((c) => c.focusMet)
    : eligible;
  const best = Math.max(...preferredGroup.map((c) => c.lower));
  const leaders = preferredGroup.filter((c) => Math.abs(c.lower - best) < 1e-9);
  const incomplete = eligible.some((c) => c.pending);
  let status;
  if (!eligible.length) status = 'none';
  else if (!totalWeight) status = 'unranked';
  else if (!eligible.some((c) => c.axes.some((a) => a.runs.some((r) => r.evaluated > 0)))) status = 'insufficient';
  else if (leaders.length > 1) status = incomplete ? 'insufficient' : 'tied';
  else if (
    leaders[0].pending ||
    eligible.some((candidate) => {
      const leader = leaders[0];
      if (candidate === leader) return false;
      // The same ordering applies to best-case challengers: the focus tier precedes the weighted score.
      if (candidate.focusPossible !== leader.focusMet) return candidate.focusPossible;
      return candidate.upper >= best;
    })
  )
    status = 'provisional';
  else status = 'preferred';
  return {
    status,
    leaders: ['insufficient', 'unranked'].includes(status)
      ? []
      : leaders.map((c) => ({ name: c.name, version: c.version, uri: c.uri })),
    candidates,
  };
}
