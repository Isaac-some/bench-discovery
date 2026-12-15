const endpoint = '/api/team/datasets';
const styles = new URL('./team-dataset.css', import.meta.url).href;
const ruleLabels = { exact: '文本匹配', choice: '选项匹配', numeric: '数值匹配', sequence: '顺序匹配', json: '结构化 JSON 匹配' };
const pageSize = 20;
const number = (n) => Number(n).toLocaleString('zh-CN');
const when = (t) =>
  new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(t));
const href = (id) => '#/datasets/' + encodeURIComponent(id);
function loadStyles() {
  if (!document.querySelector('link[data-team-dataset-style]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = styles;
    link.dataset.teamDatasetStyle = '';
    document.head.append(link);
  }
}

const originalGroups = [
  {id:'original-motion', name:'运动标注', description:'对照动物、人物和物体原片，标注运动与变化。'},
  {id:'original-storyboard', name:'分镜制作', description:'对照电影和公益广告原片，交付镜头清单与成片。'},
];
function groupedOriginals(datasets) {
  return originalGroups.map(group => {
    const members = datasets.filter(set => set.archived && set.category === group.name);
    return {...group, members, archived:true, sampleCount:members.length, materialBytes:null};
  }).filter(group => group.sampleCount);
}
const bytes = amount => amount == null ? '大小未知' : amount >= 1e9 ? (amount / 1e9).toFixed(1) + ' GB' :
  amount >= 1e6 ? (amount / 1e6).toFixed(1) + ' MB' : amount >= 1000 ? (amount / 1000).toFixed(1) + ' KB' : amount + ' B';
// Folder contour and hover states follow Mohamed Uvaish's MIT-licensed 21st Folder Card.
function folder(set, esc) {
  return `<a class="ds-folder" title="${esc(set.name)}" href="${href(set.id)}">
    <span class="ds-folder-cover" aria-hidden="true"></span>
    <span class="ds-folder-front">
      <svg aria-hidden="true" viewBox="0 0 360 346" preserveAspectRatio="none">
        <path d="M0 110 Q0 99 16 99H180C200 99 219 138 235 138H329Q360 138 360 165V365H0Z" />
      </svg>
      <span class="ds-folder-body"><strong>${esc(set.name)}</strong>
        <span>${esc(set.description || set.source?.title || (Number.isInteger(set.readyCount) ? set.readyCount+' 道题可运行' : '团队导入的评测集'))}</span></span>
    </span>
    <span class="ds-folder-meta">
      <span><strong>${number(set.sampleCount)}</strong> 道题</span>
      <span>${bytes(set.materialBytes)}</span>
    </span>
  </a>`;
}
async function showOriginalGroup(root, ui, id, search) {
  const {mountHarnessDataset} = await import('./harness-evidence-view.js');
  const [doc, datasets] = await Promise.all([ui.api('/api/team/harness-evaluation'), ui.api(endpoint)]);
  const groups = groupedOriginals(datasets);
  const set = id === 'original-all' ? {name:'原片评测', description:'运动标注与分镜制作', members:groups.flatMap(group => group.members),
    sampleCount:groups.reduce((n,group) => n+group.sampleCount,0)} : groups.find(group => group.id === id);
  if (!set) throw Error('找不到这套原片题');
  const {esc} = ui;
  root.innerHTML = `<header class="page-head"><div><a href="#/datasets" class="ds-back">返回评测集</a>
    <h1>${esc(set.name)}</h1><p>${esc(set.description)}</p></div><a class="secondary" href="#/datasets?upload=1">导入完整题包</a></header>
    <section class="panel ds-library"><div class="ds-split">
      <div class="ds-samples">${set.members.map(member => `<button class="ds-item" data-case="${esc(member.id)}" type="button" aria-pressed="false">
        <span><strong>${esc(member.name)}</strong><small>${esc(member.caseId)}</small></span>
        <span class="ds-item-text">${Object.keys(member.inputs || {}).length} 份素材 · 已发布</span></button>`).join('')}</div>
      <section class="ds-sample" data-case-detail><h2>题集概况</h2><p>${set.sampleCount} 道题 · ${bytes(set.materialBytes)}</p>
        <p>${esc(set.description)}</p><p class="muted">这里保留公开题面和已有实测。复跑前需要导入含原片和标准答案的完整题包。</p></section>
    </div></section>`;
  const buttons = [...root.querySelectorAll('[data-case]')];
  for (const button of buttons) button.onclick = () => {
    for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
    mountHarnessDataset(root.querySelector('[data-case-detail]'), ui, doc, button.dataset.case, true);
    history.replaceState(history.state, '', href(id) + '?case=' + encodeURIComponent(button.dataset.case));
  };
  buttons.find(button => button.dataset.case === search?.get('case'))?.click();
}

export async function mountDatasets(container, { id, ui, search }) {
  loadStyles();
  const root = document.createElement('section');
  root.className = 'ds-page';
  container.replaceChildren(root);
  root.innerHTML = '<p class="muted" role="status">正在读取评测集…</p>';
  try {
    if (ui.platform && (id?.startsWith('original-') || id?.startsWith('public-harness-'))) {
      const group = id.startsWith('original-') ? id : groupedOriginals(await ui.api(endpoint))
        .find(item => item.members.some(member => member.id === id))?.id;
      if (group) return await showOriginalGroup(root, ui, group,
        id === group ? search : new URLSearchParams({case:id}));
    }
    if (id?.startsWith('public-harness-')) {
      const { mountHarnessDataset } = await import('./harness-evidence-view.js');
      return await mountHarnessDataset(root, ui, await ui.api('/api/team/harness-evaluation'), id);
    }
    if (id) showDetail(root, await ui.api(endpoint + '/' + encodeURIComponent(id)), ui);
    else {
      const sets = await ui.api(endpoint);
      showLibrary(root,sets,ui,search);
      if (root.isConnected && search?.get('upload') === '1') uploadDialog(root, ui, search.get('from') === 'lift');
    }
  } catch (error) {
    root.innerHTML =
      '<section class="panel ds-box"><h2>无法读取评测集</h2><p class="error"></p><button class="secondary" type="button">重试</button></section>';
    root.querySelector('p').textContent = error.message;
    root.querySelector('button').onclick = () => mountDatasets(container, { id, ui, search });
  }
}

function showLibrary(root,datasets,ui,search) {
  const {esc} = ui;
  const wiki = {id:'wiki-comparison',name:'三层 Wiki 检索对照',description:'前 500 条 · 工具与研究方法',sampleCount:60};
  const original = datasets.filter(set => set.archived);
  const collections = original.length ? [{id:'original-all', name:'原片评测', description:'运动标注与分镜制作', members:original,
    sampleCount:original.reduce((n,s) => n+s.sampleCount,0)}] : [];
  const items = [wiki,...collections,...datasets.filter(set=>!set.archived)];
  root.innerHTML = `<header class="page-head"><div><h1>评测集</h1><p class="muted">查看题目、素材和判分要求，选用可运行的题目配置任务。</p></div><div class="actions"><button class="secondary" data-compose type="button">手工录题</button><button class="primary" type="button" data-upload>上传评测集</button></div></header>
    <section class="panel ds-library"><div class="toolbar ds-tabs">
      <label class="search"><span class="sr">搜索评测集</span><input type="search" placeholder="搜索评测集"></label>
      <label>筛选 <select name="scope"><option value="all">全部评测集</option><option value="ready">含可运行题目</option><option value="materials">含原始素材</option></select></label>
      <span class="muted ds-count" role="status"></span>
      <div class="ds-view-switch" role="group" aria-label="显示方式">
        <button type="button" data-view="cards"><svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor"><rect x="2.5" y="2.5" width="4" height="4" rx="0.6"/><rect x="9.5" y="2.5" width="4" height="4" rx="0.6"/><rect x="2.5" y="9.5" width="4" height="4" rx="0.6"/><rect x="9.5" y="9.5" width="4" height="4" rx="0.6"/></svg>卡片</button>
        <button type="button" data-view="list"><svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M3 4h10M3 8h10M3 12h10"/></svg>列表</button>
      </div></div>
      <div data-content></div></section>`;
  const query = root.querySelector('input');
  const scope = root.querySelector('select');
  query.value=search?.get('q') || '';
  if(['ready','materials'].includes(search?.get('scope')))scope.value=search.get('scope');
  let view = search?.get('view') === 'list' ? 'list' : 'cards';
  function render() {
    for (const button of root.querySelectorAll('[data-view]')) {
      button.setAttribute('aria-pressed',String(button.dataset.view === view));
      button.classList.toggle('active',button.dataset.view === view);
    }
    const term = ui.displayText(query.value).trim().toLowerCase();
    const rows = items.filter(item => {
      const members = item.members || [item];
      const text = [item.name,item.description,...members.map(set => [set.name,set.description,set.source?.title].join(' '))].join(' ');
      return ui.displayText(text).toLowerCase().includes(term) && (scope.value === 'all' ||
        members.some(set => scope.value === 'ready' ? set.readyCount > 0 : set.materialBytes > 0 || Object.keys(set.inputs || {}).length || Object.keys(set.attachmentCounts || {}).length));
    });
    root.querySelector('.ds-count').textContent=rows.length+' / '+items.length+' 个评测集';
    root.querySelector('[data-content]').innerHTML = !rows.length ? '<div class="empty">没有符合条件的评测集。 <button class="secondary" type="button" data-reset>清除筛选</button></div>' :
      view === 'cards' ? '<div class="ds-folder-grid">' + rows.map(set => folder(set,esc)).join('') + '</div>' :
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>评测集</th><th>题数</th><th>素材大小</th></tr></thead><tbody>' +
        rows.map(set => `<tr><th scope="row"><a href="${href(set.id)}">${esc(set.name)}</a></th><td>${number(set.sampleCount)}</td><td>${bytes(set.materialBytes)}</td></tr>`).join('') + '</tbody></table></div>';
    const reset=root.querySelector('[data-reset]');
    if(reset)reset.onclick=()=>{query.value='';scope.value='all';update();query.focus()};
  }
  function update(){
    const state=new URLSearchParams();
    if(view==='list')state.set('view','list');
    if(query.value)state.set('q',query.value);
    if(scope.value!=='all')state.set('scope',scope.value);
    history.replaceState(history.state,'','#/datasets'+(state.size?'?'+state:''));
    render();
  }
  query.oninput = update;
  scope.onchange = update;
  for (const button of root.querySelectorAll('[data-view]')) button.onclick = () => {
    view = button.dataset.view;
    update();
  };
  root.querySelector('[data-compose]').onclick=()=>composeDialog(root,ui);
  root.querySelector('[data-upload]').onclick=()=>uploadDialog(root,ui);
  render();
}

const manifestFormats = [
  {
    key: 'csv',
    label: 'CSV',
    guide: `<p>第一行写列名，从第二行起每行写一道题。</p>
      <table class="ds-csv-example"><caption>CSV 示例</caption>
        <thead><tr><th scope="col">题目</th><th scope="col">标准答案</th></tr></thead>
        <tbody><tr><td>6 × 7 等于多少？</td><td>42</td></tr></tbody>
      </table><p class="ds-format-note">英文列名也支持 <code>input</code> 和 <code>expected</code>。</p>`,
  },
  {
    key: 'json',
    label: 'JSON / JSONL',
    guide: `<p><code>input</code> 写题目，<code>expected</code> 写标准答案。</p>
      <figure><figcaption>JSONL · 每行一个题目对象</figcaption>
        <pre><code>{"input": "6 × 7 等于多少？", "expected": 42}</code></pre></figure>
      <p class="ds-format-note">JSON 文件用数组 <code>[ … ]</code> 包住所有题目对象。</p>`,
  },
  {
    key: 'media',
    label: '带附件',
    guide: `<p>将题目清单与素材一起压缩成 ZIP。清单中的附件路径应与包内文件对应。</p>
      <figure><figcaption>ZIP 文件结构</figcaption>
        <pre><code>samples.jsonl\nmedia/cover.png</code></pre></figure>
      <figure><figcaption>samples.jsonl 中对应的一题</figcaption>
        <pre><code>{"input":"封面是什么颜色？","expected":"蓝色","attachments":["media/cover.png"]}</code></pre></figure>`,
  },
  {
    key: 'paired',
    label: '题答分开',
    guide: `<p>将两份 JSONL 放在 ZIP 的同一目录。每对题目与答案使用相同的 <code>test_id</code>。</p>
      <figure><figcaption>题目 · <code>model_inputs.jsonl</code></figcaption>
        <pre><code>{"test_id":"q1","input":"6 × 7 等于多少？"}</code></pre></figure>
      <figure><figcaption>答案 · <code>reference_answers.jsonl</code></figcaption>
        <pre><code>{"test_id":"q1","expected":42}</code></pre></figure>`,
  },
];

function uploadDialog(root, ui, returnToLift = false) {
  const dialog = document.createElement('dialog');
  dialog.className = 'ds-dialog';
  dialog.setAttribute('aria-labelledby', 'ds-upload-heading');
  dialog.innerHTML = `<form class="ds-form"><h2 id="ds-upload-heading">上传评测集</h2>
    <div class="ds-form-body"><div class="field"><label for="ds-file">题目文件</label>
      <div class="ds-file-control"><input id="ds-file" type="file" name="file" required accept=".zip,.csv,.json,.jsonl" aria-describedby="ds-file-hint">
        <span class="ds-file-action" aria-hidden="true">选择文件</span><span data-file-name aria-hidden="true">尚未选择文件</span></div>
      <small id="ds-file-hint">CSV、JSON、JSONL 最大 24 MiB · ZIP 最大 256 MiB</small></div>
    <label class="field">评测集名称 <input name="name" maxlength="180" required placeholder="选择文件后自动填写，可修改"></label>
    <details class="ds-manifest"><summary>查看清单格式</summary>
      <p class="ds-manifest-intro">每道题都要填写标准答案。答案待复核时可先导入，确认后用于评测。</p>
      <div class="ds-format-options" role="group" aria-label="清单格式">${manifestFormats.map(({ key, label }) =>
        `<button type="button" data-format="${key}" aria-pressed="${key === 'csv'}" aria-controls="ds-format-example">${label}</button>`).join('')}</div>
      <div id="ds-format-example" class="ds-format-example">${manifestFormats[0].guide}</div>
    </details><p class="ds-notice" data-status role="status"></p></div>
    <footer><button class="secondary" data-cancel type="button">取消</button>
    <button class="primary" type="submit">导入并查看样本</button></footer></form>`;
  root.append(dialog);
  dialog.showModal();
  const form = dialog.querySelector('form');
  const file = form.elements.file,
    name = form.elements.name,
    status = form.querySelector('[data-status]');
  const formatButtons = form.querySelectorAll('[data-format]');
  function showFormat(key) {
    for (const button of formatButtons) button.setAttribute('aria-pressed', String(button.dataset.format === key));
    form.querySelector('#ds-format-example').innerHTML = manifestFormats.find((format) => format.key === key).guide;
  }
  for (const button of formatButtons) button.onclick = () => showFormat(button.dataset.format);
  file.onchange = () => {
    const f = file.files[0];
    form.querySelector('[data-file-name]').textContent = f?.name || '尚未选择文件';
    if (!f) return;
    if (/\.csv$/i.test(f.name)) showFormat('csv');
    if (/\.jsonl?$/i.test(f.name)) showFormat('json');
    if (/\.zip$/i.test(f.name)) showFormat('media');
    name.value = f.name.replace(/\.[^.]+$/, '');
    status.textContent =
      (f.size / 1024 / 1024).toLocaleString('zh-CN', { maximumFractionDigits: 2 }) + ' MiB';
  };
  dialog.onclose = () => dialog.remove();
  dialog.querySelector('[data-cancel]').onclick = () => dialog.close();
  dialog.oncancel = (e) => {
    if (form.getAttribute('aria-busy') === 'true') e.preventDefault();
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const f = file.files[0];
    if (!f) return;
    const limit = /\.zip$/i.test(f.name) ? 256 : 24;
    if (!f.size || f.size > limit * 1024 * 1024) {
      status.textContent = '文件为空或超出大小限制。';
      return;
    }
    const query = new URLSearchParams({ name: name.value.trim(), filename: f.name });
    form.setAttribute('aria-busy', 'true');
    form.querySelectorAll('button,input').forEach((el) => (el.disabled = true));
    status.textContent = ui.publicDemo ? '正在浏览器中核对答案与素材…' : '正在上传文件、核对答案与素材…';
    try {
      const d = await ui.api(endpoint + '?' + query, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: f,
      });
      dialog.close();
      if (root.isConnected) ui.go(returnToLift && d.readyCount > 0 ? '/tasks/lift?' + new URLSearchParams({dataset:d.id}) : '/datasets/' + encodeURIComponent(d.id));
    } catch (err) {
      status.textContent = err.message;
      form.setAttribute('aria-busy', 'false');
      form.querySelectorAll('button,input').forEach((el) => (el.disabled = false));
    }
  };
}

