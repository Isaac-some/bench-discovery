// The static site only reads published files under its own project URL.
import {queryResources, pageValues, slicePage} from './team-catalog-search.js';
import {rankWiki, termsFor} from './team-wiki-search.js';

const cache = new Map();
async function load(name) {
  if (!cache.has(name)) {
    const read = async () => {
      const res = await fetch(new URL('../data/' + name + '.json.gz', import.meta.url));
      if (!res.ok) throw Error('未能读取公开快照（' + res.status + '）');
      // Some hosts transparently send gzip as Content-Encoding, others serve it as a file.
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(bytes));
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Response(stream).json();
    };
    cache.set(name, read().catch(e => { cache.delete(name); throw e; }));
  }
  return cache.get(name);
}
let resources;
async function readCatalog(query) {
  const header = await load('home');
  const page = pageValues(query);
  if (page.page === 1 && page.limit <= header.items.length &&
      !['kind','source','q','capability','scenario','access','evidence'].some(k => query.get(k)))
    return {...header, ...page, items:header.items.slice(0,page.limit)};
  if (!resources) {
    const rows = await load('resources');
    for (const row of rows) row.sourceIds = new Set(row.sourceIds);
    resources = rows;
  }
  return queryResources({metadata:header,items:resources}, query, page);
}
export async function publicRead(path) {
  const {pathname, searchParams:q} = new URL(path, 'https://bench.invalid');
  if (pathname === '/api/team/discovery/daily') {
    const res = await fetch(new URL('../data/daily-discovery.json', import.meta.url), {cache:'no-cache'});
    if (!res.ok) throw Error('每日热点暂时无法读取');
    return res.json();
  }
  if (pathname === '/api/team/discovery') return readCatalog(q);
  if (pathname === '/api/team/discovery/boards') {
    const {boards} = await load('home');
    const idx = boards.findIndex(b => b.id === q.get('id'));
    if (idx < 0) throw Error('没有找到榜单');
    const rows = await load('board-' + idx);
    const page = pageValues(q);
    return {board:boards[idx],items:slicePage(rows,page),total:rows.length,...page};
  }
  if (pathname === '/api/team/wiki/page') {
    const id = (q.get('id') || 'index').replace(/^wiki:\/\/team\//,'');
    if (id === 'index') return load('wiki-home');
    const lookup = await load('wiki-routes');
    if (!Object.hasOwn(lookup,id)) throw Error('该条目未收录于公开知识库');
    const [part, position] = lookup[id];
    return (await load('wiki-' + part))[position];
  }
  if (pathname === '/api/team/wiki') {
    const query = (q.get('q') || '').trim().slice(0,300);
    const rows = await load('wiki-search');
    const {pool} = rankWiki(rows,query,termsFor(query),[],undefined,true);
    return {total:pool.length,hits:pool.slice(0,12).map(r=>r.row.p)};
  }
  throw Error('没有找到公开资料');
}
