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
  if (['drafts', 'models', 'runs'].includes(section)) {
    const { demoRuns } = await import('./demo-runs.js');
    return demoRuns(url, options, demoStore);
  }
  if (['selections', 'inquiries'].includes(section)) {
    const { demoInquiry } = await import('./demo-inquiry.js');
    return demoInquiry(url, options, demoStore);
  }
  throw Error('没有找到该资源');
}
const ui = { ...workspaceUI(api), publicDemo: true, wikiTitle: '公开知识库' };

document.querySelector('.dock').innerHTML = [
  ['tasks/new', 'plus', '发布评测任务'],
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
        const { mountModels } = await import('./team-models.js');
        return await mountModels(root, { id, ui });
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
