// The browser builds a stored ZIP. Images and video are already compressed.
const encoder = new TextEncoder();
const crcTable = Uint32Array.from({length:256}, (_,n) => {
  for (let bit = 0; bit < 8; bit++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});

async function storedZip(files) {
  if (files.length >= 65535) throw Error('附件数量超过 ZIP 格式上限。');
  const entries = [], directory = [];
  let offset = 0, directorySize = 0;
  for (const file of files) {
    const name = encoder.encode(file.path), size = file.blob.size;
    if (name.length > 65535 || offset + size + name.length + 30 > 0xffffffff)
      throw Error('素材包过大，超过 ZIP 格式上限。');
    const bytes = new Uint8Array(await file.blob.arrayBuffer());
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 255];
    crc = (crc ^ 0xffffffff) >>> 0;
    const local = new DataView(new ArrayBuffer(30)), central = new DataView(new ArrayBuffer(46));
    local.setUint32(0,0x04034b50,true);
    central.setUint32(0,0x02014b50,true);
    central.setUint16(4,20,true);
    for (const [view,start] of [[local,4],[central,6]]) {
      view.setUint16(start,20,true);
      view.setUint16(start+2,0x800,true); // UTF-8 member names.
      view.setUint16(start+8,33,true);    // 1980-01-01, the first representable date.
      view.setUint32(start+10,crc,true);
      view.setUint32(start+14,size,true);
      view.setUint32(start+18,size,true);
      view.setUint16(start+22,name.length,true);
    }
    central.setUint32(42,offset,true);
    entries.push(local.buffer,name,file.blob);
    directory.push(central.buffer,name);
    offset += 30 + name.length + size;
    directorySize += 46 + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  if (offset + directorySize > 0xffffffff) throw Error('素材包目录超过 ZIP 格式上限。');
  end.setUint32(0,0x06054b50,true);
  end.setUint16(8,files.length,true);
  end.setUint16(10,files.length,true);
  end.setUint32(12,directorySize,true);
  end.setUint32(16,offset,true);
  return new Blob([...entries,...directory,end.buffer], {type:'application/zip'});
}

function memberName(name) {
  const leaf = String(name || '').split(/[\\/]/u).at(-1) || '';
  const clean = leaf.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}._ -]/gu,'_').replace(/^\.+|[. ]+$/gu,'');
  if (!clean) return 'attachment';
  if (encoder.encode(clean).length > 220) return 'attachment' + (clean.match(/\.[A-Za-z0-9]{1,12}$/u)?.[0] || '');
  return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/iu.test(clean) ? '_' + clean : clean;
}

export async function frozenInputFiles(project, dataset, readAsset, readToolkit) {
  if (dataset.id !== project.datasetId || dataset.version !== project.datasetVersion)
    throw Error('评测集版本与冻结工单不符，请回到项目核对版本。');
  if (dataset.archived) throw Error('此版本是实测归档。请将原始可执行工单与素材导入后再导出。');
  const order = project.sampleIds, rows = new Map(dataset.samples.map(row => [row.id,row]));
  if (!order.length || new Set(order).size !== order.length || rows.size !== dataset.samples.length)
    throw Error('冻结工单包含缺失或重复的题号。');
  const files = [], inputs = [], outputs = [], assets = new Map();
  for (const id of order) {
    const row = rows.get(id);
    if (!row || !row.ready || typeof row.input !== 'string')
      throw Error('冻结工单中有题目不可用，请核对 ' + id + '。');
    const attachments = [];
    for (const a of row.attachments || []) {
      if (!a?.id || !a.readable || !a.mime) throw Error('题目 ' + id + ' 的附件不可读，请修复素材后重新导出。');
      if (!assets.has(a.id)) {
        let blob;
        try { blob = await readAsset(a.id); }
        catch { throw Error('无法取得题目 ' + id + ' 的附件 ' + a.name + '。'); }
        if (!(blob instanceof Blob) || !blob.size || blob.type.split(';')[0] !== a.mime)
          throw Error('题目 ' + id + ' 的附件为空或实际类型不符。');
        const path = 'assets/' + String(assets.size + 1).padStart(4,'0') + '/' + memberName(a.name);
        const hash = await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
        const sha256 = Array.from(new Uint8Array(hash),b => b.toString(16).padStart(2,'0')).join('');
        assets.set(a.id,{name:a.name,mime:a.mime,path,bytes:blob.size,sha256});
        files.push({path,blob});
      }
      const asset = assets.get(a.id);
      if (asset.name !== a.name || asset.mime !== a.mime) throw Error('重复附件的文件信息不一致。');
      attachments.push(asset);
    }
    inputs.push({datasetId:dataset.id,sampleId:id,input:row.input,answerFormat:row.answerFormat || '',attachments,
      ...(row.requiredFiles?.length ? {requiredFiles:row.requiredFiles} : {})});
    outputs.push({datasetId:dataset.id,sampleId:id,output:''});
  }
  const json = value => new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'});
  let toolkit;
  if(project.toolkit){
    const selected=project.toolkit;
    if(typeof readToolkit!=='function' || !/^[a-z][a-z0-9-]{0,63}$/.test(selected.id))throw Error('本环境未登记冻结的本机工具。');
    const blob=await readToolkit(selected);
    const hash=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
    if(Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')!==selected.sha256)throw Error('附加工具内容与冻结摘要不符');
    toolkit={...selected,path:'tools/'+selected.id+'.py'};
    files.push({path:toolkit.path,blob});
  }
  const conditions = {projectId:project.id,model:project.model,baseline:{harness:'direct',session:'fresh'},
    observationSeconds:project.observationSeconds || [],
    variant:{harness:project.harness,session:project.session,...(toolkit?{toolkit}:{})},datasetId:dataset.id,datasetVersion:dataset.version};
  const readme = '执行方先读取 execution.json 中登记的模型和两组执行条件。\n' +
    (conditions.observationSeconds.length ? '两组均从实际开始执行起计时，按 observationSeconds 的秒数记录当时的交付状态和证据编号。\n' : '') +
    '使用 task.json 中的工单顺序、题面和作答格式，按每题 attachments[].path 读取包内原始素材。\n' +
    '裸模型与框架使用同一份工单。请在执行端按已登记的模型、框架和会话条件运行。\n' +
    (toolkit?'本轮仅在框架条件提供 '+toolkit.path+'。'+toolkit.usage+'\n':'') +
    '将每题的原始回答填入 answers.json 的 output 字符串。保留 datasetId、sampleId 和题目顺序。\n' +
    '回到 BENCH 的生产对照项目，选择回传外部真实原答，粘贴已填写的 JSON。\n' +
    '每个附件的 bytes 和 sha256 可用于核对文件大小和内容。\n';
  return [
    {path:'task.json',blob:json({datasetId:dataset.id,datasetVersion:dataset.version,samples:inputs,...(toolkit?{variantToolkit:toolkit}:{})})},
    {path:'execution.json',blob:json(conditions)},
    {path:'answers.json',blob:json(outputs)}, {path:'README.txt',blob:new Blob([readme])}, ...files,
  ];
}

export async function frozenInputBundle(project, dataset, readAsset, readToolkit) {
  return storedZip(await frozenInputFiles(project,dataset,readAsset,readToolkit));
}
