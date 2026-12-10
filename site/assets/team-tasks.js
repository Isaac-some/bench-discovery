import { externalAnswerFields, bindExternalAnswers } from './team-external-answers.js';
import { harnessStatus } from './harness-evidence.js';
import { chooseControl, usableBaseline, checkVariant, baselinePanel, externalFields, readSetup, controlReport, mountControlPairs, planPanel, bindPlan } from './team-control-ui.js';
const base = '/api/team/';
const post = (v) => ({ method: 'POST', body: JSON.stringify(v) });
const pct = (v) => (v == null ? '—' : Number(v.toFixed(1)) + '%');
const display = (v) => (Array.isArray(v) ? v.join(' → ') : String(v ?? '—'));
const evidenceLabels = {
  archive: '公开实测归档',
  browser: '本机已留存',
  saved: '已回写 Wiki',
  failed: '回写失败',
  pending: '等待回写',
  unmapped: '未匹配能力',
  partial: '部分已回写',
};
export async function mountTasks(root, { id, ui, search }) {
  if (id === 'native' || id?.startsWith('native-')) {
    const {mountNativeEditor,mountNativeResult} = await import('./team-native-ui.js');
    return id === 'native' ? mountNativeEditor(root,ui,search) : mountNativeResult(root,ui,id);
  }
  if (id === 'lift') {
    const { mountLiftSetup } = await import('./team-lift-setup.js');
    return mountLiftSetup(root, ui, search);
  }
  if (id === 'control') return chooseControl(root, ui, search);
  if (id === 'new' || id === 'external') return editor(root, ui, search, id === 'external');
  if (id?.startsWith('archive-business-')) {
    const { mountHarnessRun } = await import('./harness-evidence-view.js');
    const data = await ui.api('/api/team/harness-evaluation');
    return mountHarnessRun(root, ui, data, id);
  }
  if (id) return detail(root, ui, id, search);
  return list(root, ui, search.get('dataset'));
}
async function list(root, u, datasetId) {
  const [runs, drafts] = await Promise.all([u.api(base + 'runs'), u.api(base + 'drafts')]);
  const { esc, icon, pill, date } = u;
  const set = datasetId && runs.flatMap(r => r.datasets || []).find(d => d.id === datasetId);
  root.innerHTML =
    '<div class="page-head"><div><h1>评测任务</h1><p>' + (u.publicDemo ? '对照模型回答、Agent 工作流的识别质量与成本，查看逐题结果。' : '查看执行进度、逐题结果与 Wiki 回写状态') + '</p></div><div class="actions"><a class="secondary" href="#/tasks/lift">生产对照项目</a><a class="secondary" href="#/tasks/control">单变量对照</a><a class="secondary" href="#/tasks/external">回传外部结果</a><a class="primary" href="#/tasks/new">' +
    icon('plus') +
    (u.publicDemo ? '发布任务' : '组装并运行') + '</a></div></div>' +
    (datasetId ? '<p class="archive-scope">评测集 · ' + esc(set?.name || datasetId) + ' <a class="text-link" href="#/tasks">查看全部任务</a></p>' : '') +
    '<div class="toolbar"><div class="filters" aria-label="筛选任务">' +
    [
      ['all', '全部'],
      ...(u.publicDemo ? [['archive','公开实测'], ['agent','Agent 与工具'], ['personal','我的任务']] : [['agent','Agent 与工具']]),
      ['active', '进行中'],
      ['finished', '已结束'],
      ['draft', '草稿'],
    ]
      .map(([k, n]) => '<button type="button" data-filter="' + k + '">' + n + '</button>')
      .join('') +
    '</div><label class="search"><span class="sr">搜索任务或模型</span><input type="search" placeholder="搜索任务或模型"></label></div><div class="panel table-wrap" data-list></div>';
  let filter = 'all';
  const query = root.querySelector('input');
  function draw() {
    root.querySelectorAll('[data-filter]').forEach((b) => {
      b.classList.toggle('selected', b.dataset.filter === filter);
      b.setAttribute('aria-pressed', b.dataset.filter === filter);
    });
    const rows = [...runs, ...drafts.map((d) => ({ ...d, status: 'draft', createdAt: d.updatedAt }))]
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .filter((r) => {
        const active = ['running', 'queued', 'stopping'].includes(r.status);
        return (
          (!datasetId || r.datasets?.some(d => d.id === datasetId) || r.datasetIds?.includes(datasetId)) &&
          (filter === 'all' || (filter === 'archive' && r.archived) || (filter === 'agent' && (r.kind === 'harness-evaluation' || r.source === 'native' || r.model?.runner === 'opencode')) || (filter === 'personal' && !r.archived) ||
           (filter === 'draft' && r.status === 'draft') || (filter === 'active' && active) ||
           (filter === 'finished' && !active && r.status !== 'draft')) &&
          [r.name, r.actor, r.model?.name, r.model?.controlSettings?.runner].filter(Boolean).join(' ').toLowerCase().includes(query.value.trim().toLowerCase())
        );
      });
    root.querySelector('[data-list]').innerHTML = rows.length
      ? '<table class="data-table"><thead><tr><th>任务 / 模型或方案</th><th>状态</th><th>已判分</th><th>评测结果</th><th>创建时间</th></tr></thead><tbody>' +
        rows
          .map((r) => {
            const draft = r.status === 'draft';
            return (
              '<tr><td><a href="#/tasks/' +
              (draft ? 'new?draft=' : '') +
              esc(r.id) +
              '">' +
              esc(r.name) +
              '</a><small>' +
              esc(r.kind === 'harness-evaluation' ? r.model?.name : r.actor || r.model?.name || '待发布') + ((r.source === 'native' || r.model?.runner === 'opencode') ? ' · ' + esc(r.model.controlSettings?.runner || r.model.runner) : '') + (r.archived ? ' · 公开实测' : '') +
              '</small></td><td>' +
              (draft ? pill('草稿') : r.kind === 'harness-evaluation' ? pill(r.outcome, harnessStatus[r.outcome]) : pill(r.status,r.status === 'stopping' ? '正在停止并归档' : undefined)) +
              '</td><td>' +
              (draft ? '—' : r.scored + ' / ' + r.total) +
              '</td><td>' +
              (r.kind === 'harness-evaluation' ? (r.score == null ? '未评分' : esc(r.score) + ' / 100') : pct(r.score)) +
              '</td><td>' +
              esc(date(r.createdAt)) +
              '</td></tr>'
            );
          })
          .join('') +
        '</tbody></table>'
      : '<div class="empty"><h3>没有符合条件的任务</h3><p>发布任务或调整筛选条件后，记录会出现在这里。</p></div>';
  }
  root.querySelectorAll('[data-filter]').forEach(
    (b) =>
      (b.onclick = () => {
        filter = b.dataset.filter;
        draw();
      }),
  );
  query.oninput = draw;
  draw();
}
async function editor(root, u, search, external) {
  const { esc, go, api } = u;
  const [sets, models, selections, drafts] = await Promise.all(
    ['datasets', 'models', 'selections', 'drafts'].map((x) => api(base + x)),
  );
  const draft = drafts.find((x) => x.id === search.get('draft'));
  const liftId = search.get('liftProject');
  const liftRole = search.get('liftRole');
  const lift = liftId ? await api(base + 'lift/' + encodeURIComponent(liftId)) : null;
  if (lift && (draft || search.has('baseline') || !['baseline','variant'].includes(liftRole)))
    throw Error('请从生产对照项目打开本次运行。');
  const baselineId = search.get('baseline');
  const variable = search.get('variable');
  const baseline = baselineId ? await api(base + 'runs/' + encodeURIComponent(baselineId)) : null;
  if (baseline) checkVariant(baseline, variable, external, sets,models.some(m=>m.id===baseline.model.id&&m.enabled&&m.openCode));
  const planId = search.get('plan');
  const plan = planId ? await api(base + 'runs/control-plans/' + encodeURIComponent(planId)) : null;
  if (plan && (!baseline || plan.baselineRunId !== baseline.id || plan.variable !== variable))
    throw Error('实验登记与基线或被测项不符，请回到单变量对照页。');
  const selected = baseline?.datasets.map(d=>d.id) || draft?.datasetIds || [lift?.datasetId || search.get('dataset')].filter(Boolean);
  const initial = baseline ? baseline.selection?.id : search.get('selection') || draft?.selectionId;
  const video = baseline?.model.videoInput || draft?.videoInput;
  const enabledModels = models.filter(m => m.enabled);
  const liftModels = lift ? enabledModels.filter(m => !m.builtin && m.modelId === lift.model && (external || liftRole === 'baseline' || m.openCode)) : [];
  if (liftRole === 'variant' && lift && !lift.bindings.some(b => b.role === 'baseline'))
    throw Error('先绑定已结束的裸模型任务，再执行框架变体。');
  if (lift && !sets.some(d => d.id === lift.datasetId && d.version === lift.datasetVersion && d.readyCount > 0))
    throw Error('项目冻结的题集版本已不可用。');
  if (lift && !external && !liftModels.length) throw Error('请先启用固定模型或回传外部真实答卷。');
  if (lift && !external && liftRole === 'variant' && (u.publicDemo || !/^OpenCode(?: 1\.19\.6)?$/i.test(lift.harness) ||
    lift.session !== 'fresh' || !liftModels.some(m => m.openCode) || Object.keys(sets.find(d => d.id === lift.datasetId)?.attachmentCounts || {}).length))
    throw Error('此条件需在外部执行，完成后回传真实答卷。');
  const modelId = lift ? (liftModels.length === 1 ? liftModels[0].id : '') : baseline?.model.id || draft?.modelId ||
    (u.publicDemo ? 'builtin:arithmetic' : enabledModels.length === 1 ? enabledModels[0].id : '');
  const teamExecution = !external && !u.publicDemo;
  const prompt = baseline?.model.prompt ?? draft?.prompt ?? '';
  const runner = lift ? (liftRole === 'variant' ? 'opencode' : 'direct') : baseline && variable==='runner' ? (baseline.model.runner==='opencode'?'direct':'opencode') : baseline?.model.runner || draft?.runner || 'direct';
  const option = (value, name, chosen) =>
    '<option value="' + esc(value) + '"' + (chosen ? ' selected' : '') + '>' + esc(name) + '</option>';
  root.innerHTML =
    '<div class="page-head"><div><a class="back" href="#/tasks">← 评测任务</a><h1>' +
    (baseline ? (plan ? '回传变体 B' : '配置变体 B') : external ? '回传外部结果' : teamExecution ? '组装并运行评测' : '发布评测任务') +
    '</h1></div>' +
    (!u.publicDemo && !external && !baseline && !lift ? '<a class="secondary" href="#/tasks/native' +
      (search.get('dataset') ? '?'+esc(new URLSearchParams({dataset:search.get('dataset')}).toString()) : '') + '">运行本机原生框架</a>' : '') +
    (external && !u.publicDemo && !baseline ? '<a class="text-link" href="#/tasks/new">在测试台组装并运行</a>' : '') + '</div>' +
    (lift ? '<div class="control-summary"><a class="text-link" href="#/tasks/lift?' + esc(new URLSearchParams({project:lift.id}).toString()) +
      '">返回生产对照项目</a> · ' + esc(lift.name) + ' · ' + (liftRole === 'baseline' ? '裸模型基线' : esc(lift.harness)) + '</div>' : '') +
    '<form class="panel pad stack" style="max-width:880px" data-task>' + baselinePanel(u, baseline, variable) + '<label class="field">任务名称<input name="name" required maxlength="160" value="' +
    esc(lift ? lift.name + ' · ' + (liftRole === 'baseline' ? '裸模型' : lift.harness) : baseline ? baseline.name + ' · B' : draft?.name || '') +
    '" placeholder="例如：仓储事件识别 · 第一轮"></label>' +
    '<label class="field"' + (!selections.length && !initial ? ' hidden' : '') + '>关联问询候选<select name="selection">' +
    option('', '不关联', !initial) +
    selections
      .map((s) => option(s.id, s.name + (s.version ? ' · ' + s.version : ''), s.id === initial))
      .join('') +
    '</select></label>' +
    (external
      ? '<div class="form-grid"><label class="field">外部方案名称<input name="solution" required maxlength="160" value="' + esc(baseline?.model.name || '') + '" placeholder="实际运行的工具或组合"></label><label class="field">方案版本与配置<input name="version" required maxlength="160" value="' + esc(baseline?.model.modelId || '') + '" placeholder="模型版本、工具版本或采样配置"></label><label class="field">方案组成与输入（可选）<textarea name="composition" maxlength="1200" placeholder="执行框架、使用的模型和工具、输入要求；纯工具流程可写无模型">' + esc(baseline?.model.composition || '') + '</textarea></label></div>' + externalFields(u,baseline,variable,search.get('setup')==='1',plan)
      : (teamExecution ? '<fieldset class="run-components"><legend>执行配置</legend>' : '') +
        '<label class="field">执行模型<select name="model">' +
        option('', '选择已启用的模型', !modelId) +
        (lift ? liftModels : enabledModels)
          .map((m) => option(m.id, m.name + ' · ' + m.modelId, m.id === modelId))
          .join('') +
        '</select></label>' +
        (!models.some((m) => m.enabled)
          ? '<p class="subtle">请先<a href="#/models/new">添加并启用评测模型</a>。</p>'
          : '') +
        (teamExecution && enabledModels.some(m=>m.openCode) ? '<label class="field">执行框架<select name="runner"' + (baseline?' disabled':'') + '>' +
          option('direct','团队执行器 v1',runner==='direct') + option('opencode','OpenCode 1.19.6',runner==='opencode') +
          '</select><small>OpenCode 通过管理员指定的本机模型运行无附件文本题。</small></label>' : '') +
        (teamExecution ? '<label class="field">任务提示词' + (baseline && variable === 'prompt' ? ' · 变体 B' : '（可选）') +
          '<textarea name="prompt" rows="2" maxlength="2000" placeholder="例如：只返回选项字母。"' +
          (baseline && variable !== 'prompt' ? ' readonly' : '') + '>' + esc(prompt) +
          '</textarea><small>' + (baseline && variable === 'prompt'
            ? '基线 A：' + esc(prompt || '只使用题面')
            : '这段指令会随每道题一起发给模型。留空时只使用题面。') + '</small></label></fieldset>' : '')) +
    '<fieldset class="set-picker"><legend>评测集版本</legend><div class="checks">' +
    (sets.length
      ? sets.filter(s=>(!baseline && !lift) || selected.includes(s.id))
          .map(
            (s) =>
              '<label class="check-row"><input type="checkbox" name="datasets" value="' +
              esc(s.id) +
              '" ' +
              (s.readyCount ? '' : 'disabled') +
              ' ' +
              (selected.includes(s.id) && s.readyCount ? 'checked' : '') +
              '><span>' +
              esc(s.name) +
              '<small class="muted"> · ' +
              esc(s.version.slice(0, 8)) +
              '</small></span><small>' +
              s.readyCount +
              ' / ' +
              s.sampleCount +
              ' 题可测</small></label>',
          )
          .join('')
      : '<p class="subtle">先在<a href="#/datasets">评测集</a>导入题包或装载公开题。</p>') +
    '</div></fieldset>' +
    '<p class="subtle" data-count></p>' +
    (!external ? '<details data-video-options hidden><summary>高级参数 · 视频输入</summary><div class="stack">' +
      '<label class="field">输入方式<select name="videoMode"><option value="direct">直接输入原视频</option><option value="frames"' +
      (video?.mode === 'frames' ? ' selected' : '') + '>均匀抽帧后输入图片</option><option value="provided-images"'+
      (video?.mode === 'provided-images' ? ' selected' : '')+'>使用随工单提供的代理图</option></select></label>' +
      '<label class="field" data-frame-field hidden>每段视频的抽帧张数<input name="frameCount" type="number" value="' +
      esc(video?.count ?? 4) + '" min="1" max="16" step="1"><small>把时长均分，取每段中点，按顺序发送画面和时间戳。音轨不随帧图发送。</small></label>' +
      '<p class="subtle" data-video-hint></p></div></details>' : '') +
    (u.publicDemo && !external ? '<div data-model-info></div>' : '') +
    planPanel(baseline, plan, external) +
    (external ? externalAnswerFields() : '') +
    '<p class="error" role="alert"></p><div class="actions"><button class="primary" type="submit">' +
    (external ? '核对并回传' : teamExecution ? (baseline ? '运行变体 B' : '开始运行') : '确认发布') +
    '</button>' +
    (!external && !baseline && !lift ? '<button type="button" class="secondary" data-draft>保存草稿</button>' : '') +
    '<a class="text-link" href="#/tasks">取消</a></div></form>';
  const form = root.querySelector('form'),
    error = form.querySelector('.error'),
    key = crypto.randomUUID?.() || 'run-' + Date.now() + '-' + Math.random().toString(16).slice(2);
  if (baseline) {
    form.elements.selection.disabled = true;
    form.querySelectorAll('[name=datasets]').forEach(el => { el.disabled = true; });
    if (!external) {
      form.elements.model.disabled = variable !== 'model';
      form.elements.videoMode.disabled = variable !== 'videoInput';
    }
  }
  if (lift) {
    form.querySelectorAll('[name=datasets]').forEach(el => { el.disabled = true; });
    if (!external) {
      form.elements.model.disabled = form.elements.model.options.length === 2 && !!form.elements.model.value;
      if (form.elements.runner) form.elements.runner.disabled = true;
    } else {
      const f = form.elements;
      f.solution.value = liftRole === 'baseline' ? '裸模型直连' : lift.harness;
      f['setup-harness'].value = liftRole === 'baseline' ? 'direct' : lift.harness;
      f['setup-model'].value = lift.model;
      f['setupSettings'].value = 'session=' + (liftRole === 'baseline' ? 'fresh' : lift.session);
      f.useSetup.checked = true;
      f.useSetup.disabled = true;
    }
  }
  if (form.elements.composition) {
    const syncSetup = () => {
      const active = !!baseline || form.elements.useSetup.checked;
      form.querySelector('[data-setup]').hidden = !active;
      form.elements.composition.closest('label').hidden = active;
    };
    syncSetup();
    if (form.elements.useSetup) form.elements.useSetup.onchange = syncSetup;
  }
  bindPlan(form,u,baseline,variable,plan,external);
  const ids = () => [...form.querySelectorAll('[name=datasets]:checked')].map((el) => el.value);
  function selectedAttachments() {
    const counts = {};
    for (const set of sets.filter(s => ids().includes(s.id)))
      for (const [mime,n] of Object.entries(set.attachmentCounts || {})) counts[mime] = (counts[mime] || 0) + n;
    return counts;
  }
  function counts() {
    const picked = sets.filter((s) => ids().includes(s.id));
    form.querySelector('[data-count]').textContent =
      '本次将评测 ' +
      picked.reduce((v, s) => v + s.readyCount, 0) +
      ' 题。仅执行素材可读、标准答案已确认的题目。';
    const mimeCounts = selectedAttachments();
    if (form.elements.runner) {
      const available=models.some(m=>m.id===form.elements.model.value&&m.openCode)&&!Object.keys(mimeCounts).length;
      form.elements.runner.querySelector('option[value=opencode]').disabled=!available;
      if (!available&&!baseline) form.elements.runner.value='direct';
    }
    const hasVideo = Object.keys(mimeCounts).some(mime => mime.startsWith('video/'));
    const panel = form.querySelector('[data-video-options]');
    const framed = hasVideo && form.elements.videoMode?.value === 'frames';
    const provided = hasVideo && form.elements.videoMode?.value === 'provided-images';
    if (panel) {
      panel.hidden = !hasVideo;
      panel.querySelector('[data-frame-field]').hidden = !framed;
      form.elements.frameCount.disabled = !framed || (!!baseline && variable !== 'videoInput');
      panel.querySelector('[data-video-hint]').textContent = provided ? '仅发送题面与本题已登记的 JPEG 图片。每道含视频题至少须附一张代理图。' : framed ? '需要模型支持图片输入。当前配置只影响本任务。' :
        '直接输入需要已开启视频输入的 Gemini 接口。';
    }
    const info = form.querySelector('[data-model-info]');
    if (info) {
      const model = models.find(m => m.id === form.elements.model.value);
      if (model?.builtin) info.innerHTML = '<p class="subtle">离线执行算式及常见订单计算，在浏览器中逐题判分。</p>';
      else if (model) {
        const assets = Object.entries(mimeCounts).filter(([mime])=>!provided || mime==='image/jpeg').map(([mime,n]) => framed && mime.startsWith('video/')
          ? n + ' 段视频提取的 ' + n * Number(form.elements.frameCount.value) + ' 张图片与时间戳' : n + ' 份 ' + mime);
        const files = assets.length ? '及附件（' + assets.join('、') + '）' : '（无附件）';
        const count = picked.reduce((n,s) => n+s.readyCount,0);
        info.innerHTML = '<label class="check-row"><input type="checkbox" name="remoteConsent"> <span>同意将 ' +
          count + ' 道题的输入' + esc(files) + '发送至 ' + esc(model.baseUrl) +
          '，由我的模型服务账户承担费用。</span></label>';
      }
      else info.replaceChildren();
    }
  }
  form.addEventListener('change', (e) => { if (['model','datasets','videoMode','frameCount'].includes(e.target.name)) counts(); });
  counts();
  const readAnswers = bindExternalAnswers(form, api, ids, error);
  let busy = false;
  async function submit(asDraft) {
    if (busy) return;
    const f = form.elements;
    if (!form.reportValidity()) return;
    const data = {
      name: f.name.value.trim(),
      modelId: f.model?.value,
      ...(teamExecution ? {prompt:f.prompt.value.trim(),runner:f.runner?.value || 'direct'} : {}),
      videoInput: form.querySelector('[data-video-options]')?.hidden === false
        ? (f.videoMode.value === 'frames' ? {mode:'frames',count:Number(f.frameCount.value)} : {mode:f.videoMode.value}) : undefined,
      ...(baseline ? {controlPlan:{baselineRunId:baseline.id,variable,...(plan ? {planId:plan.id} : {})}} : {}),
      datasetIds: ids(),
      selectionId: f.selection.value,
      requestId: key,
    };
    busy = true;
    error.textContent = '';
    form.querySelectorAll('.actions button').forEach((b) => (b.disabled = true));
    try {
      if (asDraft) {
        await api(base + 'drafts', post({ ...data, id: draft?.id }));
        u.notify('草稿已保存');
        go('tasks');
        return;
      }
      if (!data.datasetIds.length) throw Error('请选择至少一个有可测题目的评测集。');
      if (teamExecution && baseline && variable === 'prompt' && data.prompt === (baseline.model.prompt || ''))
        throw Error('变体 B 的提示词与基线 A 相同。请修改提示词后运行。');
      if (external) {
        if (baseline && !plan) throw Error('请先登记本轮变体配置，再回传运行结果。');
        const externalSetup = readSetup(form, plan);
        const outputs = readAnswers();
        const r = await api(
          base + 'runs/external',
          post({ ...data, externalSetup, solutionName: f.solution.value, solutionVersion: f.version.value, solutionDetails: externalSetup ? '' : f.composition.value.trim(), outputs }),
        );
        go('tasks/' + r.id + (lift ? '?' + new URLSearchParams({liftProject:lift.id,liftRole}) : ''));
      } else {
        if (!data.modelId) throw Error('请选择执行模型。');
        const target = models.find(m => m.id === data.modelId);
        if (u.publicDemo && !target?.builtin) {
          if (!f.remoteConsent?.checked) throw Error('请先核对服务地址并确认使用自己的模型额度。');
          data.destination = target.baseUrl;
          data.attachmentCounts = selectedAttachments();
          if (data.videoInput?.mode==='provided-images') data.attachmentCounts=Object.fromEntries(Object.entries(data.attachmentCounts).filter(([mime])=>mime==='image/jpeg'));
        }
        const r = await api(base + 'runs', post({ ...data, draftId: draft?.id }));
        go('tasks/' + r.id + (lift ? '?' + new URLSearchParams({liftProject:lift.id,liftRole}) : ''));
      }
    } catch (e) {
      error.textContent = e.message;
    } finally {
      busy = false;
      form.querySelectorAll('.actions button').forEach((b) => (b.disabled = false));
    }
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    submit(false);
  };
  const save = form.querySelector('[data-draft]');
  if (save) save.onclick = () => submit(true);
}
async function detail(root, u, id, search) {
  const { esc, api, pill, date } = u;
  let timer,
    alive = true,
    page = 0,
    filter = 'all',
    expanded = 0,
    oldStatus = '';
  const encode = encodeURIComponent;
  async function refresh() {
    const r = await api(base + 'runs/' + encode(id));
    if (!root.isConnected || !alive) return;
    const running = ['running', 'queued'].includes(r.status);
    const stamp = JSON.stringify([r.status, r.processed, r.evidenceStatus]);
    function paint() {
      const missed = r.items.filter(i => i.deliveryOutcome === 'no-delivery').length;
      const filtered = r.items.filter(i => filter === 'all' || (i.deliveryOutcome === 'no-delivery' ? 'no-delivery' : i.status) === filter);
      const pages = Math.max(1, Math.ceil(filtered.length / 15));
      page = Math.min(page, pages - 1);
      const categories = new Map();
      for (const i of r.items) {
        const k = i.category || '未分类',
          c = categories.get(k) || [0, 0];
        if (i.status === 'passed') c[0]++;
        if (i.status === 'passed' || i.status === 'failed') c[1]++;
        categories.set(k, c);
      }
      root.innerHTML =
        '<div class="page-head task-result-head"><div>' + (search.get('liftProject')
          ? '<a class="back" href="#/tasks/lift?' + esc(new URLSearchParams({project:search.get('liftProject'),run:id,role:search.get('liftRole') || ''}).toString()) + '">← 返回项目并绑定任务</a>'
          : '<a class="back" href="#/tasks">← 评测任务</a>') + '<h1>' +
        esc(r.name) +
        '</h1><p>' +
        esc(r.model.name) +
        ' · ' +
        esc(r.model.evaluationVersion || r.model.modelId) +
        (r.model.videoInput?.mode === 'direct' ? ' · 原视频直接输入' : '') +
        ' · ' +
        esc(date(r.createdAt)) +
        '</p></div><div class="actions">' +
        pill(r.status) +
        (usableBaseline(r) ? '<a class="secondary" href="#/tasks/control?baseline='+encode(r.id)+'">以此为基线</a>' : '') +
        (running ? '<button class="secondary" data-cancel>停止任务</button>' : '') +
        '</div></div>' +
        '<div class="stats">' +
        [
          ['正确率', pct(r.score), r.passed + ' 题正确 / ' + r.scored + ' 题已判分'],
          ['任务进度', r.processed + ' / ' + r.total, (missed ? missed + ' 题未交付' : '') + ((!missed || r.errors > missed) ? (missed ? ' · ' : '') + (r.errors - missed) + ' 题调用失败' : '')],
          [
            '执行方式',
            r.model.runner === 'opencode' ? r.model.controlSettings.runner : r.archived ? '本机模型推理' : r.source === 'offline' ? '本地规则' : r.source === 'external' ? '外部回传' : '模型直连',
            r.datasets.length + ' 个评测集版本',
          ],
          [
            '知识留存',
            evidenceLabels[r.evidenceStatus] || '等待回写',
            r.archived ? '可查看本轮逐题输出与耗时' : r.evidenceStatus === 'browser' ? '仅在当前浏览器保存本次评测记录' : r.evidenceStatus === 'unmapped' ? '题目缺少匹配的能力维度' : '仅绑定本次版本与评测范围',
          ],
        ]
          .map(
            ([k, v, n], i) =>
              '<div class="stat"><span class="label">' +
              k +
              '</span><strong class="value" ' +
              (i > 1 ? 'style="font-size:22px"' : '') +
              '>' +
              (i === 3 && !u.publicDemo && ['saved', 'partial'].includes(r.evidenceStatus)
                ? '<a class="text-link" href="#/wiki?' + esc(new URLSearchParams({id:'run:' + r.id}).toString()) +
                  '" aria-label="打开本次评测的 Wiki 证据">' + esc(v) + ' →</a>'
                : esc(v)) +
              '</strong><small>' +
              esc(n) +
              '</small></div>',
          )
          .join('') +
        '</div>' +
        controlReport(u, r) +
        (!u.publicDemo && r.source === 'direct' && !r.control && r.model.prompt
          ? '<section class="panel pad"><h2>本次执行配置</h2><details><summary>查看任务提示词</summary><pre class="run-prompt">' +
            esc(r.model.prompt) + '</pre></details></section>' : '') +
        (r.archived ? '<section class="panel archive-method"><h2>实测方法</h2><p>' + esc(r.methodology) +
          '</p><p><a class="text-link" target="_blank" rel="noreferrer" href="' + esc(r.model.cardUrl || r.model.url) + '">' +
          esc(r.model.name) + ' · 模型来源 ↗</a></p>' +
          (r.systemPrompt ? '<details><summary>查看本轮系统提示词</summary><pre>' + esc(r.systemPrompt) + '</pre></details>' : '') +
          '</section>' : '') +
        '<section class="panel pad"><div class="panel-head" style="padding:0 0 12px"><h2>评测范围</h2>' +
        (r.evidenceStatus === 'failed' ? '<button class="secondary" data-sync>重试回写</button>' : '') +
        '</div><div class="row wrap">' +
        r.datasets
          .map(
            (d) =>
              '<a class="secondary" href="#/datasets/' +
              esc(d.id) +
              '">' +
              esc(d.name) +
              ' · ' +
              esc(d.version.slice(0, 8)) +
              ' · ' +
              d.count +
              ' 题' +
              (d.skipped ? '（跳过 ' + d.skipped + '）' : '') +
              '</a>',
          )
          .join('') +
        '</div>' +
        (r.selection
          ? '<div class="entry">来源候选：<a href="#/inquiry/' +
            esc(r.selection.reportId) +
            '">' +
            esc(r.selection.name) +
            ' · 查看问询报告</a></div>'
          : '') +
        '<div class="row wrap" style="margin-top:12px">' +
        [...categories]
          .map(([k, c]) => '<span class="pill">' + esc(k) + ' · ' + c[0] + '/' + c[1] + ' 答对</span>')
          .join('') +
        '</div></section>' +
        '<div class="toolbar"><h2>逐题结果</h2><label class="field">筛选结果<select data-filter>' +
        [
          ['all', '全部结果'],
          ['failed', '答错'],
          ['passed', '答对'],
          ...(missed ? [['no-delivery', '未交付']] : []),
          ['error', '调用失败'],
        ]
          .map(
            ([k, n]) =>
              '<option value="' + k + '" ' + (k === filter ? 'selected' : '') + '>' + n + '</option>',
          )
          .join('') +
        '</select></label></div>' +
        '<section class="panel pad">' +
        (filtered.length
          ? filtered
              .slice(page * 15, page * 15 + 15)
              .map((i, j) => {
                const ix = page * 15 + j;
                const media = (i.attachments || [])
                  .filter((a) => a.readable)
                  .map((a) => {
                    if (u.publicDemo) return '<a href="#/datasets/' + encode(i.datasetId) + '">' + esc(a.name) + ' · 查看题集附件</a>';
                    const src = base + 'datasets/' + encode(i.datasetId) + '/assets/' + encode(a.id);
                    return a.mime?.startsWith('video/')
                      ? '<video class="media" preload="none" controls src="' + src + '"></video>'
                      : a.mime?.startsWith('image/')
                        ? '<img class="media" loading="lazy" alt="' +
                          esc(a.name) +
                          '" src="' +
                          src +
                          '">'
                        : '';
                  })
                  .join('');
                return (
                  '<details data-index="' +
                  ix +
                  '" ' +
                  (ix === expanded ? 'open' : '') +
                  '><summary>' +
                  esc(i.sampleId) +
                  ' · ' +
                  esc(i.category || '未分类') +
                  '　' +
                  pill(i.status, i.deliveryOutcome === 'no-delivery' ? '未交付 · 未评分' : i.status === 'failed' ? '答错' : undefined) +
                  '</summary><div class="stack" style="padding-top:12px"><div class="pre">' +
                  esc(i.sentInput ?? i.input) +
                  '</div>' +
                  media +
                  (i.frameInputs || []).map(trace => '<p>抽帧时刻（秒） · ' + esc(trace.seconds.map(t => t.toFixed(3)).join('、')) + '</p>').join('') +
                  (i.providedImageInputs || []).map(a=>'<p>代理图 · '+esc(a.name)+' · SHA-256 <code>'+esc(a.sha256)+'</code></p>').join('') +
                  (i.runnerTrace ? '<p>' + esc(i.runnerTrace.runner + ' · ' + i.runnerTrace.requests + ' 次模型请求 · ' +
                    i.runnerTrace.tools + ' 次工具调用 · ' + i.usage.total_tokens + ' tokens · ' + i.runnerTrace.reportedModel) + '</p>' : '') +
                  '<div class="result-pair"><div><small>标准答案</small><pre>' +
                  esc(display(i.expected)) +
                  '</pre></div><div><small>' + (i.deliveryOutcome === 'no-delivery' ? '未交付原因（执行者填报）' : '模型原始回答') + '</small><pre>' +
                  esc(i.deliveryOutcome === 'no-delivery' ? i.deliveryReason : (i.rawOutput ?? i.output) || i.error || (r.archived ? '（空回答）' : '等待输出')) +
                  '</pre></div></div>' +
                  (r.archived && i.rawOutput !== undefined && i.rawOutput !== i.output
                    ? '<p class="archive-graded">用于判分的答案 <strong>' + esc(i.output || '未提取到答案') + '</strong></p>' : '') +
                  '<small class="muted">' +
                  esc(({ exact:'文本匹配', choice:'选项匹配', numeric:'数值匹配', sequence:'顺序匹配', json:'结构化 JSON 匹配' })[i.rule] || i.rule) +
                  ' · ' +
                  (i.durationMs == null ? '未记录耗时' : i.durationMs + ' ms') +
                  '</small></div></details>'
                );
              })
              .join('')
          : '<p class="empty">没有符合筛选条件的题目。</p>') +
        (pages > 1
          ? '<div class="pages"><button class="secondary" data-prev ' +
            (page ? '' : 'disabled') +
            '>上一页</button>' +
            (page + 1) +
            ' / ' +
            pages +
            '<button class="secondary" data-next ' +
            (page < pages - 1 ? '' : 'disabled') +
            '>下一页</button></div>'
          : '') +
        '</section>';
      mountControlPairs(root,u,r);
      root.querySelector('[data-filter]').onchange = (e) => {
        filter = e.target.value;
        page = 0;
        expanded = 0;
        paint();
      };
      root.querySelectorAll('details[data-index]').forEach(
        (el) =>
          (el.ontoggle = () => {
            if (el.open) expanded = Number(el.dataset.index);
          }),
      );
      for (const [k, delta] of [
        ['prev', -1],
        ['next', 1],
      ]) {
        const b = root.querySelector('[data-' + k + ']');
        if (b)
          b.onclick = () => {
            page += delta;
            paint();
          };
      }
      const cancel = root.querySelector('[data-cancel]');
      if (cancel)
        cancel.onclick = async () => {
          cancel.disabled = true;
          try {
            await api(base + 'runs/' + id + '/cancel', post({}));
            clearTimeout(timer);
            await refresh();
          } catch (e) {
            u.notify(e.message);
          }
        };
      const sync = root.querySelector('[data-sync]');
      if (sync)
        sync.onclick = async () => {
          try {
            await api(base + 'runs/' + id + '/sync', post({}));
            await refresh();
          } catch (e) {
            u.notify(e.message);
          }
        };
    }
    if (stamp !== oldStatus) {
      oldStatus = stamp;
      paint();
    }
    if (running || (['completed', 'partial'].includes(r.status) && r.evidenceStatus === 'pending'))
      timer = setTimeout(() => refresh().catch((e) => u.notify(e.message)), 1000);
  }
  await refresh();
  return () => {
    alive = false;
    clearTimeout(timer);
  };
}