function showDetail(root, dataset, ui) {
  const { esc } = ui,
    rows = dataset.samples;
  let release = () => {};
  root.innerHTML = `<header class="page-head"><div><a href="#/datasets" class="ds-back">‹ 评测集</a><h1>${esc(dataset.name)}</h1>
      <p class="muted">${dataset.archived ? esc(dataset.description) : '版本 <code>' + esc(dataset.version) + '</code> · 导入于 ' + esc(when(dataset.createdAt))}</p></div>
    ${dataset.readyCount ? `<a class="primary" href="#/tasks/new?dataset=${encodeURIComponent(dataset.id)}">用此版本新建草稿</a>` : ''}</header>
    <div class="ds-stats">${[
      ['全部样本', dataset.sampleCount],
      ['输入可读', dataset.readableCount],
      ['金标已确认', dataset.goldCount],
      ['题目就绪', dataset.readyCount],
    ]
      .map(([label, v]) => `<div class="panel"><span>${label}</span><strong>${number(v)}</strong></div>`)
      .join('')}</div>
    ${dataset.archived ? `<section class="panel archive-provenance"><header><h2>样本来源</h2><a class="text-link" href="#/tasks?dataset=${encodeURIComponent(dataset.id)}">查看实测任务 →</a></header>
      <dl><div><dt>原始数据</dt><dd><a href="${esc(dataset.source.url)}" target="_blank" rel="noreferrer">${esc(dataset.source.title)}</a></dd></div>
      <div><dt>评测范围</dt><dd>${esc(dataset.source.split)} · ${number(dataset.sampleCount)} / ${number(dataset.source.population)} 题</dd></div>
      <div><dt>抽样方式</dt><dd>${esc(dataset.source.selection)}</dd></div>
      <div><dt>署名与许可</dt><dd>${esc(dataset.source.attribution)} · <a href="${esc(dataset.source.licenseUrl)}" target="_blank" rel="noreferrer">${esc(dataset.source.license)}</a></dd></div>
      <div><dt>题目整理</dt><dd>${esc(dataset.source.changes)}</dd></div></dl>
      ${sourceNotices(dataset.source, esc)}
      </section>` : dataset.source ? `<p class="ds-source">来源 · <a href="${esc(dataset.source.url)}" target="_blank" rel="noreferrer">${esc(dataset.source.title)}</a> · ${dataset.source.licenseUrl ? `<a href="${esc(dataset.source.licenseUrl)}" target="_blank" rel="noreferrer">${esc(dataset.source.license)}</a>` : esc(dataset.source.license)}</p>` : ''}
    <section class="panel ds-library"><div class="toolbar ds-sample-tools"><h2>样本核对</h2><select aria-label="筛选样本状态">
      <option value="all">全部状态</option><option value="ready">题目就绪</option><option value="pending">金标待复核</option><option value="missing">素材缺失或不可读</option></select>
      <input class="ds-dataset-search" type="search" aria-label="搜索样本" placeholder="搜索题号、问题或类别"></div>
      <div class="ds-split"><div class="ds-samples"><div data-items></div><div class="ds-pagination">
      <button type="button" class="secondary" data-prev aria-label="上一页">‹</button><span aria-live="polite"></span><button type="button" class="secondary" data-next aria-label="下一页">›</button></div></div>
      <section class="ds-sample" data-sample aria-label="样本详情"></section></div></section>`;
  let page = 0,
    selected = null;
  const items = root.querySelector('[data-items]'),
    panel = root.querySelector('[data-sample]'),
    search = root.querySelector('[type=search]'),
    filter = root.querySelector('select');
  function render() {
    const term = search.value.trim().toLowerCase();
    const filtered = rows.filter((s) => {
      if (
        (filter.value === 'ready' && !s.ready) ||
        (filter.value === 'pending' && s.goldStatus !== 'pending') ||
        (filter.value === 'missing' && s.readable)
      )
        return false;
      return !term || [s.id, s.input, s.category].some((v) => String(v).toLowerCase().includes(term));
    });
    const start = page * pageSize;
    const subset = filtered.slice(start, start + pageSize);
    if (!subset.some((s) => s.id === selected)) selected = subset[0]?.id;
    items.innerHTML = subset.length
      ? subset
          .map(
            (
              s,
              i,
            ) => `<button type="button" class="ds-item" data-i="${i}" aria-pressed="${s.id === selected}">
        <span><strong>${esc(s.id)}</strong><small>${esc(s.category || ruleLabels[s.rule])}</small></span>
        <span class="ds-item-text">${esc(s.input)}</span></button>`,
          )
          .join('')
      : '<p class="empty">没有匹配的样本</p>';
    root.querySelector('.ds-pagination span').textContent = filtered.length
      ? `${start + 1}–${start + subset.length} / ${number(filtered.length)}`
      : '0 条';
    root.querySelector('[data-prev]').disabled = page === 0;
    root.querySelector('[data-next]').disabled = start + pageSize >= filtered.length;
    const sample = subset.find((s) => s.id === selected);
    release();
    panel.innerHTML = sample ? sampleDetail(dataset, sample, ui) : '';
    if (sample && ui.publicDemo) release = bindLocalMedia(panel, dataset, sample, ui);
    items.onclick = (e) => {
      const button = e.target.closest('[data-i]');
      if (!button) return;
      selected = subset[Number(button.dataset.i)].id;
      render();
      items.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
    };
  }
  search.oninput = filter.onchange = () => {
    page = 0;
    render();
  };
  root.querySelector('[data-next]').onclick = () => {
    page++;
    render();
  };
  root.querySelector('[data-prev]').onclick = () => {
    page--;
    render();
  };
  render();
}

