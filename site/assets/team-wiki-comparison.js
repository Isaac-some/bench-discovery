const arms = [['luna', 'Luna Max'], ['sol', 'Sol Medium']];
const versions = [['baseline', '旧版目录'], ...arms];
const layers = [['L0', 'L0 摘要'], ['taskIndex', 'L0 + L1 任务'], ['full', 'L0 + L1 + L2']];
const statusText = {
  running: '运行中', completed: '已完成', paused: '已暂停',
  pending: '等待开始', unknown: '状态待确认', invalid: '校验未通过',
};
const kindNames = {skill:'技能', paper:'论文', api:'API', mcp:'MCP', model:'模型', tool:'工具'};
const number = n => Number.isFinite(n) ? n.toLocaleString('zh-CN') : '—';
const clock = new Intl.DateTimeFormat('zh-CN', {
  timeZone:'Asia/Shanghai', month:'2-digit', day:'2-digit',
  hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false,
});
const time = value => value && Number.isFinite(Date.parse(value)) ? clock.format(new Date(value)) : '—';
const hit = row => row?.first > 0 && row.first <= 5;
const caseLink = id => '#/datasets/wiki-comparison?case=' + encodeURIComponent(id);

function snapshot({manifest:m, cases}, esc) {
  const kinds = Object.entries(m.kinds).map(([key, count]) => esc(kindNames[key] || key) + ' ' + number(count));
  const count = group => cases.filter(item => item.group === group).length;
  return `<details data-keep="snapshot" class="wc-snapshot">
    <summary>样本与判定依据　${number(m.size)} 条资料 · ${number(m.docs)} 段原文 · 工具 ${count('工具')} 题 · 研究 ${count('研究')} 题</summary>
    <p>按北京时间 ${time(m.asOf)} 的 Luna 评分快照取前 ${number(m.size)} 条。当时已评 ${number(m.assessed)} 条，其中 ${number(m.rankable)} 条可排名。当前目录初评完成，同分复排已暂停。对照名单保持冻结。</p>
    <p>${kinds.join('　')}。论文只提供研究思路，工具仍需实测和审核。对照结果不会改变线上索引或正式准入。</p>
    <p>AI 根据原文预先整理题目，尚无独立人工标注。每题指定一个目标和三个干扰项，其余结果未逐一判定。资料不足的条目不参加检索，目标缺失仍按未命中计。</p>
  </details>`;
}

function progress(id, label, arm, {esc, pill}) {
  const {accepted, total, status} = arm;
  const pct = total && Number.isFinite(accepted) ? (100 * accepted / total).toFixed(1).replace(/\.0$/, '') + '%' : '—';
  const flag = {invalid:'failed', paused:'partial'}[status] || status;
  const fields = [
    ['引文条数',number(arm.citations)],['资料不足',number(arm.insufficient)],
    ['开始时间', time(arm.startedAt)],
    ['最近更新', time(arm.updatedAt)], ['完成时间', time(arm.completedAt)],
  ];
  return `<article class="panel pad wc-arm wc-${id}">
    <div class="row between"><h2>${label}</h2>${pill(flag, statusText[status] || '状态待确认')}</div>
    <div class="wc-count"><strong>${number(accepted)}</strong><span>/ ${number(total)} 条已完成</span><b>${pct}</b></div>
    <progress value="${Number(accepted)}" max="${Number(total)}" aria-label="${label} 重建进度"></progress>
    <dl>${fields.map(([term,value]) => `<div><dt>${term}</dt><dd>${value}</dd></div>`).join('')}</dl>
  </article>`;
}

function metrics(heading, result, waiting) {
  if (!result) return `<tr><td>${heading}</td><td class="muted" colspan="6">${waiting}</td></tr>`;
  const {overall:m, group} = result;
  const ratio = set => number(set.hit5) + ' / ' + number(set.questions);
  return `<tr><td>${heading}</td><td><strong>${ratio(m)}</strong></td><td>${ratio(group.工具)}</td>
    <td>${ratio(group.研究)}</td><td>${number(m.wrongQuestions)}</td><td>${number(m.wrongSlots)}</td><td>${number(result.searchable)}</td></tr>`;
}

