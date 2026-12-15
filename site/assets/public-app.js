import { mountWorkOrder, workOrderStep } from './work-order.js';
import { reviewRecordKey, mountReviewRecord } from './review-records.js';
import { workspaceUI } from './team-ui.js';
import { mountDiscovery } from './team-discovery.js';
import { mountWikiPage } from './team-wiki-page.js';
import { publicRead } from './public-read.js';
import { demoStore } from './demo-store.js';
import { readFormalEvaluation } from './demo-archive.js';

const main = document.querySelector('#main');
const navigation = {
  discover: '发现',
  wiki: '知识库',
  dashboard: '工作概览',
  datasets: '评测集',
  tasks: '评测任务',
  inquiry: '问询台',
};
document.querySelector('#top-nav').innerHTML = Object.entries(navigation)
  .map(([id, label]) => '<a href="#/' + id + '">' + label + '</a>')
  .join('');

async function api(path, options = {}) {
  const url = new URL(path, location.origin);
  if (url.origin !== location.origin || !url.pathname.startsWith('/api/team/'))
    throw Error('工作区接口不存在');
  const section = url.pathname.split('/')[3];
  if (url.pathname === '/api/team/harness-evaluation' && (!options.method || options.method === 'GET'))
    return readFormalEvaluation();
  if (section === 'wiki' && (!options.method || options.method === 'GET')) {
    const { projectWiki } = await import('./team-lift-wiki.js');
    return projectWiki(url, () => publicRead(path), () => demoStore.list('liftProjects'), id => demoStore.get('liftProjects',id));
  }
  if (section === 'discovery' && (!options.method || options.method === 'GET'))
    return publicRead(path);
  if (section === 'lift') {
    const { demoLift } = await import('./demo-lift.js');
    return demoLift(url, options, demoStore);
  }
  if (section === 'datasets') {
    const { demoDatasets } = await import('./demo-datasets.js');
    return demoDatasets(url, options, demoStore);
  }
  if (['drafts', 'runs'].includes(section)) {
    const { demoRuns } = await import('./demo-runs.js');
    return demoRuns(url, options, demoStore);
  }
  if (['selections', 'inquiries'].includes(section)) {
    const { demoInquiry } = await import('./demo-inquiry.js');
    return demoInquiry(url, options, demoStore);
  }
  throw Error('没有找到该资源');
}
function unsupported() {
  ui.modal('在线原型不支持此项演示',
    '<div class="pad prototype-error"><p>未接入 AI，暂不支持配置 AI，并非落地产品。不会发起测试或生成新结果。</p>' +
    '<a class="primary" href="#/tasks/tool-check?run=pdf-table-2514">查看已有实测结果 →</a></div>');
}
document.addEventListener('click', event => {
  if (!event.target.closest('[data-prototype-test]')) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  unsupported();
}, true);
const ui = { ...workspaceUI(api), unsupported, publicDemo: true, wikiTitle: '公开知识库' };

document.querySelector('.dock').innerHTML = [
  ['tasks/new', 'plus', '配置评测任务'],
  ['datasets', 'upload', '打开评测集'],
  ['inquiry', 'inquiry', '打开问询台'],
]
  .map(
    ([route, icon, label]) =>
      '<a href="#/' + route + '" title="' + label + '" aria-label="' + label + '">' + ui.icon(icon) + '</a>',
  )
  .join('');