function sourceNotices(source, esc) {
  if (!source.notices?.length && !source.originalTask && !source.downloadUrl) return '';
  const link = (url, label) => '<a target="_blank" rel="noreferrer" href="' + esc(url) + '">' + label + '</a>';
  return '<details class="archive-notices"><summary>查看原始文件与许可</summary>' +
    (source.downloadUrl ? '<p>' + link(source.downloadUrl, '官方数据包') + ' · <code>' + esc(source.member) + '</code></p>' : '') +
    (source.originalTask ? '<p>' + link(source.originalTask, '原始任务说明') + ' · ' +
      link(source.originalLicenseUrl, '原任务 Apache-2.0 许可') + '</p>' : '') +
    (source.notices || []).map(notice => '<pre lang="en">' + esc(notice) + '</pre>').join('') +
    '</details>';
}

function sampleDetail(d, s, ui) {
  const {esc} = ui;
  const expected =
    s.expected == null || s.expected === ''
      ? '尚未提供'
      : Array.isArray(s.expected)
        ? s.expected.join(' → ')
        : String(s.expected);
  const assets = s.attachments
    .map((a,i) => {
      if (!a.readable) return `<p class="ds-unavailable">${esc(a.name)} · 素材缺失或不可读</p>`;
      if (ui.publicDemo) return `<figure data-local-asset="${i}"><figcaption>${esc(a.name)} · 正在读取素材…</figcaption></figure>`;
      const url = endpoint + '/' + encodeURIComponent(d.id) + '/assets/' + encodeURIComponent(a.id);
      let preview = '';
      if (a.mime.startsWith('video/'))
        preview = `<video controls preload="none" src="${url}" aria-label="${esc(a.name)}"></video>`;
      if (a.mime.startsWith('audio/')) preview = `<audio controls preload="none" src="${url}"></audio>`;
      if (a.mime.startsWith('image/'))
        preview = `<img src="${url}" alt="${esc(a.name)}" loading="lazy">`;
      return `<figure>${preview}<figcaption><a href="${url}" target="_blank" rel="noreferrer">${esc(a.name)}</a></figcaption></figure>`;
    })
    .join('');
  return `<header><h3>${esc(s.id)}</h3><span class="ds-status ${s.ready ? 'ds-good' : ''}">${s.ready ? '题目就绪' : '暂未就绪'}</span></header>
    <h4>模型输入</h4><p class="ds-verbatim">${esc(s.input)}</p>
    ${s.answerFormat ? '<h4>作答格式</h4><p class="ds-verbatim">' + esc(s.answerFormat) + '</p>' : ''}
    ${assets ? '<h4>输入素材</h4>' + assets : ''}<div class="ds-answer"><h4>参考答案</h4>
    <p class="ds-verbatim">${esc(expected)}</p><small>${s.goldStatus === 'confirmed' ? '金标已确认' : '金标待复核'} · ${esc(ruleLabels[s.rule])}</small></div>`;
}

