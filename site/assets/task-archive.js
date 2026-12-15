// Summary rows use the same task list and links as browser-created records.
export function archiveTasks() {
  const archived = {archived:true, source:'archive', status:'completed'};
  return [
    {...archived, id:'tool-check', route:'tool-check?run=pdf-table-2514', name:'工具单测 · 标注工单转 Markdown',
      kind:'tool-check', actor:'PyMuPDF4LLM · 2.2', total:2, scored:2, resultLabel:'1 / 2 题通过', createdAt:'2026-12-15T12:33:00+08:00'},
    {...archived, id:'wiki-comparison', name:'三层 Wiki 检索对照', actor:'60 题 · Luna Max 与 Sol Medium',
      kind:'wiki-comparison', status:'partial', stateLabel:'阶段记录', countLabel:'Luna 183 / 500 · Sol 500 / 500',
      resultLabel:'查看检索结果', datasetIds:['wiki-comparison'], createdAt:'2026-12-15T11:43:28+08:00'},
    {...archived, id:'podcast-review', route:'batch?run=podcast-review', name:'能力维度双测 · 正式长难题 · 12 题 × 2',
      kind:'platform-batch', actor:'GLM 5.3 Flash', status:'partial', stateLabel:'部分交付', scored:44,total:144,
      resultLabel:'11 次待核 · 89 次执行失败', createdAt:null},
  ];
}

export function mountPodcast(root,id,{pill}) {
  const rows=[
    ['podcast-first','Hermes','100','92.57'],
    ['podcast-second','DeepSeek Harness','69.5','92.57'],
  ];
  const one=rows.find(r=>r[0]===id);
  const title=one?'播客标注质检 · '+one[1]:'能力维度双测 · GLM 5.3 Flash · 正式长难题 · 12 题 × 2';
  document.title=title+' · BENCH';
  root.innerHTML=`<a class="back" href="#/tasks${one?'/batch?run=podcast-review':''}">← ${one?'返回批次':'评测任务'}</a>
    <header class="page-head"><div><h1>${title}</h1><p>${one?'GLM 5.3 Flash · SPEECHQC':'部分交付 · 已结束　144 / 144 次会话'}</p></div></header>
    ${one?'':`<div class="stats">${[['整批执行',144],['已判分',44],['待核',11],['执行失败',89]].map(([name,count])=>
      `<div class="stat"><div class="label">${name}</div><strong class="value">${count}</strong></div>`).join('')}</div>`}
    <section class="panel"><div class="panel-head"><h2>${one?'逐次得分':'播客标注质检'}</h2></div><div class="table-wrap">
    <table class="data-table">${one?`<thead><tr><th>执行轮次</th><th>执行框架</th><th>状态</th><th>得分</th></tr></thead>
      <tbody>${['首遍','第二遍'].map((label,i)=>`<tr><td>${label}</td><td>${one[1]}</td><td>${pill('completed','已判分')}</td><td>${one[i+2]} / 100</td></tr>`).join('')}</tbody>`:
      `<thead><tr><th>执行框架</th><th>模型</th><th>首遍得分</th><th>第二遍得分</th></tr></thead>
      <tbody>${rows.map(([key,name,a,b])=>`<tr><td><a href="#/tasks/${key}">${name}</a></td><td>GLM 5.3 Flash</td><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody>`}
    </table></div></section>`;
}