let cleanup;
let generation = 0;
async function render() {
  const version = ++generation;
  cleanup?.();
  cleanup = null;
  ui.closeModal();
  const [base, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [name, id] = base.split('/');
  if (name === 'capabilities') {
    location.replace('#/tasks');
    return;
  }
  const route = name || 'discover';
  const params = new URLSearchParams(query);
  const root = document.createElement('div');
  main.replaceChildren(root);
  window.scrollTo(0,0);
  root.innerHTML = '<p class="muted pad" role="status">正在读取工作区…</p>';
  const nav = document.querySelector('#top-nav');
  for (const link of nav.querySelectorAll('a')) {
    if (link.hash === '#/' + route) {
      link.setAttribute('aria-current', 'page');
      if (nav.scrollWidth > nav.clientWidth)
        nav.scrollLeft +=
          link.getBoundingClientRect().left -
          nav.getBoundingClientRect().left -
          (nav.clientWidth - link.offsetWidth) / 2;
    } else link.removeAttribute('aria-current');
  }
  document.title = (navigation[route] || '工作区') + ' · BENCH';
  try {
    const step = workOrderStep(base, params);
    if (step) return await mountWorkOrder(root, step, ui);
    const record = reviewRecordKey(base, params);
    if (record) return await mountReviewRecord(root, record, ui);
    if (!id && !query) {
      const shortcuts = {
        dashboard: [['工单实测','tasks/tool-check?run=pdf-table-2514'],['目录盲检','discover?view=trials'],['三层 Wiki 对照','tasks/wiki-comparison'],['经验审核','cte?id=pdf-table']],
        tasks: [['工单配置','tasks/tool-check?plan=pdf-table-v1&selection=work-order'],['工单结果','tasks/tool-check?run=pdf-table-2514'],['播客标注质检','tasks/batch?run=podcast-review'],['三层 Wiki 对照','tasks/wiki-comparison']],
        datasets: [['工单样例','tasks/tool-check?plan=pdf-table-v1&selection=work-order'],['三层 Wiki 评测集 · 60 题','datasets/wiki-comparison']],
        discover: [['工具来源示例','discover?id=pymupdf4llm'],['目录试排','discover?sort=trial'],['目录盲检','discover?view=trials']],
        wiki: [['三层 Wiki 示例','wiki?id=pymupdf4llm'],['经验与审核状态','cte?id=pdf-table']],
        inquiry: [['工单问询报告','inquiry/work-order-report'],['候选区示例','tasks/new?selection=work-order']],
      }[route];
      if (Array.isArray(shortcuts)) {
        const links = document.createElement('nav');
        links.className = 'review-links';
        links.setAttribute('aria-label','评审记录');
        links.innerHTML = '<strong>留存案例</strong>' + shortcuts.map(([label, page]) => '<a href="#/'+ui.esc(page)+'">'+label+' →</a>').join('');
        root.before(links);
      }
    }
    switch (route) {
      case 'discover':
        return await mountDiscovery(root, { ui, params });
      case 'wiki':
        return await mountWikiPage(root, { ui, params });
      case 'dashboard': {
        const { mountDashboard } = await import('./team-dashboard.js');
        return await mountDashboard(root, ui);
      }
      case 'datasets': {
        const { mountDatasets } = await import('./team-dataset-ui.js');
        return await mountDatasets(root, { id, ui, search:params });
      }
      case 'models': {
        root.innerHTML = '<section class="panel pad"><h1>在线原型不支持此项演示</h1>' +
          '<p>未接入 AI，暂不支持配置 AI，并非落地产品。</p><a class="secondary" href="#/tasks">查看评测任务</a></section>';
        return;
      }
      case 'tasks': {
        const { mountTasks } = await import('./team-tasks.js');
        const stop = await mountTasks(root, { id, ui, search: params });
        if (version === generation) cleanup = stop;
        else stop?.();
        return;
      }
      case 'inquiry': {
        const { mountDemoInquiry } = await import('./demo-inquiry.js');
        return await mountDemoInquiry(root, { id, ui });
      }
      default:
        throw Error('此页面不存在');
    }
  } catch (e) {
    root.innerHTML =
      '<div class="panel pad"><h2>未能打开页面</h2><p class="error">' +
      ui.esc(e.message) +
      '</p><button type="button" class="secondary">重新加载</button></div>';
    root.querySelector('button').onclick = render;
  }
}

document.querySelector('.skip').onclick = (event) => {
  event.preventDefault();
  main.focus();
};
window.addEventListener('hashchange', render);
render();
