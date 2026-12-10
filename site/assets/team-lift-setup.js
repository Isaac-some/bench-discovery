import { nativeId, toolkitDetails, toolkitPicker, bindToolkitPicker } from './team-native-ui.js';
import { parseObservationSeconds, observationSummary, checkpointEditor, bindCheckpointEditor } from './team-lift-timing-ui.js';
const apiPath = '/api/team/lift';
const projectPath = id => '#/tasks/lift?' + new URLSearchParams({ project: id });
const post = data => ({ method: 'POST', body: JSON.stringify(data) });
const pageHead = (title, note) =>
  '<div class="page-head"><div><a class="back" href="#/tasks">← 评测任务</a><h1>' + title + '</h1><p>' + note + '</p></div></div>';

function options(u, rows, current) {
  return rows.map(([value, label]) =>
    '<option value="' + u.esc(value) + '"' + (value === current ? ' selected' : '') + '>' + u.esc(label) + '</option>').join('');
}

function numberField(name, label, { min = 0, step = 'any', hint = '' } = {}) {
  return '<label class="field">' + label + '<input type="number" name="' + name + '" step="' + step +
    '" min="' + min + '">' + (hint ? '<small>' + hint + '</small>' : '') + '</label>';
}

function savedProjects(u, projects) {
  if (!projects.length) return '';
  return '<section class="lift-directory" aria-label="已登记项目"><h2>已登记项目 <small>' + projects.length + '</small></h2><div class="lift-project-list">' +
    projects.map(p => {
      const ids = [...new Set(p.bindings.filter(b => b.role === 'baseline').map(b => b.runId))];
      return '<div class="control-plan"><div><strong>' + u.esc(p.name) + '</strong><small>' + u.esc(p.model) +
        ' · ' + u.esc(p.harness) + ' · ' + u.esc(sessionLabels[p.session]) + '</small>' +
        (ids.length ? '<small>裸模型任务 · ' + ids.map(id => '<a class="text-link" href="' + u.esc(runPath(id)) + '">' +
          u.esc(id) + '</a>').join(' · ') + '</small>' : '') + '</div><a class="text-link" href="' + u.esc(projectPath(p.id)) +
        '">打开项目<span class="sr"> · ' + u.esc(p.name) + '</span></a></div>';
    }).join('') + '</div></section>';
}

function datasetOptions(u, sets, current) {
  return options(u, [['', '选择评测集和版本'], ...sets.filter(d => !d.archived && d.readyCount > 0)
    .map(d => [d.id, d.name + ' · ' + d.version + ' · ' + d.readyCount + ' 题可测'])], current);
}

function formInputs(form) {
  const text = name => form.elements.namedItem(name).value.trim();
  const number = name => text(name) === '' ? null : Number(text(name));
  return { text, number };
}

const scenarioLabels = {
  monthlyVolume: '月均业务量（单）', laborHourly: '人工时薪', manualMinutes: '全人工每单工时（分钟）',
  reviewMinutes: '使用框架后每单人工复核与返工（分钟）', frameworkUnitCost: '使用框架每单模型及计算费',
  developmentCost: '定制流程一次性开发费', maintenanceMonthly: '定制流程每月固定维护费',
  customMinutes: '定制后每单人工复核与返工（分钟）', customUnitCost: '定制流程每单模型及计算费',
  months: '开发费用摊销期（月）',
};

function scenarioFields() {
  return '<details class="lift-extra"><summary>生产成本与回本情景（选填）</summary>' +
    '<p class="subtle">金额使用同一币种。可填项目预算或预估值，未知留空，实测工时及费用在结果页单独记录。</p>' +
    '<label class="field">情景币种<select name="currency"><option value="CNY">人民币 CNY</option><option value="USD">美元 USD</option></select></label>' +
    '<div class="control-grid">' + Object.entries(scenarioLabels).map(([key, title]) =>
      numberField(key, title, ['monthlyVolume','months'].includes(key) ? { min: 1, step: 1 } : {})).join('') +
    '</div></details>';
}

