import { order } from './work-order-data.js';

const paths = {
  source: 'discover?id=pymupdf4llm',
  wiki: 'wiki?id=pymupdf4llm',
  question: 'inquiry/work-order',
  report: 'inquiry/work-order-report',
  basket: 'tasks/new?selection=work-order',
  plan: 'tasks/tool-check?plan=pdf-table-v1&selection=work-order',
  result: 'tasks/tool-check?run=pdf-table-2514',
  rule: 'cte?id=pdf-table',
};
const labels = { source:'发现', wiki:'三层 Wiki', question:'需求', report:'报告', basket:'候选区', plan:'配置', result:'结果', rule:'经验' };
const source = 'https://pymupdf.readthedocs.io/en/latest/pymupdf4llm/index.html';
const href = id => '#/' + paths[id];
const link = (id, label, style='secondary') => `<a class="${style}" href="${href(id)}">${label}</a>`;
const next = (id, label) => link(id, label+' →', 'primary');
const action = (...items) => '<div class="actions">'+items.join('')+'</div>';
const samples = order.samples.map(s => `<a class="secondary" href="./samples/${s.id}.pdf" download>下载原始样本 · ${s.name.split(' · ').at(-1)} ↓</a>`);
const origin = `<a href="${source}" target="_blank" rel="noopener noreferrer">PyMuPDF4LLM 官方文档 ↗</a>`;

export function workOrderStep(base, params) {
  if (base === 'tasks/tool-check') return params.has('run') ? (params.get('run') === 'pdf-table-2514' ? 'result' : '') : 'plan';
  for (const [step, path] of Object.entries(paths)) {
    const [route, q] = path.split('?');
    if (base === route && [...new URLSearchParams(q)].every(([key, value]) => params.get(key) === value)) return step;
  }
  return '';
}

function results(esc) {
  const [text, scan] = order.samples;
  const passed = sample => sample.checks.filter(i => i.passed).length;
  const item = check => `<td class="${check.passed ? 'yes' : 'no'}">${esc(check.actual)}</td>`;
  return `<h1>工具单测结果</h1>
    <p>2026 年 12 月 15 日 12:33 · PyMuPDF4LLM 2.2 · 历史实测 · ${(order.duration/1000).toFixed(2)} 秒</p>
    <section><h2>文字版通过，扫描版没有提取到文字</h2>
    <p>测试目标是确认表格能否直接交给标注员。固定工单 2514、工具版本和验收标准，关闭 OCR 和版面模型，只改变 PDF 是否包含文字层。</p>
    <div class="review-scroll"><table><caption>同一张工单的两种输入，每项必须全部符合</caption>
    <thead><tr><th>检查项</th><th>预期</th><th>01 文字版</th><th>02 扫描版</th></tr></thead>
    <tbody>${text.checks.map((c,i)=>`<tr><th scope="row">${esc(c.name)}</th><td>${esc(c.expected)}</td>${item(c)}${item(scan.checks[i])}</tr>`).join('')}</tbody>
    <tfoot><tr><th>通过项</th><td>8 / 8</td><td class="yes">${passed(text)} / 8</td><td class="no">${passed(scan)} / 8</td></tr></tfoot></table></div>
    <p>两种输入中有 1 种通过。扫描版的表格行数为 0，金额和帧数缺失。仅验证了 1 道独立题，不能推出其他版式的通过率，也不能据此比较两款工具。</p>
    ${order.samples.map((s,i)=>`<details ${i ? 'open' : ''}><summary>0${i+1} · ${esc(s.name)} · ${s.passed?'通过':'未通过'}</summary><pre>${esc(s.output || '空白输出，没有提取到任何内容。')}</pre>${samples[i]}</details>`).join('')}
    </section>${action(link('plan','查看运行配置'), link('report','查看原问询'), next('rule','查看相关经验与审核状态'))}`;
}

