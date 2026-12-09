import { memoryConditionsDigest } from './team-lift-memory.js';
import { liftPreflight, attachLiftRun, compareLift, restoreLiftProject } from './team-lift-core.js';

const detail = project => ({ ...restoreLiftProject(project), comparison: compareLift(project) });

export async function demoLift(url, options, store) {
  const [, , , , id, action] = url.pathname.split('/');
  const method = options.method || 'GET';
  const body = typeof options.body === 'string' ? JSON.parse(options.body) : options.body;
  if (method === 'GET' && !id) {
    const projects = await store.list('liftProjects');
    return { projects: projects.sort((a,b) => b.createdAt.localeCompare(a.createdAt)).map(p => ({
      id:p.id, name:p.name, datasetId:p.datasetId, datasetVersion:p.datasetVersion,
      model:p.model, harness:p.harness, session:p.session, createdAt:p.createdAt,
      bindings:p.bindings.map(({role,batch,runId}) => ({role,batch,runId})),
    })) };
  }
  if (method === 'POST' && (!id || id === 'preflight') && !action) {
    const dataset = await store.get('datasets', body?.datasetId || '');
    if (!dataset) throw Error('请先选择已导入的评测集版本。');
    const checked = liftPreflight(body,dataset);
    if (id === 'preflight') return checked;
    const {plan} = checked;
    const project = { ...plan, id:crypto.randomUUID(), createdAt:new Date().toISOString(), bindings:[] };
    await store.put('liftProjects',project);
    return detail(project);
  }
  if (method === 'GET' && id && !action) {
    const project = await store.get('liftProjects',id);
    if (!project) throw Error('找不到这个对照项目。');
    return detail(project);
  }
  if (method === 'POST' && id && action === 'results') {
    const run = await store.get('runs',body?.runId || '');
    if (!run) throw Error('找不到待登记的运行记录。');
    const conditions = await memoryConditionsDigest(run);
    const project = await store.updateLiftProject(id,previous => attachLiftRun(previous,body,run,conditions));
    return detail(project);
  }
  throw Error('对照项目接口不存在。');
}
