const endpoint = '/api/team/datasets';
const styles = new URL('./team-dataset.css', import.meta.url).href;
const ruleLabels = { exact: '文本匹配', choice: '选项匹配', numeric: '数值匹配', sequence: '顺序匹配' };
const pageSize = 20;
const number = (n) => Number(n).toLocaleString('zh-CN');
const when = (t) =>
  new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(t));
const href = (id) => '#/datasets/' + encodeURIComponent(id);
const publicPacks = [
  {
    key: 'gsm8k-smoke',
    title: 'GSM8K · 快速验证',
    detail: '3 道数学题，适合验证模型调用和数值评分。',
    label: '3 道题',
  },
  {
    key: 'gsm8k',
    title: 'GSM8K · 完整测试集',
    detail: '完整测试拆分，每道题带官方数值答案。',
    label: '1,319 道题',
  },
  {
    key: 'perception-test',
    title: 'Perception Test · 视频理解',
    detail: '判断视频中电器的状态，附原视频和官方选项答案。导入时下载约 13 MB。',
    label: '1 段视频',
  },
];

const orderPack = {
  key: 'order-demo', title: '订单数值核对', label: '4 道题',
  detail: '核对金额、折扣、库存和订单数量，可用内置算术方案离线完成评测。',
};

function loadStyles() {
  if (!document.querySelector('link[data-team-dataset-style]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = styles;
    link.dataset.teamDatasetStyle = '';
    document.head.append(link);
  }
}

export async function mountDatasets(container, { id, ui }) {
  loadStyles();
  const root = document.createElement('section');
  root.className = 'ds-page';
  container.replaceChildren(root);
  root.innerHTML = '<p class="muted" role="status">正在读取评测集…</p>';
  try {
    if (ui.localOcr && id === 'public-ocr-screenshots') {
      const { mountOCR } = await ui.localOcr();
      return await mountOCR(root, ui);
    }
    if (id) {
      const dataset = await ui.api(endpoint + '/' + encodeURIComponent(id));
      if (ui.publicDemo && dataset.kind === 'ocr-benchmark') {
        const { mountOCR } = await import('./demo-ocr.js');
        return await mountOCR(root, ui);
      }
      const runs = dataset.archived ? await ui.api('/api/team/runs') : [];
      showDetail(root, dataset, ui, runs.filter(r => r.archived && r.datasetId === id));
    } else {
      const [records, ocr] = await Promise.all([
        ui.api(endpoint), ui.localOcr ? ui.localOcr().then(m => m.ocrDataset()) : null,
      ]);
      showList(root, ocr ? [ocr, ...records] : records, ui);
    }
  } catch (error) {
    root.innerHTML =
      '<section class="panel ds-box"><h2>无法读取评测集</h2><p class="error"></p><button class="secondary" type="button">重试</button></section>';
    root.querySelector('p').textContent = error.message;
    root.querySelector('button').onclick = () => mountDatasets(container, { id, ui });
  }
}

function showList(root, datasets, ui) {
  const { esc } = ui;
  const published = datasets.filter(d => d.archived);
  const personal = datasets.filter(d => !d.archived);
  root.innerHTML = `<header class="page-head"><div><h1>评测集</h1><p class="muted">管理样本、标准答案和评测所需的素材。</p></div>
    <div class="actions">${ui.publicDemo ? '<button class="secondary" type="button" data-compose>手工录题</button>' : ''}<button class="primary" type="button" data-upload>${ui.publicDemo ? '导入评测集' : '上传评测集'}</button></div></header>
    <section class="panel ds-library"><div class="toolbar ds-tabs"><div role="group" aria-label="评测集来源">
      ${ui.publicDemo ? `<button type="button" data-tab="archive">公开评测集 <span>${published.length}</span></button>` : ''}
      <button type="button" data-tab="mine">${ui.publicDemo ? '我的评测集' : '全部评测集'} <span>${ui.publicDemo ? personal.length : datasets.length}</span></button>
      <button type="button" data-tab="public">${ui.publicDemo ? '更多题包' : '公开样例'}</button></div>
      <input class="ds-dataset-search" type="search" aria-label="搜索评测集" placeholder="搜索评测集名称"></div>
      <div data-content></div></section>`;
  const content = root.querySelector('[data-content]');
  const search = root.querySelector('input[type=search]');
  let tab = ui.publicDemo ? 'archive' : 'mine';
  function render() {
    root
      .querySelectorAll('[data-tab]')
      .forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === tab));
    search.hidden = tab === 'public';
    if (tab === 'public') {
      content.innerHTML =
        '<div class="ds-public">' +
        (ui.publicDemo ? [orderPack,...publicPacks] : publicPacks)
          .map(
            (pack) =>
              `<article><div><span class="pill">${pack.label}</span><h2>${pack.title}</h2><p class="muted">${pack.detail}</p></div>
        <button class="secondary" type="button" data-pack="${pack.key}">导入样例</button></article>`,
          )
          .join('') +
        '</div><p class="ds-notice" role="status"></p>';
      return;
    }
    const collection = tab === 'archive' ? published : ui.publicDemo ? personal : datasets;
    const term = search.value.trim().toLowerCase();
    const filtered = collection.filter(d => [d.name, d.description, d.source?.title]
      .some(value => value?.toLowerCase().includes(term)));
    if (!filtered.length) {
      content.innerHTML = collection.length
        ? '<div class="empty"><h2>没有匹配的评测集</h2><p>可以缩短搜索词再试一次。</p></div>'
        : '<div class="empty ds-welcome"><h2>添加第一份评测集</h2><p>' +
          (ui.publicDemo ? '导入自己的题目，或选择订单数值样例开始评测。题目只保存在当前浏览器。' : '上传自己的题目，或用 3 道公开数学题跑通一次评测。') +
          '</p><button class="secondary" type="button" data-browse>浏览公开样例</button></div>';
      return;
    }
    if (tab === 'archive') {
      content.innerHTML = '<div class="archive-library">' + filtered.map(d => `
        <article><p class="archive-meta">${esc(d.source.title)}</p>
          <h2><a href="${href(d.id)}">${esc(d.name)}</a></h2>
          <p>${esc(d.description)}</p>
          <footer><span>${number(d.sampleCount)} 道样本 · ${esc(d.kind === 'ocr-benchmark' ? '工作流实测' : d.source.license)}</span>
            <a class="text-link" href="${href(d.id)}">查看题目 →</a></footer></article>`).join('') + '</div>';
      return;
    }
    content.innerHTML = `<div class="table-wrap"><table class="data-table"><thead><tr><th>评测集名称</th><th>题数</th><th>可发布</th><th>版本</th><th>${ui.publicDemo ? '导入时间' : '记录时间'}</th></tr></thead>
      <tbody>${filtered
        .map(
          (
            d,
          ) => `<tr><td><a class="ds-name" href="${href(d.id)}">${esc(d.name)}</a></td><td>${number(d.sampleCount)}</td>
      <td>${d.archived ? '<span class="ds-status">公开实测归档</span>' : '<span class="ds-status ' + (d.readyCount ? 'ds-good' : '') + '">' + number(d.readyCount) + ' / ' + number(d.sampleCount) + '</span>'}</td>
      <td><code>${esc(d.version)}</code></td><td>${esc(when(d.createdAt))}</td></tr>`,
        )
        .join('')}</tbody></table></div>`;
  }
  render();
  search.oninput = render;
  if (ui.publicDemo) root.querySelector('[data-compose]').onclick = () => composeDialog(root,ui);
  root.querySelector('[data-upload]').onclick = () => uploadDialog(root, ui);
  root.addEventListener('click', async (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-tab') || button.hasAttribute('data-browse')) {
      tab = button.dataset.tab || (ui.publicDemo ? 'archive' : 'public');
      search.value = '';
      render();
      return;
    }
    if (button.dataset.pack) {
      const notice = content.querySelector('.ds-notice');
      root.querySelectorAll('[data-pack],[data-tab],[data-upload]').forEach((b) => (b.disabled = true));
      notice.textContent =
        button.dataset.pack === 'perception-test'
          ? '正在下载并校验公开视频，请稍候…'
          : '正在导入题目和参考答案…';
      try {
        const d = await ui.api(endpoint + '/public', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: button.dataset.pack }),
        });
        if (root.isConnected) ui.go('/datasets/' + encodeURIComponent(d.id));
      } catch (err) {
        notice.textContent = err.message;
      } finally {
        root
          .querySelectorAll('[data-pack],[data-tab],[data-upload]')
          .forEach((b) => (b.disabled = false));
      }
    }
  });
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

