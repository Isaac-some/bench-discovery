const examples = [
  {
    id: 'dataset', route: '#/datasets', action: '打开评测集',
    label: '评测集',
    title: '核对每一道题和标准答案',
    description: '导入 CSV、JSON 或带附件的 ZIP，在样本面板对照输入、标准答案和判分规则。待复核的题目会单独标记。',
    detail: '示例题集包含四道订单计算题，使用数值规则判分。',
    alt: '样本核对界面，展示订单计算题的题目、标准答案与判分规则',
  },
  {
    id: 'task', route: '#/dashboard', action: '现场运行评测',
    label: '任务与结果',
    title: '从总体成绩追到单题输出',
    description: '选择模型、评测集和判分规则后运行任务，也可以回传外部方案的输出。结果页逐题列出作答与标准答案，记录评测版本和 Wiki 回写状态。',
    detail: '四个演示输出中，有一个折扣金额算错。示例成绩仅用于展示判分流程。',
    alt: '任务结果界面，四道示例题完成判分，三道正确，一道错误',
  },
  {
    id: 'report', route: '#/inquiry', action: '浏览问询示例',
    label: '问询报告',
    title: '带着证据挑选下一轮评测对象',
    description: '在预置问询报告中查看候选、已有依据和证据缺口，沿示例查询轨迹阅读来源，再把候选带入实际评测。',
    detail: '公开问询台使用示例数据，浏览和切换报告均不调用模型。',
    alt: '扫描档案转换示例报告，含摘要、证据缺口、候选方案与查询轨迹',
  },
];

function imageFor(example) {
  return new URL('./team-demo-' + example.id + '.webp', import.meta.url).href;
}

export function mountPublicCapabilities(root) {
  root.innerHTML = `<div class="pc-workspace">
    <header class="pc-title"><h1>平台能力</h1><p>从查找资源，到用自己的题目验证候选方案。</p><a class="primary" href="#/dashboard">进入评测工作台</a></header>
    <section class="pc-links" aria-label="在线体验">
      <a href="#/discover"><strong>发现与检索 <span aria-hidden="true">↗</span></strong><small>按中文名称、用途或信源查找资源</small></a>
      <a href="#/discover?view=boards"><strong>排行榜 <span aria-hidden="true">↗</span></strong><small>对照测项、评测条件与源站成绩</small></a>
      <a href="#/discover?view=audit"><strong>检索记录 <span aria-hidden="true">↗</span></strong><small>查看每轮新增、错收与漏收复评</small></a>
      <a href="#/wiki"><strong>公开 Wiki <span aria-hidden="true">↗</span></strong><small>从研究结论回到原文和引用位置</small></a>
    </section>
    <section class="pc-show"><header><h2>工作区功能</h2>
      <div class="pc-choices" role="group" aria-label="选择展示界面">${examples.map(x =>
        '<button type="button" data-example="' + x.id + '">' + x.label + '</button>').join('')}</div></header>
      <div class="pc-example"></div>
    </section></div>`;
  const panel = root.querySelector('.pc-example');
  const buttons = [...root.querySelectorAll('[data-example]')];
  function show(example) {
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.example === example.id)));
    const url = imageFor(example);
    panel.innerHTML = `<div class="pc-explain"><h3>${example.title}</h3><p>${example.description}</p>
      <p class="pc-example-detail">${example.detail}</p><div class="pc-example-actions"><a class="primary" href="${example.route}">${example.action}</a><a href="${url}" target="_blank" rel="noopener noreferrer">查看大图 ↗</a></div></div>
      <figure><img src="${url}" alt="${example.alt}" width="1770" height="1215"></figure>`;
  }
  buttons.forEach((button, index) => button.addEventListener('click', () => show(examples[index])));
  show(examples[0]);
}