function bindLocalMedia(panel, dataset, sample, ui) {
  const urls = [];
  let active = true;
  const release = () => {
    active = false;
    urls.forEach(url => URL.revokeObjectURL(url));
    window.removeEventListener('hashchange', release);
  };
  const figures = panel.querySelectorAll('[data-local-asset]');
  if (figures.length) window.addEventListener('hashchange',release,{once:true});
  for (const figure of figures) {
    const a = sample.attachments[Number(figure.dataset.localAsset)];
    const path = endpoint + '/' + encodeURIComponent(dataset.id) + '/assets/' + encodeURIComponent(a.id);
    ui.api(path).then(blob => {
      if (!active || !figure.isConnected) return;
      const url = URL.createObjectURL(blob);
      urls.push(url);
      const preview = document.createElement(a.mime.startsWith('video/') ? 'video' : a.mime.startsWith('audio/') ? 'audio' : 'img');
      if (preview.tagName === 'IMG') { preview.alt = a.name; preview.loading = 'lazy'; }
      else { preview.controls = true; preview.preload = 'none'; }
      preview.src = url;
      const caption = document.createElement('figcaption');
      const link = document.createElement('a');
      link.href = url; link.download = a.name; link.textContent = '下载 ' + a.name;
      caption.append(link);
      figure.replaceChildren(preview,caption);
    }).catch(() => { if (active) figure.textContent = a.name + ' · 素材无法读取'; });
  }
  return release;
}