async function previewCosts(u, scenario) {
  if (!scenario || !Object.keys(scenarioLabels).some(k => scenario[k] != null)) return '';
  const {modelLiftScenario} = await import('./team-lift-core.js');
  const amounts = modelLiftScenario(scenario);
  const money = n => n == null ? '待补假设' : new Intl.NumberFormat('zh-CN', {style:'currency',currency:scenario.currency}).format(n);
  const volume = amounts.breakEvenVolume;
  return '<details class="lift-extra" open><summary>生产情景试算 · ' + u.esc(scenario.currency) + '</summary>' +
    '<div class="control-grid">' + [['全人工月成本',money(amounts.manualMonthly)],['框架及人工月成本',money(amounts.frameworkMonthly)],
      ['定制流程月成本',money(amounts.customMonthly)],['定制相对框架的回本月量',volume == null ? '尚无可算的临界量' : Math.ceil(volume) + ' 单/月']].map(
        ([label,value]) => '<div class="control-fixed"><small>' + label + '</small><strong>' + u.esc(value) + '</strong></div>').join('') +
    '</div><small class="subtle">使用所填的成本与用量假设。实测账单在绑定运行时另行登记。</small></details>';
}

export async function mountLiftSetup(root, u, search) {
  const id = search.get('project');
  if (id) {
    const [project, runs] = await Promise.all([u.api(apiPath + '/' + encodeURIComponent(id)), u.api('/api/team/runs')]);
    return showProject(root, u, project, runs, search);
  }
  const [projects, datasets, models, native] = await Promise.all([u.api(apiPath),u.api('/api/team/datasets'),
    u.api('/api/team/models'),u.publicDemo ? null : u.api('/api/team/native-runners')]);
  const from = search.get('from');
  const previous = from ? await u.api(apiPath + '/' + encodeURIComponent(from)) : null;
  return showSetup(root, u, projects.projects, datasets, models, previous, search.get('dataset'),native?.toolkits || []);
}

const sessionLabels = {fresh: '新会话 · 冷启动', persistent: '新会话 · 加载项目记忆'};
const harnessExamples = ['Hermes Agent', 'Claude Code', 'OpenCode', 'Codex CLI', 'DeepSeek Harness', '多轮直连'];

