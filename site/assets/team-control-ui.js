// The same editor is used for shared team runs and the visitor's local browser runs.
const fields = {
  harness: ['执行框架', '例如 Python 3.11 / runner v2'],
  model: ['模型', '模型标识与版本，未使用填“无”'],
  tool: ['工具', '工具与版本，例如 FFmpeg 7.1'],
  step: ['流程步骤', '步骤顺序、目标环节及其实现版本'],
  parameter: ['参数', '参数名与值，例如 stride=4'],
  prompt: ['提示词', '模板版本或内容指纹，未使用填“无”'],
  environment: ['运行环境', '环境版本、设备和依赖'],
  input: ['输入处理', '解码、裁剪、抽帧及格式约定'],
  budget: ['执行限制', '超时、重试与调用上限'],
};
const label = (key) =>
  fields[key]?.[0] ||
  (key === 'runner' ? '执行框架' : key === 'videoInput' ? '视频输入策略' : key.startsWith('settings.') ? '参数 · ' + key.slice(9) : key);
const baselineLink = (id) => '#/tasks/' + encodeURIComponent(id);
export function usableBaseline(run) {
  return (
    run?.controlVersion === 1 &&
    run.status === 'completed' &&
    run.total > 0 &&
    run.scored === run.total &&
    (run.source === 'direct' || (run.source === 'external' && run.model?.externalSetup))
  );
}
function variables(run, openCode) {
  if (run.source === 'external')
    return [...Object.keys(fields), ...Object.keys(run.model.externalSetup.settings || {}).map((k) => 'settings.' + k)];
  const options = Object.hasOwn(run.model?.controlSettings || {}, 'prompt') ? ['prompt', 'model'] : ['model'];
  if (openCode && ['团队执行器 v1','OpenCode 1.19.6'].includes(run.model?.controlSettings?.runner)) options.push('runner');
  if (run.model?.videoInput) options.push('videoInput');
  return options;
}
export async function chooseControl(root, u, search) {
  const [allRuns, plans, models] = await Promise.all([u.api('/api/team/runs'), u.api('/api/team/runs/control-plans'),u.publicDemo?[]:u.api('/api/team/models')]);
  const sets = models.some(m => m.openCode && m.enabled) ? await u.api('/api/team/datasets') : [];
  const runs = allRuns.filter(usableBaseline);
  let current = runs.find((r) => r.id === search.get('baseline'));
  const pick = (value, text) => '<option value="' + u.esc(value) + '">' + u.esc(text) + '</option>';
  root.innerHTML =
    '<div class="page-head"><div><a class="back" href="#/tasks">← 评测任务</a><h1>单变量对照</h1></div></div>' +
    '<section class="panel pad stack control-form"><p>选择一条完整作答的 A 任务作基线。B 复用相同题目和评分规则，只替换指定的配置项。</p>' +
    (runs.length
      ? '<label class="field">基线 A<select name="baseline"><option value="">选择已完成的任务</option>' +
        runs.map((r) => pick(r.id, r.name + ' · ' + r.model.name)).join('') +
        '</select></label><div data-next></div>'
      : '<p class="subtle">当前没有带完整配置快照的已完成基线。</p>') +
    '<div class="row wrap"><a class="text-link" href="#/tasks/new">' +
    (u.publicDemo ? '运行模型基线' : '组装并运行新的基线 A') + '</a>' +
    '<a class="text-link" href="#/tasks/external?setup=1">登记已在外部运行的基线</a></div></section>' +
    (plans.length
      ? '<section class="panel pad stack"><h2>已登记的变体</h2>' +
        plans
          .map((plan) => {
            const a = runs.find((r) => r.id === plan.baselineRunId);
            const result = allRuns.find((r) => r.controlPlan?.planId === plan.id);
            const query = new URLSearchParams({ baseline: plan.baselineRunId, variable: plan.variable, plan: plan.id });
            const url = result ? baselineLink(result.id) : '#/tasks/external?' + u.esc(query.toString());
            return (
              '<div class="control-plan"><div><strong>' +
              u.esc(a?.name || plan.baselineRunId) +
              '</strong><small>' +
              u.esc(label(plan.variable)) +
              ' → ' +
              u.esc(plan.value) +
              '</small></div><a class="text-link" href="' +
              url +
              '">' +
              (result ? '查看结果' : '回传 B 原答') +
              '</a></div>'
            );
          })
          .join('') +
        '</section>'
      : '');
  const select = root.querySelector('[name=baseline]');
  if (!select) return;
  select.value = current?.id || '';
  function options() {
    current = runs.find((r) => r.id === select.value);
    const next = root.querySelector('[data-next]');
    if (!current) {
      next.replaceChildren();
      return;
    }
    next.innerHTML =
      '<div class="stack"><div class="control-summary"><strong>沿用 A 的评测条件</strong><p>' +
      u.esc(current.datasets.map((d) => d.name + ' · ' + d.version.slice(0, 8)).join('，')) +
      ' · ' +
      u.esc(current.scored) +
      ' 道已判题</p></div><label class="field">本轮只改变<select name="variable">' +
      variables(current,models.some(m=>m.id===current.modelId&&m.enabled&&m.openCode) &&
        current.datasets.every(d => sets.some(s => s.id===d.id && s.version===d.version && !Object.keys(s.attachmentCounts || {}).length)))
        .map((k) => pick(k, label(k)))
        .join('') +
      '</select></label>' +
      '<div><button type="button" class="primary">配置变体 B</button></div></div>';
    next.querySelector('button').onclick = () => {
      const q = new URLSearchParams({ baseline: current.id, variable: next.querySelector('select').value });
      u.go('tasks/' + (current.source === 'external' ? 'external' : 'new') + '?' + q);
    };
  }
  select.onchange = options;
  options();
}
export function checkVariant(run, variable, external, datasets, openCode=false) {
  if (variable === 'runner' && run.datasets.some(d => datasets.some(s => s.id===d.id && Object.keys(s.attachmentCounts || {}).length)))
    throw Error('执行框架对照仅适用于无附件的文本题集。');
  if (!usableBaseline(run) || !variables(run,openCode).includes(variable) || external !== (run.source === 'external'))
    throw Error('该任务不能用来派生此次对照，请从评测任务中重新选择基线。');
  if (run.datasets.some((d) => !datasets.some((s) => s.id === d.id && s.version === d.version)))
    throw Error('基线使用的评测集版本已不可用，请用当前版本重新运行基线。');
}
export function baselinePanel(u, run, variable) {
  if (!run) return '';
  return (
    '<div class="control-summary"><strong>对照基线 A · <a class="text-link" href="' +
    baselineLink(run.id) +
    '">' +
    u.esc(run.name) +
    '</a></strong><p>仅更改「' +
    u.esc(label(variable)) +
    '」。沿用 ' +
    u.esc(run.total) +
    ' 道题的输入与判分标准。</p></div>'
  );
}
export function externalFields(u, baseline, variable, enabled, plan) {
  const setup = baseline?.model.externalSetup;
  const rows = Object.entries(fields);
  if (setup?.settings)
    for (const key of Object.keys(setup.settings)) rows.push(['settings.' + key, ['参数 · ' + key, 'B 的新值']]);
  const parts = rows.map(([key, [name, hint]]) => {
    const value =
      plan && key === variable
        ? plan.value
        : key.startsWith('settings.')
          ? setup.settings[key.slice(9)]
          : setup?.[key] || '';
    if (baseline && (key !== variable || plan))
      return '<div class="control-fixed"><span>' + u.esc(name) + '</span><strong>' + u.esc(value) + '</strong></div>';
    return (
      '<label class="field">' +
      u.esc(name) +
      (baseline ? ' · 变体 B' : '') +
      '<input name="setup-' +
      u.esc(key) +
      '" maxlength="400" placeholder="' +
      hint +
      '" value="' +
      u.esc(value) +
      '">' +
      (baseline ? '<small>基线 A 使用 ' + u.esc(value) + '</small>' : '') +
      '</label>'
    );
  });
  return (
    '<section class="control-config">' +
    (baseline
      ? '<h2>外部运行配置</h2>'
      : '<label class="check-row"><input type="checkbox" name="useSetup" ' +
        (enabled ? 'checked' : '') +
        '><span>登记配置，作为单变量对照基线</span></label>') +
    '<div data-setup ' +
    (baseline || enabled ? '' : 'hidden') +
    '><p class="subtle">按实际执行填写，未使用的组件填“无”。外部运行配置由执行方申报。</p>' +
    '<div class="control-grid">' +
    parts.join('') +
    '</div>' +
    (!baseline
      ? '<label class="field">可单独比较的参数（可选）<textarea name="setupSettings" rows="2" placeholder="每行一个参数，例如 tracker.window=12"></textarea></label>'
      : '') +
    '</div></section>'
  );
}
export function readSetup(form, plan) {
  if (plan) return plan.externalSetup;
  if (!form.elements.useSetup?.checked) return undefined;
  const result = {};
  for (const key of Object.keys(fields)) {
    const value = form.elements['setup-' + key].value.trim();
    if (!value) throw Error('请填写' + label(key) + '，未使用可填“无”。');
    result[key] = value;
  }
  if (form.elements.setupSettings.value.trim()) {
    const settings = Object.create(null);
    for (const row of form.elements.setupSettings.value.trim().split(/\r?\n/)) {
      if (!row.trim()) continue;
      const sep = row.indexOf('=');
      const key = row.slice(0, sep).trim(),
        value = row.slice(sep + 1).trim();
      if (sep <= 0 || !key || !value || Object.hasOwn(settings, key)) throw Error('逐行填写不重复的参数名=值。');
      settings[key] = value;
    }
    result.settings = settings;
  }
  return result;
}
export function planPanel(baseline, plan, external) {
  if (!baseline || !external) return '';
  if (!plan) return '<div><button type="button" class="primary" data-lock-plan>锁定 B 配置</button></div>';
  return '<div class="control-summary"><strong>变体已登记</strong><p>用已登记的配置运行相同测试题，完成后回传逐题原答。</p><button class="secondary" type="button" data-download-plan>下载执行清单</button></div><label class="check-row"><input type="checkbox" name="confirmPlan" required><span>已按登记配置运行 B，提交此次运行的原答。</span></label>';
}
export function bindPlan(form, u, baseline, variable, plan, external) {
  if (!baseline || !external) return;
  const lock = form.querySelector('[data-lock-plan]');
  if (lock) {
    form.querySelector('[data-answer-fields]').hidden = true;
    form.querySelector('button[type=submit]').hidden = true;
    form
      .querySelectorAll('[name=name],[name=solution],[name=version],[name=composition]')
      .forEach((el) => (el.readOnly = true));
    lock.onclick = async () => {
      const error = form.querySelector('[role=alert]');
      lock.disabled = true;
      error.textContent = '';
      try {
        const value = form.elements['setup-' + variable].value.trim();
        if (!value) throw Error('请填写 B 的新值。');
        const next = await u.api('/api/team/runs/control-plans', {
          method: 'POST',
          body: JSON.stringify({ baselineRunId: baseline.id, variable, value }),
        });
        u.go('tasks/external?' + new URLSearchParams({ baseline: baseline.id, variable, plan: next.id }));
      } catch (e) {
        error.textContent = e.message;
      } finally {
        lock.disabled = false;
      }
    };
    return;
  }
  form.querySelector('[data-download-plan]').onclick = () => {
    const bundle = {
      planId: plan.id,
      baselineRunId: baseline.id,
      variable,
      value: plan.value,
      externalSetup: plan.externalSetup,
      datasets: baseline.datasets.map(({ id, name, version }) => ({ id, name, version })),
      samples: baseline.items.map(({ datasetId, sampleId, input, answerFormat, attachments }) => ({
        datasetId,
        sampleId,
        input,
        answerFormat: answerFormat || '',
        attachments: (attachments || []).map(({ id, name, mime }) => ({ id, name, mime })),
      })),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'control-' + plan.id + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
}
function displaySetting(key, value) {
  if (key === 'prompt' && !value) return '只使用题面';
  if (value == null) return key === 'videoInput' ? '本题包无视频' : '未记录';
  if (key === 'videoInput') return value.mode === 'provided-images' ? '随工单提供的 JPEG 代理图' : value.mode === 'frames' ? '均匀抽取 ' + value.count + ' 帧' : '原视频直传';
  if (Array.isArray(value)) return value.join('、');
  return String(value);
}
function fixedConfiguration(u, run, variable) {
  let entries;
  if (run.source === 'external') {
    const { settings, ...base } = run.model.externalSetup || {};
    entries = [
      ...Object.entries(base),
      ...Object.entries(settings || {}).map(([key, value]) => ['settings.' + key, value]),
    ];
  } else {
    entries = Object.entries(run.model.controlSettings || {});
  }
  const directNames = {
    runner: '执行框架',
    protocol: '请求协议',
    endpoint: '服务地址指纹',
    inputs: '支持的输入',
    sampling: '采样配置',
  };
  return (
    '<details><summary>查看固定配置</summary><dl class="control-grid">' +
    entries
      .filter(([key]) => key !== variable)
      .map(
        ([key, value]) =>
          '<div class="control-fixed"><dt>' +
          u.esc(directNames[key] || label(key)) +
          '</dt><dd>' +
          u.esc(displaySetting(key, value)) +
          '</dd></div>',
      )
      .join('') +
    '</dl></details>'
  );
}
export function controlReport(u, run) {
  const control = run.control;
  if (!control) return '';
  const statuses = {
    verified: '已核对平台控制项',
    declared: '外部执行方申报',
    pending: '等待执行结束',
    insufficient: '证据不足',
    adjusted: '存在额外变化',
  };
  const delta = control.deltaPoints;
  return (
    '<section class="panel pad stack"><div><h2>单变量对照结果</h2><p><a class="text-link" href="' +
    baselineLink(control.baselineRunId) +
    '">查看基线 A</a> · 被测项：' +
    u.esc(label(control.variable)) +
    ' · ' +
    u.esc(statuses[control.status] || control.status) +
    '</p></div>' +
    '<div class="control-grid">' +
    [
      [control.before, '基线 A'],
      [control.after, '变体 B'],
    ]
      .map(
        ([value, title]) =>
          '<div class="control-summary"><strong>' +
          title +
          '</strong><p>' +
          u.esc(label(control.variable)) +
          ' · ' +
          u.esc(displaySetting(control.variable, value)) +
          '</p></div>',
      )
      .join('') +
    '</div>' +
    fixedConfiguration(u, run, control.variable) +
    (control.reportedModels ? '<p>服务回报模型 · A ' + u.esc(control.reportedModels.baseline.join('、') || '未回报') +
      ' / B ' + u.esc(control.reportedModels.variant.join('、') || '未回报') + '</p>' : '') +
    (control.modelCoverageIncomplete ? '<p class="subtle">部分答卷缺少服务回报的模型，涉及这些题目的对照只能核对请求配置。</p>' : '') +
    (control.status === 'declared'
      ? '<p class="subtle">平台已按同题同规则判分。框架、工具和运行环境来自外部申报。</p>'
      : '') +
    (control.missing?.length ? '<p>' + u.esc(control.missing.join('；')) + '</p>' : '') +
    (delta != null
      ? '<p><strong>B 相对 A ' + (delta > 0 ? '+' : '') + u.esc(Number(delta.toFixed(2))) + ' 个百分点</strong></p>'
      : '') +
    '<div data-control-pairs></div></section>'
  );
}
export function mountControlPairs(root, u, run) {
  const target = root.querySelector('[data-control-pairs]'),
    rows = run.control?.pairs || [];
  if (!target || !rows.length) return;
  const datasets = new Map(run.datasets.map((d) => [d.id, d.name]));
  const samples = new Map(run.items.map((item) => [JSON.stringify([item.datasetId, item.sampleId]), item]));
  let count = 10;
  const score = (x) => (x == null ? '未判分' : x + ' 分');
  function draw() {
    target.innerHTML =
      '<details open><summary>同题原答 · ' +
      rows.length +
      ' 题</summary><div class="control-pairs">' +
      rows
        .slice(0, count)
        .map(
          (r) => {
            const sample = samples.get(JSON.stringify([r.datasetId, r.sampleId]));
            const expected = sample?.expected;
            return '<article><small>' +
            u.esc(datasets.get(r.datasetId) || r.datasetId) +
            ' · ' +
            u.esc(r.sampleId) +
            '</small><p class="control-question">' +
            u.esc(sample?.input || '查看原任务中的附件') + '</p>' +
            (expected != null ? '<p>标准答案 <strong>' + u.esc(Array.isArray(expected) ? expected.join(' → ') : expected) + '</strong></p>' : '') +
            (sample?.rule === 'numeric' ? '<p class="subtle">数值匹配要求整份回答只有一个数值，且等于标准答案。附带文字说明的回答得 0 分。</p>' : '') +
            '<div class="control-grid">' +
            [
              ['A', r.baselineScore, r.baselineOutput],
              ['B', r.variantScore, r.variantOutput],
            ]
              .map(
                ([side, s, out]) =>
                  '<div><small>' +
                  side +
                  ' · ' +
                  u.esc(score(s)) +
                  '</small><pre>' +
                  u.esc(out ?? '无输出') +
                  '</pre></div>',
              )
              .join('') +
            '</div></article>';
          },
        )
        .join('') +
      '</div>' +
      (count < rows.length ? '<button class="secondary" type="button">显示后续题目</button>' : '') +
      '</details>';
    const more = target.querySelector('button');
    if (more)
      more.onclick = () => {
        count += 10;
        draw();
      };
  }
  draw();
}