function replay(data, view, esc) {
  const allReady = arms.every(([id]) => data[id].full);
  const waiting = arm => arm.status === 'invalid' ? '校验未通过' : arm.status === 'completed' ? '等待回放' : '重建完成后回放';
  const rows = view === 'models'
    ? versions.map(([id,label]) => metrics(label, data[id].full, waiting(data[id])))
    : layers.map(([layer,label]) => metrics(label, data[view][layer], waiting(data[view])));
  const method = view === 'models'
    ? 'Luna Max 与 Sol Medium 采用相同的三层结构、题目和检索规则。模型和推理强度一起变化。旧版使用当时的目录文本，原文覆盖和写法也有差异。'
    : '复用同一份输出离线回放。先用摘要，再加入任务、输入输出和关键词，最后补入用法、限制和原文引文。标题、编号、类型和排序规则保持一致。';
  const changes = arms.filter(([id]) => data[id].full && (view === 'models' || view === id))
    .map(([id, label]) => {
      const links = keys => keys.map(key => `<a href="${caseLink(key)}">${esc(key)}</a>`).join(' ');
      return `<details data-keep="changes-${id}"><summary>${label} 完整三层与旧版相比，新增命中 ${data[id].gained.length} 题，失去命中 ${data[id].lost.length} 题</summary>
        <p>新增命中　${links(data[id].gained) || '无'}</p><p>失去命中　${links(data[id].lost) || '无'}</p></details>`;
    }).join('');
  return `<div class="row between wrap"><h2>检索结果</h2>
    <div class="filters" role="group" aria-label="对照方式">${[['models', '同层换模型'], ...arms.map(([key, name]) => [key, name + ' 分层'])].map(([key,label]) =>
      `<button type="button" data-view="${key}" class="${key === view ? 'selected' : ''}" aria-pressed="${key === view}">${label}</button>`).join('')}</div></div>
    <p class="wc-help">${method}</p>
    <div class="table-wrap"><table aria-label="前五命中及干扰项统计">
      <thead><tr><th>${view === 'models' ? '对照版本' : '参与检索的正文'}</th><th>前五命中</th><th>工具题命中</th><th>研究题命中</th><th>干扰题数</th><th>干扰次数</th><th>可检索条数</th></tr></thead>
      <tbody>${rows.join('')}</tbody></table></div>
    <p class="wc-help">${allReady ? '' : '<b>三组结果尚未齐全，暂不判断优劣。</b>'} 目标进入前五即命中。指定干扰项进入前五时，按涉及题数和出现次数分别统计，同题可以同时命中目标和干扰项。</p>
    ${changes}`;
}

function mountTask(host, data, ui, state) {
  host.innerHTML = `<div class="row between wrap wc-caption"><span>任务快照 · 北京时间 ${time(data.updatedAt)}</span><span>仅展示留存进度</span></div>
    <div class="wc-arms">${arms.map(([id, label]) => progress(id, label, data[id], ui)).join('')}</div>
    <section class="panel pad wc-replay"></section>
    <section class="panel pad wc-evidence">${snapshot(data,ui.esc)}</section>`;
  const section = host.querySelector('.wc-replay');
  section.innerHTML = replay(data, state.view, ui.esc);
  section.addEventListener('click', event => {
    const control = event.target.closest('button[data-view]');
    if (!control) return;
    state.view = control.dataset.view;
    section.innerHTML = replay(data, state.view, ui.esc);
    section.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  });
}

function questionDetail(data,c,{esc,pill}) {
  const ranking = versions.map(([id,label]) => {
    const row = data[id].full?.details.find(v => v.case === c.case);
    const position = row?.first ? '第 ' + number(row.first) + ' 位' : '未返回目标';
    return `<tr><td>${label}</td><td>${row ? pill(hit(row) ? 'passed' : 'unknown', position) : '待回放'}</td><td>${row ? row.wrongCount : '—'}</td></tr>`;
  });
  return `<p class="wc-meta">${esc(c.case)}　${esc(c.group)} · ${esc(c.area)}</p><h2>${esc(c.query)}</h2>
    <h3>同题检索结果</h3><div class="table-wrap"><table aria-label="指定目标在各版本的检索排名">
      <thead><tr><th>版本</th><th>目标排名</th><th>前五干扰项数</th></tr></thead>
      <tbody>${ranking.join('')}</tbody></table></div>`;
}

