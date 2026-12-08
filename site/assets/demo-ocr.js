// Public, locally executed pipelines share the same screenshot inputs and gold transcription.
const evidenceUrl = new URL('./ocr-benchmark/benchmark.json', import.meta.url);
let pending;
function evidence() {
  if (!pending) {
    pending = fetch(evidenceUrl, { credentials: 'omit' })
      .then(response => {
        if (!response.ok) throw Error('暂时无法读取 OCR 实测记录，请刷新重试。');
        return response.json();
      })
      .catch(error => { pending = undefined; throw error; });
  }
  return pending;
}
const picture = file => new URL(file, evidenceUrl).href;
const runLink = id => '#/tasks/' + encodeURIComponent(id);
const setLink = id => '#/datasets/' + encodeURIComponent(id);
const pct = ratio => new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 2 }).format(ratio);
const usd = value => new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 5,
}).format(value);
const ms = value => value < 1000 ? Math.round(value) + ' ms' : (value / 1000).toFixed(2) + ' s';
const assetId = sample => 'ocr-shot-' + sample.id;

export async function ocrAsset(id) {
  const { samples } = await evidence();
  const sample = samples.find(row => assetId(row) === id);
  if (!sample) throw Error('找不到这张评测截图。');
  const response = await fetch(picture(sample.image), { credentials: 'omit' });
  if (!response.ok) throw Error('评测截图暂时无法读取。');
  return { id, blob: await response.blob() };
}

export async function ocrDataset() {
  const d = await evidence();
  const samples = d.samples.map(sample => ({
    id: sample.id, category: sample.category, input: sample.input, expected: sample.expected,
    answerFormat: '依原图阅读顺序只输出可见文字，保留大小写和标点。', rule: 'ocr-text',
    goldStatus: 'confirmed', readable: true, ready: true,
    attachments: [{ id: assetId(sample), name: sample.id + '.png', mime: 'image/png', readable: true }],
  }));
  return {
    archived: true, kind: 'ocr-benchmark', id: d.id, createdAt: d.createdAt, name: d.name,
    version: d.version, description: d.description, source: { title: 'BENCH · 自制截图题集' },
    samples, sampleCount: samples.length, readyCount: samples.length, goldCount: samples.length,
    readableCount: samples.length,
  };
}

export async function ocrRuns() {
  const d = await evidence();
  return d.runs.map(run => ({
    id: run.id, name: run.name, datasetId: d.id, actor: (run.decisionRule ? '规则型 Agent' : '固定 OCR 流程') + ' · ' + d.engine,
    kind: 'ocr-benchmark', source: 'archive', evidenceStatus: 'archive', archived: true, status: 'completed',
    createdAt: run.createdAt, finishedAt: run.finishedAt, passed: run.passed, total: run.total,
    datasets: [{ id: d.id, name: d.name, version: d.version, count: run.total }],
    scored: run.total, processed: run.total, score: 100 * run.passed / run.total,
  }));
}