function uploadDialog(root, ui) {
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
      if (root.isConnected) ui.go('/datasets/' + encodeURIComponent(d.id));
    } catch (err) {
      status.textContent = err.message;
      form.setAttribute('aria-busy', 'false');
      form.querySelectorAll('button,input').forEach((el) => (el.disabled = false));
    }
  };
}

function showDetail(root, dataset, ui, runs) {
  const { esc } = ui,
    rows = dataset.samples;
  let release = () => {};
  root.innerHTML = `<header class="page-head"><div><a href="#/datasets" class="ds-back">‹ 评测集</a><h1>${esc(dataset.name)}</h1>
      <p class="muted">${dataset.archived ? esc(dataset.description) : '版本 <code>' + esc(dataset.version) + '</code> · 导入于 ' + esc(when(dataset.createdAt))}</p></div>
    ${dataset.readyCount ? `<a class="primary" href="#/tasks/new?dataset=${encodeURIComponent(dataset.id)}">用此版本发布任务</a>` : ''}</header>
    <div class="ds-stats">${[
      ['全部样本', dataset.sampleCount],
      ['输入可读', dataset.readableCount],
      ['金标已确认', dataset.goldCount],
      ['可发布评测', dataset.readyCount],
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
    ${runs.length ? `<section class="panel archive-comparison"><header><h2>同题模型对照</h2><span>本次 ${number(rows.length)} 道公开样本</span></header>
      <div>${runs.map(run => `<a href="#/tasks/${encodeURIComponent(run.id)}"><span>${esc(run.model.name)}</span>
      <strong>${Number(run.score.toFixed(1))}%</strong><small>${run.passed} / ${run.scored} 题答对</small><span class="text-link">逐题结果 →</span></a>`).join('')}</div></section>` : ''}
    <section class="panel ds-library"><div class="toolbar ds-sample-tools"><h2>样本核对</h2><select aria-label="筛选样本状态">
      <option value="all">全部状态</option><option value="ready">可发布评测</option><option value="pending">金标待复核</option><option value="missing">素材缺失或不可读</option></select>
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
  return `<header><h3>${esc(s.id)}</h3><span class="ds-status ${s.ready ? 'ds-good' : ''}">${s.ready ? '可发布评测' : '暂不可发布'}</span></header>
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