function composeDialog(root,ui) {
  const dialog = document.createElement('dialog');
  dialog.className = 'ds-dialog';
  dialog.setAttribute('aria-labelledby','ds-compose-title');
  dialog.innerHTML = `<form class="ds-form"><h2 id="ds-compose-title">手工录题</h2>
    <div class="ds-form-body"><label class="field">评测集名称<input name="name" maxlength="180" required></label>
    <div data-rows></div><button type="button" class="secondary" data-add>添加下一题</button>
    <p data-status class="ds-notice" role="status"></p></div>
    <footer><button class="secondary" type="button" data-cancel>取消</button><button class="primary" type="submit">保存并查看样本</button></footer></form>`;
  root.append(dialog); dialog.showModal();
  const form = dialog.querySelector('form'), rows = form.querySelector('[data-rows]');
  const add = () => {
    const row = document.createElement('fieldset');
    row.className = 'ds-composed-row';
    row.innerHTML = `<legend>第 ${rows.children.length + 1} 题</legend><label class="field">题目<textarea name="input" required rows="2"></textarea></label>
      <label class="field">标准答案<input name="expected" required></label><label class="field">判分规则<select name="rule">${Object.entries(ruleLabels).map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('')}</select></label>`;
    rows.append(row);
    return row;
  };
  add();
  form.querySelector('[data-add]').onclick = () => add().querySelector('textarea').focus();
  form.querySelector('[data-cancel]').onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  form.onsubmit = async e => {
    e.preventDefault();
    const samples = [...rows.children].map(row => Object.fromEntries([...row.querySelectorAll('[name]')].map(el => [el.name,el.value])));
    const query = new URLSearchParams({name:form.elements.name.value.trim(),filename:'questions.json'});
    const button = form.querySelector('[type=submit]');
    button.disabled = true;
    try {
      const dataset = await ui.api(endpoint+'?'+query,{method:'POST',body:new Blob([JSON.stringify(samples)])});
      dialog.close();
      if (root.isConnected) ui.go('/datasets/'+encodeURIComponent(dataset.id));
    } catch (error) { form.querySelector('[data-status]').textContent = error.message; }
    finally { button.disabled = false; }
  };
}
