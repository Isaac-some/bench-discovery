import {mountDiscovery} from './team-discovery.js';
import {mountWikiPage} from './team-wiki-page.js';
import {publicRead} from './public-read.js';

const main = document.querySelector('#main');
const dialog = document.querySelector('#overlay');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
function modal(title, body) {
  if (dialog.open) dialog.close();
  dialog.innerHTML = '<div class="panel-head"><h2>' + esc(title) + '</h2><button type="button" class="secondary">关闭</button></div>' + body;
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.showModal();
}
const ui = {api:publicRead, esc, modal, wikiTitle:'公开知识库'};
async function render() {
  if (dialog.open) dialog.close();
  const [route, query] = location.hash.slice(1).split('?');
  const wiki = route === '/wiki';
  const capabilities = route === '/capabilities';
  const root = document.createElement('div');
  main.replaceChildren(root);
  root.innerHTML = '<p class="muted pad" role="status">正在读取公开目录…</p>';
  for (const link of document.querySelectorAll('#top-nav a')) {
    if (link.hash === (wiki ? '#/wiki' : capabilities ? '#/capabilities' : '#/discover')) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  document.title = (wiki ? '公开知识库' : capabilities ? '平台能力' : '发现与推荐') + ' · BENCH';
  try {
    if (capabilities) {
      const {mountPublicCapabilities} = await import('./team-public-capabilities.js');
      return await mountPublicCapabilities(root);
    }
    await (wiki ? mountWikiPage : mountDiscovery)(root, {ui,params:new URLSearchParams(query)});
  } catch (e) {
    root.innerHTML = '<div class="panel pad"><h2>未能打开此页</h2><p>' + esc(e.message) + '</p><button type="button" class="secondary">重新加载</button></div>';
    root.querySelector('button').onclick = render;
  }
}
document.querySelector('.skip').onclick = e => { e.preventDefault(); main.focus(); };
window.addEventListener('hashchange', render);
render();
