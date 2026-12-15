const notice = '未接入 AI，暂不支持配置 AI，并非落地产品。';

export function mountAccess(root, route, ui) {
  if (route === 'settings') {
    root.innerHTML = `<div class="page-head"><div><h1>个人设置</h1><p>个人检索模型未启用</p></div></div>
      <section class="panel pad stack"><h2>问询台检索模型</h2>
      <p>${notice}</p><div class="actions"><a class="secondary" href="#/inquiry">进入问询台</a></div></section>`;
    return;
  }
  if (route === 'harnesses') {
    root.innerHTML = `<header class="page-head"><div><a class="back" href="#/tasks">← 评测任务</a>
      <h1>评测方案</h1></div></header><section class="panel pad stack"><h2>框架对照</h2>
      <div class="actions"><a class="primary" href="#/tasks/lift">生产对照项目</a>
      <a class="secondary" href="#/tasks/control">单变量对照</a>
      <a class="secondary" href="#/discover?view=harnesses">查看已有实测</a></div></section>`;
    return;
  }
  root.innerHTML = `<header class="page-head"><div><h1>评测模型</h1><p class="muted">${notice}</p></div>
    <div class="actions"><a class="secondary" href="#/harnesses">评测方案</a>
      <button class="primary" data-prototype-test type="button">添加模型</button></div></header>
    <section class="panel" aria-label="模型列表"><div class="panel-head"><h2>团队模型 <small class="subtle">0</small></h2></div>
    <div class="empty"><h3>暂无已接入的模型</h3><p>在线原型不支持此项演示</p>
    <button class="secondary" data-prototype-test type="button">测试连接</button></div></section>`;
}