function comparison(d, selected, esc) {
  const baseline = d.runs.find(run => run.id === 'archive-ocr-single');
  const cloud = d.pricing;
  const grid = d.runs.find(run => run.id === 'archive-ocr-grid');
  const reduction = (baseline.calls - grid.calls) / baseline.calls;
  return `<section class="panel ocr-panel"><h2>OCR 方案对照</h2>
    <p>这批 ${d.samples.length} 张截图用原尺寸四宫格识别，调用从 ${baseline.calls} 次降到 ${grid.calls} 次，付费档估算减少 ${pct(reduction)}。完全识对的截图从 ${baseline.passed} 张变为 ${grid.passed} 张。</p>
    <p class="muted">整图一致率只计全文匹配的截图，字符错误率越低越好。</p>
    <div class="ocr-strategies">${d.runs.map(run => {
      const delta = baseline.calls - run.calls;
      const saved = baseline.estimatedUsd - run.estimatedUsd;
      const costChange = run.id === baseline.id ? '逐张识别基线'
        : delta === 0 ? '调用次数和估算费用与逐张相同'
        : '较逐张' + (delta > 0 ? '少 ' : '多 ') + Math.abs(delta) + ' 次调用，付费档预计' +
          (saved >= 0 ? '节省 ' : '多付 ') + usd(Math.abs(saved));
      return `<article ${run.id === selected?.id ? 'class="ocr-current"' : ''}><h3><a href="${runLink(run.id)}">${esc(run.name)}</a></h3>
        <p>${esc(run.description)}</p>
        <div class="ocr-key"><strong>${pct(run.passed / run.total)}</strong><small>整图一致 · ${run.passed} / ${run.total}</small></div>
        <dl><div><dt>字符错误率</dt><dd>${pct(run.charErrorRate)}</dd></div>
        <div><dt>OCR 调用</dt><dd>${run.calls} 次</dd></div>
        <div><dt>OCR 总耗时</dt><dd>${ms(run.durationMs)}</dd></div>
        <div><dt>付费档估算</dt><dd>${usd(run.estimatedUsd)}</dd></div></dl>
        <small>${esc(costChange)}</small>
        <a class="text-link" href="${runLink(run.id)}">${run.id === selected?.id ? '当前实测' : '查看实测'} →</a></article>`;
    }).join('')}</div></section>
    <section class="panel ocr-panel"><h2>调用与计费</h2><div class="ocr-cost"><div><h3>本机实测</h3><p>${esc(d.engine)} 在本机运行，本轮云端 OCR 账单为 <strong>${usd(baseline.billedUsd)}</strong>。表中耗时为本次 OCR 调用耗时。</p></div>
    <div><h3>按图计费估算</h3><p>按 ${esc(cloud.provider)} 的单价 <strong>${usd(cloud.usdPer1000)} / 千张</strong> 估算。若本批完全落入月度免费额度，各方案费用均为 ${usd(baseline.freeTierUsd)}。</p>
    <details><summary>查看计费前提与来源</summary><p>${esc(cloud.assumptions)}</p><a class="text-link" href="${esc(cloud.url)}" target="_blank" rel="noreferrer">官方价目 · ${esc(cloud.checkedAt)} ↗</a></details></div></div></section>`;
}

function figure(file, title, width, height, esc) {
  const url = esc(picture(file));
  return `<figure><a href="${url}" target="_blank" rel="noreferrer" title="打开原图"><img src="${url}" width="${width}" height="${height}" alt="${esc(title)}" loading="lazy"></a>
    <figcaption>${esc(title)} · ${width} × ${height} <a href="${url}" target="_blank" rel="noreferrer">原图 ↗</a></figcaption></figure>`;
}

