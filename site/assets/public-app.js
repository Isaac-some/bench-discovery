import { workspaceUI } from './team-ui.js';
import { mountDiscovery } from './team-discovery.js?v=20261215-hero';
import { mountWikiPage } from './team-wiki-page.js';
import { publicRead } from './public-read.js';
import { demoStore } from './demo-store.js';
import { readFormalEvaluation } from './demo-archive.js';

const main = document.querySelector('#main');
const navigation = {
  discover: '发现',
  standards: '评测策略',
  cte: 'CTE 知识库',
  dashboard: '工作概览',
  datasets: '评测集',
  models: '模型配置',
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
    '<div class="pad prototype-error">未接入 AI，暂不支持配置 AI，并非落地产品。</div>');
}
document.addEventListener('click', event => {
  if (!event.target.closest('[data-prototype-test]')) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  unsupported();
}, true);
const ui = { ...workspaceUI(api), unsupported, publicDemo: true, platform: true, briefTrial: true, wikiComparison: true, wikiTitle: '团队 Wiki' };

document.querySelector('.dock').innerHTML = [
  ['tasks/new', 'plus', '配置评测任务'],
  ['datasets', 'upload', '导入或装载评测集'],
  ['inquiry', 'inquiry', '打开快速问询'],
]
  .map(
    ([route, icon, label]) =>
      '<a href="#/' + route + '" title="' + label + '" aria-label="' + label + '">' + ui.icon(icon) + '</a>',
  )
  .join('');

document.addEventListener('pointerdown', () => { document.documentElement.dataset.input = 'pointer'; }, {capture:true, passive:true});
document.addEventListener('keydown', e => {
  if (!e.altKey && !e.ctrlKey && !e.metaKey) document.documentElement.dataset.input = 'keyboard';
}, {capture:true});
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
  const isCurrent = () => version === generation;
  const entered = stop => {
    if (isCurrent()) cleanup = stop;
    else stop?.();
  };
  if (route === 'discover' && main.firstElementChild?.classList.contains('discovery')) {
    try { await mountDiscovery(main.firstElementChild,{ui,params,isCurrent}); }
    catch (error) { if (isCurrent()) ui.notify(error.message); }
    return;
  }
  document.querySelector('.team-settings').setAttribute('aria-current',route === 'settings' ? 'page' : 'false');
  const root = document.createElement('div');
  main.replaceChildren(root);
  window.scrollTo(0,0);
  root.innerHTML = '<p class="muted pad" role="status">正在读取工作区…</p>';
  const nav = document.querySelector('#top-nav');
  for (const link of nav.querySelectorAll('a')) {
    if (link.hash === '#/' + (route === 'wiki' ? 'discover' : route)) {
      link.setAttribute('aria-current', 'page');
      if (nav.scrollWidth > nav.clientWidth)
        nav.scrollLeft +=
          link.getBoundingClientRect().left -
          nav.getBoundingClientRect().left -
          (nav.clientWidth - link.offsetWidth) / 2;
    } else link.removeAttribute('aria-current');
  }
  document.title = (navigation[route] || ({wiki:'团队 Wiki',settings:'个人设置',harnesses:'评测方案'})[route] || '工作区') + ' · BENCH';
  try {
    if (route === 'inquiry' || route === 'tasks' && ['new','tool-check'].includes(id)) {
      const { workOrderStep, mountWorkOrder } = await import('./work-order.js');
      const step = workOrderStep(base,params);
      if (step && isCurrent()) return entered(await mountWorkOrder(root,step,ui));
    }
    if ((route === 'datasets' || route === 'tasks') && id === 'wiki-comparison') {
      const { renderWikiComparison } = await import('./team-wiki-comparison.js');
      if (isCurrent()) return renderWikiComparison(root,{ui,params,isCurrent},route);
      return;
    }
    if (route === 'tasks' && (id === 'batch' && params.get('run') === 'podcast-review' || ['podcast-first','podcast-second'].includes(id))) {
      const { mountPodcast } = await import('./task-archive.js');
      return mountPodcast(root,id,ui);
    }
    switch (route) {
      case 'standards':
      case 'cte': {
        const { mountLibrary } = await import('./public-library.js?v=20261215-hero');
        if (isCurrent()) entered(await mountLibrary(root,{route,id,params,ui}));
        return;
      }
      case 'discover':
        return await mountDiscovery(root, { ui, params, isCurrent });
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
      case 'settings':
      case 'models':
      case 'harnesses': {
        const { mountAccess } = await import('./public-access.js');
        return mountAccess(root,route,ui);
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