function content(step, esc) {
  switch (step) {
    case 'source': return `<h1>PyMuPDF4LLM</h1><p>工具 · 文档解析 · 已核对发布方资料</p>
      <section><h2>从 PDF 整理训练语料</h2><p>标注员需要保留表格中的行列对应关系。该工具能将 PDF 内容提取为 Markdown、JSON 或 TXT，本例只核验 Markdown。</p>
      <p>收录依据来自 ${origin}。仅有名字或同名项目未分清时，先放入「待补证」，补齐来源后再考虑推荐。</p>
      <p>来源可以说明工具支持哪些格式，表格能否保真还要看同一工单的运行结果。</p></section>
      ${action('<a class="secondary" href="#/discover">浏览公开目录</a>',link('result','查阅实测'),next('wiki','查看三层 Wiki'))}`;
    case 'wiki': return `<h1>PyMuPDF4LLM · 三层 Wiki</h1>
      <section><h2>L0　用来做什么</h2><p>将 PDF 文本和表格转为 Markdown，供训练语料整理和标注复核。</p>
      <h2>L1　输入、产物与适用条件</h2><p>输入有文字层的 PDF。输出 Markdown 表格，核对素材编号、帧数与金额能否逐行对应。没有文字层的扫描件须另行验证 OCR。</p>
      <h2>L2　如何核对</h2><p>发布方的 ${origin} 说明转换能力。${link('result','工单 2514 实测记录','inline')} 逐项列出该版本在未开启 OCR 时的结果。两种证据回答的问题不同。</p>
      </section>${action(link('source','查看来源'), next('question','在问询台核对需求'))}`;
    case 'question': return `<h1>问询台</h1><p>用已留存的工单回看需求如何拆解。示例不联网生成答案。</p>
      <section><h2>任务与验收要求</h2><blockquote>${esc(order.prompt)}</blockquote>
      ${action('<button type="button" class="secondary" data-copy>复制需求</button>','<a class="secondary" download href="./samples/work-order.txt">下载需求 TXT ↓</a>','<button type="button" class="primary" data-review>先核对需求</button>')}
      <div hidden data-parsed><h2>两个处理步骤</h2><p>文档文本提取 · 从有文字层的 PDF 提取内容。<br>内容重组 · 转为 Markdown，保留表格行列关系。</p>
      <h2>四条验收原话</h2><ol>${order.criteria.map(c=>'<li>'+esc(c)+'</li>').join('')}</ol>
      <p>扫描版仅用于对照。本次没有要求识别整批扫描件。</p>
      ${next('report','查询证据')}</div></section>
      ${action('<a class="secondary" href="#/inquiry">浏览其他问询</a>',link('report','直接看问询报告'))}`;
    case 'report': return `<h1>问询报告</h1><p>已留存的问询 · 文档转 Markdown · 12 月 15 日 12:33</p>
      <section><h2>先验证表格能否原样交付</h2>
      <p>两个处理步骤各检索 100 个关键词候选与 50 个向量候选，每步两路重合 44 项。排除转换方向相反或证据不足的结果后，45 项进入重排。合并为 20 个候选，最终展示 10 个方案与备选。</p>
      <ol class="candidate-list"><li><strong>mineru</strong><p>能将带文字层的 PDF 转为 Markdown。仍需用同一工单核对三行素材与合计。</p></li>
      <li><strong>PyMuPDF4LLM</strong><p>有对应的工单题组，可以直接核查文字版与扫描版。</p>
      <details><summary>查看依据与适用条件</summary><p>发布方说明支持 PDF → Markdown。选第二项是因为有同题验证的条件。两款工具尚未同题对测。</p>${link('wiki','查看 Wiki')}</details>
      ${action(next('basket','加入候选区'))}</li></ol>
      <details><summary>其余 8 个备选</summary><ol start="3">${order.candidates.slice(2).map(c=>'<li>'+esc(c)+'</li>').join('')}</ol><p>文档解析榜单仅作参考，不能替代业务验收。</p></details></section>
      ${action(link('question','查看原始需求'),link('basket','查看本次已选候选'))}`;
    case 'basket': return `<h1>候选区</h1><p>配置评测任务 · 预置候选 1 项</p><section><h2>PyMuPDF4LLM 2.2</h2>
      <p>来自工单问询的第二项。选择独立工具单测，核对已有工单即可。</p>
      ${action(link('report','问询依据'),next('plan','单测此工具 · 1 套题'))}</section>`;
    case 'plan': return `<h1>工具单测</h1><p>已关联问询候选 · 配置预览</p>
      <section><h2>标注工单转 Markdown</h2><p>PyMuPDF4LLM 2.2 · 关闭 OCR 与版面模型</p>
      <div class="review-fields"><label>题集范围<select name="scope"><option>文字版与扫描版</option><option>只测文字版</option><option>只测扫描版</option></select></label>
      <label>验收标准<select name="standard"><option>原有 8 项</option><option>加验工单编号 · 9 项</option></select></label></div>
      <p data-summary></p>${action(...samples)}
      <p>检查表头、分隔行、行数、三行素材及两项合计。全部一致才通过，空白输出算失败。</p>
      ${action('<button type="button" class="primary" data-prototype-test>运行工具单测</button>',link('result','查看已有实测结果'))}
      </section><p>已有结果固定使用两版工单和原有 8 项标准。修改预览选项不会改变这份记录。</p>`;
    case 'result': return results(esc);
    case 'rule': return `<h1>经验与审核状态</h1><p>候选 · 未参与正式重排</p>
      <section><h2>先看 PDF 是否有文字层</h2><p>同一份表格工单在 PyMuPDF4LLM 2.2、关闭 OCR 时，文字版通过全部 8 项，扫描版输出为空。四次复验只有一道独立题。</p>
      <p>适用范围仅限相同工具版本、相同输入条件与验收方式。扫描件、不同版本或禁用该工具时不沿用。</p>
      <h2>人工审核如何影响下次推荐</h2>
      <p>隔离回放中，人工选择「参与重排」后工具从第二升至第一，撤回后回到第二。也可以标记「证据不足」。线上只展示审核记录，不代替审核人决定。</p>
      </section>${action(link('result','回看证据'),link('report','回到问询报告'),next('question','再看需求'))}`;
  }
}