function inspectSamples(root, d, selected, esc) {
  const selector = root.querySelector('[data-ocr-sample]');
  const filter = root.querySelector('[data-ocr-filter]');
  const panel = root.querySelector('[data-ocr-evidence]');
  function show() {
    const sample = d.samples.find(s => s.id === selector.value);
    if (!sample) {
      panel.innerHTML = '<p class="muted">本方案没有文字不一致的样本。</p>';
      return;
    }
    const item = selected?.items.find(entry => entry.sampleId === sample.id);
    const receipt = item && selected.receipts.find(entry => entry.id === item.callId);
    const runs = selected ? [selected] : d.runs;
    const calls = item ? (item.attempts || [item.callId])
      .map(id => selected.receipts.find(call => call.id === id)) : [];
    panel.innerHTML = `<div class="ocr-images">${figure(sample.image, '原始截图 · ' + sample.id, sample.width, sample.height, esc)}
      ${calls.filter(call => call.image !== sample.image).map(call =>
        figure(call.image, '送入 OCR 的组合图', call.width, call.height, esc)).join('')}</div>
      ${item?.decisionReason ? `<div class="ocr-decision"><h3>Agent 判断 · ${item.retried ? '单独复查' : '采用首轮识别'}</h3>
        <p>${esc(item.decisionReason)}</p>${item.retried ? `<details><summary>查看首次拼图识别文字</summary><pre>${esc(item.firstOutput || '（未识别出文字）')}</pre></details>` : ''}</div>` : ''}
      <div class="ocr-transcripts"><article><h3>标准文字</h3><pre>${esc(sample.expected)}</pre></article>
      ${runs.map(run => {
        const row = run.items.find(entry => entry.sampleId === sample.id);
        return `<article><h3>${esc(run.name)} · 识别原文</h3><p class="ocr-outcome">${row.score === 100 ? '全文一致' : '存在差异'} · ${row.edits} 处字符编辑 / ${row.referenceChars} 个标准字符</p><pre>${esc(row.rawOutput || '（未识别出文字）')}</pre></article>`;
      }).join('')}</div>
      ${receipt ? `<details class="ocr-receipt"><summary>查看调用记录 · ${calls.length} 次</summary>${calls.map((call, i) => `<dl>
        <div><dt>${i + 1} · 调用编号</dt><dd>${esc(call.id)}</dd></div><div><dt>同次处理的截图</dt><dd>${esc(call.sampleIds.join('、'))}</dd></div>
        <div><dt>调用耗时</dt><dd>${ms(call.durationMs)}</dd></div><div><dt>输入图片</dt><dd><a href="${esc(picture(call.image))}" target="_blank" rel="noreferrer">${call.width} × ${call.height} · 查看原图 ↗</a></dd></div><div><dt>输入图 SHA-256</dt><dd><code>${esc(call.sha256)}</code></dd></div></dl>`).join('')}</details>` : ''}`;
  }
  function options() {
    const missed = selected && new Set(selected.items.filter(item => item.score !== 100).map(item => item.sampleId));
    const available = d.samples.filter(sample => filter?.value !== 'failed' || missed.has(sample.id));
    const old = selector.value;
    selector.innerHTML = available.map(sample =>
      `<option value="${esc(sample.id)}">${esc(sample.id)} · ${esc(sample.category)}</option>`).join('');
    selector.disabled = !available.length;
    if (available.some(sample => sample.id === old)) selector.value = old;
    show();
  }
  if (filter) filter.onchange = options;
  selector.onchange = show;
  options();
}

export async function mountOCR(root, ui, runId) {
  const d = await evidence();
  const esc = ui.esc;
  const selected = d.runs.find(run => run.id === runId);
  if (runId && !selected) throw Error('找不到该 OCR 评测记录。');
  const href = selected ? '#/tasks' : '#/datasets';
  const missedErrors = selected?.items.filter(item => item.retried === false && item.score !== 100).length;
  root.innerHTML = `<div class="ocr-report"><header class="page-head"><div><a class="back" href="${href}">← ${selected ? '评测任务' : '评测集'}</a>
    <h1>${esc(selected?.name || d.name)}</h1><p>${esc(selected?.description || d.description)}</p></div>
    ${selected ? `<a class="secondary" href="${setLink(d.id)}">查看截图评测集</a>` : ui.publicDemo ? `<a class="secondary" href="#/tasks/new?dataset=${encodeURIComponent(d.id)}">用此题集逐张评测</a>` : `<a class="secondary" href="#/tasks?dataset=${encodeURIComponent(d.id)}">查看实测任务</a>`}</header>
    ${selected?.decisionRule ? `<section class="panel ocr-panel"><h2>Agent 复查规则</h2><p>${esc(selected.decisionRule)}</p>
      <strong>本轮 ${selected.total} 张截图中，${selected.retryCount} 张触发单独复查，共调用 OCR ${selected.calls} 次。另有 ${missedErrors} 张通过了字段检查，识别文字仍有差异。</strong></section>` : ''}
    ${comparison(d, selected, esc)}
    <section class="panel ocr-panel"><h2>逐张核对</h2>
    <div class="ocr-tools"><label>样本 <select data-ocr-sample></select></label>
    ${selected ? '<label>结果 <select data-ocr-filter><option value="all">全部截图</option><option value="failed">仅看有差异</option></select></label>' : ''}</div>
    <div data-ocr-evidence></div></section>
    <section class="panel ocr-panel"><h2>实测方法</h2><p>${esc(d.methodology)}</p>
    <p class="muted">采集时间 ${esc(ui.date(selected?.createdAt || d.createdAt))} · 题集版本 ${esc(d.version)}</p>
    <a class="text-link" href="${esc(evidenceUrl.href)}" target="_blank" rel="noreferrer">查看完整原始记录 ↗</a></section></div>`;
  inspectSamples(root, d, selected, esc);
}