function showSetup(root, u, projects, datasets, models, previous, initialDataset,toolkits) {
  const usableModels = [...new Set(models.filter(m => m.enabled && !m.builtin).map(m => m.modelId).filter(Boolean))];
  const header = pageHead('生产对照项目', '先跑裸模型，再用同一模型和工单对照框架或会话记忆。');
  const sidebar = '<aside class="lift-directory-wrap">' + savedProjects(u,projects) +
    '<section class="lift-directory"><h2>已有业务实测</h2><div class="stack">' +
    '<a class="text-link" href="#/discover?view=harnesses">原片标注与分镜 · 框架对照</a>' +
    '<a class="text-link" href="#/discover?view=harnesses&amp;sports=all">体育裁剪与看图 · DeepSeek Flash</a></div></section></aside>';
  if (!datasets.some(d => !d.archived && d.readyCount > 0)) {
    root.innerHTML = header + '<div class="lift-workspace"><section class="panel pad stack lift-empty"><h2>先添加可执行的评测集</h2>' +
      '<p>导入带标准答案和评分规则的业务工单，供裸模型和框架使用同一版本作答。</p>' +
      '<div><a class="primary" href="#/datasets?upload=1&amp;from=lift">导入评测集</a> <a class="text-link" href="#/datasets">查看已有题集</a></div></section>' +
      sidebar + '</div>';
    return;
  }
  root.innerHTML = header + '<div class="lift-workspace">' +
    '<form class="panel pad stack control-form" data-task><h2>登记新对照</h2>' +
    '<label class="field">项目名称<input name="name" required maxlength="160" placeholder="例如 体育审核 · Hermes 首轮" value="' +
    u.esc(previous ? previous.name + ' · 新对照' : '') + '"></label>' +
    '<div class="form-grid"><label class="field">冻结评测集<select name="datasetId" required>' +
    datasetOptions(u, datasets, previous?.datasetId || initialDataset) + '</select><small><a href="#/datasets">管理评测集和素材</a></small></label>' +
    '<label class="field">固定模型 ID<input name="model" list="lift-models" required maxlength="250" placeholder="供应商返回的模型标识" value="' +
    u.esc(previous?.model || '') + '"><datalist id="lift-models">' + options(u, usableModels.map(m => [m,m])) +
    '</datalist><small><a href="#/models">查看已配置模型</a></small></label></div>' +
    '<fieldset class="run-components"><legend>裸模型之后的对照条件</legend>' +
    '<div class="form-grid"><label class="field">第二阶段执行方式<input name="harness" list="lift-harnesses" required maxlength="160" placeholder="选择框架或填写实际执行方式" value="' +
    u.esc(previous?.harness || '') + '"><datalist id="lift-harnesses">' + options(u, harnessExamples.map(h => [h,h])) +
    '</datalist></label><label class="field">第二阶段会话<select name="session">' +
    options(u, Object.entries(sessionLabels), previous?.session || 'fresh') + '</select></label></div>' +
    (u.publicDemo ? '' : toolkitPicker(toolkits,u))+
    '<small class="subtle" data-memory hidden>可从冷启动项目复用裸模型答卷。另记录原生记忆写入、加载与人工重新讲解次数。</small></fieldset>' +
    '<details class="lift-extra"><summary>通过门槛、观察时刻与业务约定</summary><div class="form-grid"><label class="field">单题通过分数（满分 100）<input name="passScore" type="number" min="0" max="100" required step="any" value="' +
    u.esc(previous?.passScore ?? 100) + '"></label><label class="field">业务约定（选填）<input name="notes" maxlength="600" placeholder="交付条件、规则版本或人工介入方式" value="' +
    u.esc(previous?.notes || '') + '"></label><label class="field full">预定观察时刻（秒）<input name="observationSeconds" value="' +
    u.esc((previous?.observationSeconds || []).join(', ')) + '" placeholder="例如 30, 60, 120"><small>用逗号或空格分隔。两组都按这些时刻核对交付。</small></label></div></details>' + scenarioFields() +
    '<p class="error" role="alert"></p><div><button class="primary" type="submit">预检对照配置</button></div>' +
    '<div data-preview aria-live="polite"></div></form>' + sidebar + '</div>';

  const form = root.querySelector('form'), preview = form.querySelector('[data-preview]'), error = form.querySelector('[role=alert]');
  const fields = formInputs(form);
  const selectedToolkit=u.publicDemo?()=>null:bindToolkitPicker(form,toolkits,u,previous?.toolkit);
  if (previous?.scenario) {
    for (const [key,value] of Object.entries(previous.scenario))
      if (value != null && form.elements.namedItem(key)) form.elements.namedItem(key).value = value;
  }
  const memoryHelp = () => { form.querySelector('[data-memory]').hidden = fields.text('session') !== 'persistent'; };
  form.elements.session.onchange = memoryHelp;
  memoryHelp();
  let revision = 0;
  form.oninput = () => { revision++; preview.replaceChildren(); error.textContent = ''; };
  form.onsubmit = async e => {
    e.preventDefault();
    const check = ++revision;
    preview.replaceChildren();
    error.textContent = '';
    const data = Object.fromEntries(['name','datasetId','model','harness','session','notes'].map(k => [k,fields.text(k)]));
    data.passScore = fields.number('passScore');
    const toolkit=selectedToolkit();
    if (toolkit) data.toolkit=toolkit;
    try {
      const times = parseObservationSeconds(fields.text('observationSeconds'));
      if (times.length) data.observationSeconds = times;
      const scenario = readScenario(form);
      if (scenario) data.scenario = scenario;
      const result = await u.api(apiPath + '/preflight', post(data));
      if (check !== revision || !form.isConnected) return;
      const plan = result.plan;
      const costs = await previewCosts(u, plan.scenario);
      if (check !== revision || !form.isConnected) return;
      preview.innerHTML = '<section class="control-summary stack"><h2>预检结果</h2><p>' + u.esc(plan.model) + ' · ' +
        u.esc(datasets.find(d => d.id === plan.datasetId)?.name || plan.datasetId) + ' · 版本 ' + u.esc(plan.datasetVersion) + ' · ' + u.esc(plan.sampleIds.length) + ' 道可测题' +
        '</p><p>裸模型 → ' + u.esc(plan.harness) + ' · ' + u.esc(sessionLabels[plan.session]) + '</p>' + observationSummary(plan.observationSeconds,u) +
        (plan.toolkit ? toolkitDetails(plan.toolkit,u) : '')+
        (result.warnings?.length ? '<ul>' + result.warnings.map(x => '<li>' + u.esc(x) + '</li>').join('') + '</ul>' : '') + costs +
        '<p class="subtle">登记后可打开执行入口或绑定真实回传的任务。预检和登记均不调用模型。</p>' +
        '<div><button type="button" class="primary">冻结并登记项目</button></div></section>';
      const submit = preview.querySelector('button');
      submit.focus();
      submit.onclick = async () => {
        if (check !== revision) return;
        submit.disabled = true;
        error.textContent = '';
        try {
          const saved = await u.api(apiPath, post(data));
          u.go('tasks/lift?' + new URLSearchParams({project:saved.id}));
        } catch (err) { error.textContent = err.message; submit.disabled = false; }
      };
    } catch (err) { if (check === revision) error.textContent = err.message; }
  };
}