export function mountWorkOrder(root, step, ui) {
  document.title = labels[step] + ' · 标注工单 2514 · BENCH';
  root.innerHTML = `<article class="review">
    <nav class="review-nav" aria-label="工单演示路径">${Object.entries(labels).map(([id,label])=>
      `<a href="${href(id)}" ${id===step?'aria-current="step"':''}>${label}</a>`).join('')}</nav>
    <div class="eyebrow">标注工单　/　2514</div>${content(step, ui.esc)}</article>`;
  if (step === 'question') {
    root.querySelector('[data-copy]').onclick = async () => {
      try { await navigator.clipboard.writeText(order.prompt); ui.notify('已复制需求'); }
      catch { const range=document.createRange(); range.selectNodeContents(root.querySelector('blockquote')); window.getSelection().removeAllRanges(); window.getSelection().addRange(range); ui.notify('已选中需求，可手动复制'); }
    };
    root.querySelector('[data-review]').onclick = () => {
      const details = root.querySelector('[data-parsed]');
      details.hidden = false;
      details.scrollIntoView({block:'nearest'});
    };
  }
  if (step === 'plan') {
    const [scope, standard] = root.querySelectorAll('select');
    const update = () => {
      root.querySelector('[data-summary]').textContent = `预览范围 · ${scope.selectedOptions[0].text} · 每份核对 ${standard.selectedIndex ? '9 项，含工单编号 2514' : '8 项'}`;
    };
    scope.onchange = standard.onchange = update;
    update();
  }
}
