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
// This relation points only to records in the anonymous public export. Entry numbers
// refer to zero-based offsets in resources.json.gz, plus the public PDF parser.
let edition, directory;
function readEdition() {
  if (!edition) edition = fetch(new URL('./catalog-order.json', import.meta.url)).then(res => {
    if (!res.ok) throw Error('无法读取公开目录顺序');
    return res.json();
  }).catch(e => { edition=undefined; throw e; });
  return edition;
}

function enrich(item, snapshot, orderIndex) {
  const [scene, evidence, reason, reviewState] = snapshot.order[orderIndex];
  const profile = Object.hasOwn(snapshot.profiles, item.id) ? snapshot.profiles[item.id] : null;
  return {...item, ...profile, reviewState, order: {scene, evidence, reason}};
}
async function catalogRows() {
  if (!directory) directory = Promise.all([load('resources'),readEdition()]).then(([rows, snapshot])=>{
    const sources=[...rows,snapshot.additional];
    if (snapshot.rows.length!==sources.length) throw Error('资源目录版本已变化，请刷新后重试。');
    const scores=new Map();
    const items=snapshot.rows.map(([index,orderIndex,gradeIndex,rank])=>{
      const row=sources[index];
      const item=enrich(row.item,snapshot,orderIndex);
      const [status, reason, base, parts]=snapshot.scoring[gradeIndex];
      const grade=status==='scored'
        ? {status,reason,base,parts,score:base+parts.reduce((a,b)=>a+b,0),tie:0,tiesPaused:true}
        : {status,reason};
      scores.set(item.id,{rank,grade});
      const extra=[item.profile?.summary,item.profile?.usage,item.order.scene,item.descriptionZh].filter(Boolean);
      return {...row,item,sourceIds:new Set(row.sourceIds),text:row.text+' '+extra.join(' ').toLowerCase()};
    });
    // Only previously scored slots exchange positions in preview. Text search
    // keeps its own relevance ordering. Neither path writes to the normal list.
    function preview(matches,searching) {
      const preview={available:true,tiesPaused:true,searching,scored:0,changed:0,missing:0,excluded:0,stale:0};
      const slots=[];
      const result=matches.map(({item},i)=>{
        const {grade,rank}=scores.get(item.id);
        preview[grade.status]++;
        if (!searching && grade.status==='scored') slots.push(i);
        return {item:{...item,trialOrder:{...grade,originalPosition:i+1}},rank};
      });
      const ranked=slots.map(i=>result[i]).sort((a,b)=>a.rank-b.rank);
      slots.forEach((i,j)=>{
        if (result[i]!==ranked[j]) preview.changed++;
        result[i]=ranked[j];
      });
      return {matches:result,preview};
    }
    return {items,preview};
  }).catch(e=>{directory=undefined;throw e;});
  return directory;
}

async function readCatalog(query) {
  const [header,snapshot]=await Promise.all([load('home'),readEdition()]);
  const page=pageValues(query);
  const items=snapshot.top.map((item,i)=>({...enrich(item,snapshot,snapshot.rows[i][1]),position:i+1}));
  const featured=snapshot.featured.map(id=>items.find(item=>item.id===id));
  const {sourceId,source,url}=snapshot.additional.item;
  const metadata={...header,total:snapshot.rows.length,counts:{...header.counts,tool:header.counts.tool+1},
    sources:[...header.sources,{id:sourceId,name:source,url,count:1,status:'document',checkedAt:snapshot.additional.item.observedAt}],
    featured,editorial:items.filter(item=>item.trial)};
  if (page.page===1 && page.limit<=items.length &&
      !['id','kind','source','q','capability','scenario','access','evidence','status','sort'].some(k=>query.get(k)))
    return {...metadata,...page,items:items.slice(0,page.limit)};
  const rows=await catalogRows();
  return queryResources({metadata,items:rows.items},query,page,rows.preview);
}

const toolRef=page=>({id:page.id,name:page.name,summary:page.summary,kind:page.kind});
async function wikiPage(id) {
  const snapshot=await readEdition();
  if (id==='index') {
    const home=await load('wiki-home');
    return {...home,related:home.related.map(r=>r.id==='index:tool'?{...r,count:r.count+1}:r)};
  }
  if (id===snapshot.page.id) return {...snapshot.page,...snapshot.profiles[id]};
  const lookup=await load('wiki-routes');
  if (Object.hasOwn(lookup,id)) {
    const [part,position]=lookup[id];
    const page=(await load('wiki-'+part))[position];
    if (page.id==='index:tool') {
      const related=[toolRef(snapshot.page),...page.related];
      return {...page,related,summary:related.length+' 个可追溯条目'};
    }
    return Object.hasOwn(snapshot.profiles,page.id)?{...page,...snapshot.profiles[page.id]}:page;
  }
  // Some reviewed resources now have public catalog entries, but the earlier
  // archive had not generated their Wiki pages. Use their own published facts.
  const {items}=await catalogRows();
  const resource=items.find(({item})=>item.id===id&&item.reviewState==='reviewed')?.item;
  if (!resource) throw Error('未找到知识页');
  const {name,kind,description,descriptionZh,profile,trial,version,reviewState,source,url}=resource;
  return {id,name,kind,type:'entity',summary:descriptionZh||description,profile,trial,version,reviewState,
    citations:[{source,url,quote:description||descriptionZh}],related:[]};
}
export async function publicRead(path) {
  const {pathname, searchParams:q} = new URL(path, 'https://bench.invalid');
  if (pathname === '/api/team/discovery/daily') {
    const res = await fetch(new URL('../data/daily-discovery.json', import.meta.url), {cache:'no-cache'});
    if (!res.ok) throw Error('每日热点暂时无法读取');
    return res.json();
  }
  if (pathname === '/api/team/discovery/trials') return {records:(await readEdition()).records};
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
    return wikiPage(id);
  }
  if (pathname === '/api/team/wiki') {
    const query = (q.get('q') || '').trim().slice(0,300);
    const [archive,snapshot]=await Promise.all([load('wiki-search'),readEdition()]);
    const rows=[{title:snapshot.additional.title,text:snapshot.additional.text+' '+snapshot.additional.translated,p:toolRef(snapshot.page)},...archive];
    const {pool} = rankWiki(rows,query,termsFor(query),[],undefined,true);
    return {total:pool.length,hits:pool.slice(0,12).map(r=>r.row.p)};
  }
  throw Error('没有找到公开资料');
}