const roleLabels = {baseline:'裸模型基线', variant:'框架变体'};
const runPath = id => '#/tasks/' + encodeURIComponent(id);
function readScenario(form) {
  const f = formInputs(form);
  const values = Object.fromEntries(Object.keys(scenarioLabels).map(k => [k, f.number(k)]).filter(([,v]) => v != null));
  return Object.keys(values).length ? { currency: f.text('currency'), ...values } : null;
}

function taskLink(project, role, route) {
  return '#/tasks/' + route + '?' + new URLSearchParams({liftProject:project.id,liftRole:role, dataset:project.datasetId,
    ...(route === 'external' ? {setup:'1'} : {})});
}

function runOptions(u, runs, project) {
  return options(u, [['','选择同题集的已结束任务'], ...runs.filter(r =>
    ['direct','external','native'].includes(r.source) && r.memoryMode !== 'teach' && ['completed','partial','failed','cancelled'].includes(r.status) &&
      r.datasets?.length === 1 && r.datasets[0].id === project.datasetId && r.datasets[0].version === project.datasetVersion
  ).map(r => [r.id, r.name + ' · ' + (r.source === 'external' ? '外部回传' : '平台执行') + ' · ' + r.id])]);
}

async function showProject(root, u, p, runs, search) {
  const [allModels, list, datasets] = await Promise.all([u.api('/api/team/models'), u.api(apiPath), u.api('/api/team/datasets')]);
  const dataset = datasets.find(d => d.id === p.datasetId && d.version === p.datasetVersion);
  const registered = allModels.filter(m => m.enabled && !m.builtin && m.modelId === p.model);
  const hermesMemory = !u.publicDemo && p.session === 'persistent' && nativeId(p.harness)==='hermes';
  const memoryState = p.nativeMemory;
  const nativeArm = !u.publicDemo && (p.session === 'fresh' ? Boolean(nativeId(p.harness)) : hermesMemory && memoryState?.status==='ready');
  function teachingPanel() {
    if (!hermesMemory) return '';
    const task = memoryState?.runId ? '<a class="text-link" href="'+u.esc(runPath(memoryState.runId))+'">查看教学任务与回执</a>' : '';
    const start = '<a class="secondary" href="'+u.esc(taskLink(p,'variant','native')+'&memoryMode=teach')+'">填写简报并教学</a>';
    const label = ({ready:'项目记忆已写入',teaching:'教学运行中',empty:'尚未教学'})[memoryState?.status] || '状态待确认';
    return '<div class="control-summary"><h3>Hermes 首次教学</h3><p>'+label+'。教学单独留存，配对工单使用新会话。</p><div class="row wrap">'+
      (memoryState?.status==='empty'?start:'')+task+'</div></div>';
  }
  const memoryTools = p.session === 'persistent' ? await import('./team-lift-memory.js') : null;
  const refs = p.bindings || [];
  const baselineIds = new Set(refs.filter(b => b.role === 'baseline').map(b => b.runId));
  const shared = list.projects.filter(other => other.id !== p.id && other.bindings?.some(b => b.role === 'baseline' && baselineIds.has(b.runId)));
  const bindings = refs.length ? '<ul>' + refs.map(b => '<li>批次 ' + u.esc(b.batch) + ' · ' +
    u.esc(roleLabels[b.role]) + ' · <a class="text-link" href="' + u.esc(runPath(b.runId)) + '">' + u.esc(b.runId) + '</a></li>').join('') + '</ul>' :
    '<p class="subtle">尚未绑定任务。</p>';
  function stage(role) {
    const bare = role === 'baseline';
    const localReady = dataset && (bare ? registered.length > 0 : nativeArm);
    if (!bare && !baselineIds.size) return '<div class="control-summary"><strong>再跑 ' + u.esc(p.harness) +
      '</strong><p>' + u.esc(p.model) + ' · ' + u.esc(sessionLabels[p.session]) +
      '</p><small class="subtle">绑定本批裸模型任务后，开放框架执行与外部回传入口。</small></div>';
    return '<div class="control-summary"><strong>' + (bare ? '先跑裸模型' : '再跑 ' + u.esc(p.harness)) + '</strong><p>' +
      (bare ? u.esc(p.model) + ' · 直接作答' : u.esc(p.model) + ' · ' + u.esc(sessionLabels[p.session])) + '</p><div class="row wrap">' +
      (localReady ? '<a class="text-link" href="' + u.esc(taskLink(p,role,bare ? 'new' : 'native')) + '">' +
        (u.publicDemo ? '打开浏览器执行表单' : bare ? '打开本机执行表单' : hermesMemory ? '加载项目记忆运行 Hermes' : '运行本机原生框架') + '</a>' : '') +
      '<a class="text-link" href="' + u.esc(taskLink(p,role,'external')) + '">回传外部真实原答</a></div><small class="subtle">' +
      (localReady ? '打开表单后确认执行配置。' : (bare ? '当前没有启用的匹配模型。' : hermesMemory ? '首次教学完成并取得写入回执后，可从本机启动。' : '此条件需由外部框架执行后回传。')) +
      '</small></div>';
  }
  root.innerHTML = pageHead(u.esc(p.name), '已冻结的对照项目') +
    '<section class="panel pad stack"><h2 id="lift-configuration" tabindex="-1">冻结配置</h2><p>' +
    u.esc(p.model) + ' · ' + u.esc(p.harness) + ' · ' + u.esc(sessionLabels[p.session]) + '</p><p>' +
    '<a class="text-link" href="#/datasets/' + u.esc(encodeURIComponent(p.datasetId)) + '">查看评测集</a> · ' +
    u.esc(p.datasetVersion) + ' · ' + u.esc(p.sampleIds.length) + ' 道已冻结题 · 单题通过分数 ' + u.esc(p.passScore) + ' / 100</p>' +
    (p.notes ? '<p>' + u.esc(p.notes) + '</p>' : '') + observationSummary(p.observationSeconds,u) +
    (!u.publicDemo || p.toolkit ? toolkitDetails(p.toolkit,u) : '')+
    '<div class="row wrap"><a class="text-link" href="#/tasks/lift?' + u.esc(new URLSearchParams({from:p.id}).toString()) +
    '">复用配置建立新对照</a><a class="text-link" href="#/tasks/lift">查看所有项目</a></div></section>' +
    '<section class="panel pad stack"><h2>执行与绑定</h2><div><button type="button" class="secondary" data-input-bundle>下载冻结工单与附件</button>' +
    '<p class="subtle">裸模型和框架共用一份 ZIP，内含题面、作答格式、原始素材及可回传的空白答卷。</p>' +
    '<p class="error" data-bundle-error role="alert"></p></div>' + teachingPanel() + '<div class="control-grid">' + stage('baseline') + stage('variant') + '</div>' +
    bindings +
    (shared.length ? '<p>使用同一裸模型任务的对照 · ' + shared.map(other => '<a class="text-link" href="' + u.esc(projectPath(other.id)) + '">' +
      u.esc(other.name) + '</a>').join(' · ') + '</p>' : '') +
    '<form class="stack" data-bind data-task><div class="control-grid"><label class="field">配对批次<input name="batch" maxlength="64" value="1" required></label>' +
    '<label class="field">本次绑定<select name="role">' + options(u,Object.entries(roleLabels)) + '</select></label>' +
    '<label class="field">已结束的任务<select name="runId" required>' + runOptions(u,runs,p) + '</select></label></div>' +
    (memoryTools?.memoryEvidenceFields(p) || '') + checkpointEditor() +
    '<details><summary>登记本次运行实耗（选填）</summary><div class="control-grid">' +
    numberField('costUsd','已结算的总费用（美元）') + '<label class="field">费用来源<input name="costSource" placeholder="账单或回执编号"></label></div></details>' +
    '<div><button class="secondary" type="submit">绑定真实任务</button></div><p class="error" role="alert"></p></form></section>' +
    '<div data-lift-results></div>';
  const download = root.querySelector('[data-input-bundle]');
  const downloadError = root.querySelector('[data-bundle-error]');
  download.onclick = async () => {
    download.disabled = true;
    download.textContent = '正在核对并打包…';
    downloadError.textContent = '';
    try {
      const { frozenInputBundle } = await import('./team-lift-bundle.js');
      const datasetPath = '/api/team/datasets/' + encodeURIComponent(p.datasetId);
      const full = await u.api(datasetPath);
      const zip = await frozenInputBundle(p,full,async id => {
        const path = datasetPath + '/assets/' + encodeURIComponent(id);
        if (u.publicDemo) return u.api(path);
        const response = await fetch(path,{redirect:'error'});
        if (!response.ok) throw Error('附件读取失败。');
        return response.blob();
      }, async toolkit=>{
        if(u.publicDemo)throw Error('请从登记工具的团队工作区导出此版本。');
        const url='/api/team/native-toolkits/'+encodeURIComponent(toolkit.id)+'?'+new URLSearchParams({sha256:toolkit.sha256});
        const response=await fetch(url,{redirect:'error'});
        if(!response.ok)throw Error('无法取得已冻结的工具文件');
        return response.blob();
      });
      if (!root.isConnected) return;
      const link = document.createElement('a'), url = URL.createObjectURL(zip);
      link.href = url;
      link.download = 'BENCH-' + p.datasetId + '-' + p.datasetVersion + '.zip';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url),1000);
    } catch (err) { downloadError.textContent = err.message; }
    finally { download.disabled = false; download.textContent = '下载冻结工单与附件'; }
  };
  const form = root.querySelector('[data-bind]');
  const f = formInputs(form);
  function showMemoryFields() {
    const panel = form.querySelector('[data-memory-evidence]');
    if (panel) panel.hidden = panel.disabled = form.elements.role.value !== 'variant';
  }
  form.elements.role.onchange = showMemoryFields;
  function updateRole() {
    const hasBase = refs.some(b => b.batch === f.text('batch') && b.role === 'baseline');
    form.elements.role.querySelector('[value=variant]').disabled = !hasBase;
    form.elements.role.value = hasBase ? 'variant' : 'baseline';
    showMemoryFields();
  }
  form.elements.batch.oninput = updateRole;
  if (search.has('batch')) form.elements.batch.value = search.get('batch');
  updateRole();
  if (search.has('run')) {
    const requested = search.get('run');
    if ([...form.elements.runId.options].some(o => o.value === requested)) form.elements.runId.value = requested;
    if ([...form.elements.role.options].some(o => !o.disabled && o.value === search.get('role'))) form.elements.role.value = search.get('role');
  }
  showMemoryFields();
  const readCheckpoints = bindCheckpointEditor(form,p,runs,u);
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('button[type=submit]'), error = form.querySelector('[role=alert]');
    const data = Object.fromEntries(['batch','role','runId'].map(k => [k,f.text(k)]));
    const cost = f.number('costUsd');
    if (cost != null) { data.costUsd = cost; data.costSource = f.text('costSource'); }
    button.disabled = true;
    error.textContent = '';
    try {
      const checkpoints = readCheckpoints();
      if (checkpoints.length) data.checkpoints = checkpoints;
      const memory = data.role === 'variant' && memoryTools?.readMemoryEvidence(form);
      if (memory) data.memoryEvidence = memory;
      await u.api(apiPath + '/' + encodeURIComponent(p.id) + '/results',post(data));
      await mountLiftSetup(root, u, new URLSearchParams({project:p.id}));
    } catch (err) { error.textContent = err.message; button.disabled = false; }
  };
  const { mountLiftResults } = await import('./team-lift-results.js');
  const coldProjects = memoryTools ? await Promise.all(shared.filter(other => other.session === 'fresh' && other.model === p.model &&
    other.harness === p.harness && other.datasetId === p.datasetId && other.datasetVersion === p.datasetVersion)
    .map(other => u.api(apiPath + '/' + encodeURIComponent(other.id)).catch(() => null))) : [];
  mountLiftResults(root.querySelector('[data-lift-results]'),u,p,coldProjects.filter(Boolean));
}