function mountDataset(host, data, ui, state) {
  const {cases, baseline} = data;
  const {esc} = ui;
  const old = new Map(baseline.full.details.map(row => [row.case, row]));
  const optionList = key => [...new Set(cases.map(c => c[key]))].map(value =>
    `<option>${esc(value)}</option>`).join('');
  host.innerHTML = `<section class="panel pad wc-filter">
      <div class="wc-options">
        <input type="search" aria-label="搜索题号或问题" placeholder="搜索题号或问题" name="search">
        <select aria-label="题型" name="group"><option value="">全部题型</option>${optionList('group')}</select>
        <select aria-label="领域" name="area"><option value="">全部领域</option>${optionList('area')}</select>
        <select aria-label="旧版目录检索表现" name="outcome"><option value="">旧版全部结果</option><option value="hit">旧版前五命中</option>
          <option value="miss">旧版前五未命中</option><option value="wrong">旧版出现干扰项</option></select>
        <button type="button" class="secondary">重置</button>
      </div>${snapshot(data, esc)}</section>
    <div class="wc-browser">
      <section class="panel wc-index"><div class="row between"><h2>题目列表</h2><span role="status" class="muted"></span></div>
        <div class="wc-list"></div></section>
      <article class="panel pad wc-question" aria-label="题目证据和排名"></article>
    </div>`;
  const options = host.querySelector('.wc-options');
  const list = host.querySelector('.wc-list');
  const detail = host.querySelector('.wc-question');
  const counter = host.querySelector('[role=status]');
  function show(id) {
    const c = cases.find(row => row.case === id);
    state.selected = c?.case;
    let current;
    for (const button of list.children) {
      const chosen = button.dataset.case === id;
      button.setAttribute('aria-pressed', String(chosen));
      if (chosen) current = button;
    }
    if (current && (current.offsetTop < list.scrollTop || current.offsetTop + current.offsetHeight > list.scrollTop + list.clientHeight)) {
      list.scrollTop = current.offsetTop;
    }
    detail.innerHTML = c ? questionDetail(data, c, ui) : '<p class="empty">没有符合条件的题目，请调整筛选条件。</p>';
    detail.scrollTop = 0;
  }
  function filter() {
    const {search, group, area, outcome} = state.filters;
    const matched = cases.filter(c => {
      const row = old.get(c.case);
      if ((group && c.group !== group) || (area && c.area !== area)) return false;
      if ((outcome === 'hit' && !hit(row)) || (outcome === 'miss' && hit(row)) ||
          (outcome === 'wrong' && !row.wrongCount)) return false;
      const text = [c.case, c.query].join(' ');
      return text.toLowerCase().includes(search.trim().toLowerCase());
    });
    counter.textContent = matched.length + ' / ' + cases.length + ' 题';
    list.innerHTML = matched.map(c => `<button type="button" data-case="${esc(c.case)}">
      <span class="wc-meta">${esc(c.case)}　${esc(c.group)} · ${esc(c.area)}</span>
      <span>${esc(c.query)}</span></button>`).join('');
    show(matched.find(c => c.case === state.selected)?.case ?? matched[0]?.case);
  }
  list.addEventListener('click', event => {
    const button = event.target.closest('button[data-case]');
    if (button) show(button.dataset.case);
  });
  const controls = options.querySelectorAll('input,select');
  for (const control of controls) {
    control.value = state.filters[control.name];
    control.addEventListener('input', () => {
      state.filters[control.name] = control.value;
      filter();
    });
  }
  options.querySelector('button').addEventListener('click', () => {
    for (const control of controls) state.filters[control.name] = control.value = '';
    state.selected = null;
    filter();
  });
  filter();
}

export async function renderWikiComparison(root, {ui, params, isCurrent}, mode) {
  const task = mode === 'tasks';
  const state = {view:'models', selected:params?.get('case'), filters:{search:'', group:'', area:'', outcome:''}};
  const response = await fetch(new URL('./review-snapshot.json', import.meta.url));
  if (!response.ok) throw Error('无法读取检索记录');
  const data = await response.json();
  data.cases=data.rows.map(([key,group,area,query])=>({case:key,group,area,query}));
  for (const [arm,offset] of [['baseline',4],['sol',6]]) {
    data[arm].full.details=data.rows.map(row=>({case:row[0],first:row[offset],wrongCount:row[offset+1]}));
  }
  if (!isCurrent()) return;
  const size = number(data.manifest.size);
  const count = data.cases.length;
  root.classList.add('wc-page');
  root.innerHTML = `<a class="back" href="#/${task ? 'tasks' : 'datasets'}">← 返回评测${task ? '任务' : '集'}列表</a>
    <header class="page-head"><div><h1>Wiki 重建${task ? '对照' : '评测集'}</h1>
      <p>${task ? `两组模型各自从原文重建同一批 ${size} 条资料，用 ${count} 道业务题与旧版目录对照。` :
        `冻结 Luna 评分快照前 ${size} 条资料，用 ${count} 道业务题检查目标是否进入前五、是否混入指定干扰项。`}</p></div>
      <div class="actions"><a class="primary" href="#/${task ? 'datasets' : 'tasks'}/wiki-comparison">${task ? '查看 ' + count + ' 道题' : '查看评测任务'} ${ui.icon('arrow')}</a></div>
    </header><p class="error" role="alert"></p><div data-content></div>`;
  const host = root.querySelector('[data-content]');
  const mount = task ? mountTask : mountDataset;
  mount(host, data, ui, state);
}
