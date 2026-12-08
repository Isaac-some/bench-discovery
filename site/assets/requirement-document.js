// Read one local ZIP member and enforce both declared and actual output lengths.
export async function zipMember(file, entry, directoryOffset, limit) {
  const {headerOffset, compressedSize, uncompressedSize, method} = entry;
  if (entry.encrypted || entry.symlink || ![0,8].includes(method) || uncompressedSize > limit)
    throw Error('ZIP 成员类型不支持或展开后过大。');
  const header = new DataView(await file.slice(headerOffset, headerOffset + 30).arrayBuffer());
  if (header.byteLength !== 30 || header.getUint32(0,true) !== 0x04034b50 ||
      header.getUint16(8,true) !== method) throw Error('ZIP 文件头无效。');
  const begin = headerOffset + 30 + header.getUint16(26,true) + header.getUint16(28,true);
  if (begin + compressedSize > directoryOffset) throw Error('ZIP 文件范围无效。');
  const data = file.slice(begin,begin+compressedSize);
  if (method === 0) {
    if (data.size !== uncompressedSize) throw Error('ZIP 文件长度不符。');
    return data;
  }
  const reader = data.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const parts = [];
  let size = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > uncompressedSize) throw Error('ZIP 展开内容超过声明长度。');
      parts.push(value);
    }
  } finally {
    await reader.cancel();
  }
  if (size !== uncompressedSize) throw Error('ZIP 展开内容不完整。');
  return new Blob(parts);
}

export async function zipDirectory(file) {
  const tailOffset = Math.max(0, file.size - 65557);
  const tail = new DataView(await file.slice(tailOffset).arrayBuffer());
  let end = tail.byteLength - 22;
  while (end >= 0 && (tail.getUint32(end, true) !== 0x06054b50 ||
    end + 22 + tail.getUint16(end + 20, true) !== tail.byteLength)) end--;
  if (end < 0 || tail.getUint32(end + 4, true) !== 0) throw Error('无法读取 ZIP 目录。');
  const count = tail.getUint16(end + 10, true);
  const size = tail.getUint32(end + 12, true);
  const offset = tail.getUint32(end + 16, true);
  if (count > 4000 || size > 4 * 1024 * 1024 || offset + size !== tailOffset + end) {
    throw Error('ZIP 目录不受支持或已损坏。');
  }
  const directory = new DataView(await file.slice(offset, offset + size).arrayBuffer());
  const entries = new Map();
  let cursor = 0;
  for (let index = 0; index < count; index++) {
    if (cursor + 46 > size || directory.getUint32(cursor, true) !== 0x02014b50) throw Error('ZIP 目录已损坏。');
    const length = directory.getUint16(cursor + 28, true);
    const next = cursor + 46 + length + directory.getUint16(cursor + 30, true) + directory.getUint16(cursor + 32, true);
    if (next > size) throw Error('ZIP 目录已损坏。');
    const name = new TextDecoder().decode(new Uint8Array(directory.buffer, cursor + 46, length));
    if (/^[/\\]|[:\\\u0000-\u001f]|(?:^|\/)\.\.(?:\/|$)/u.test(name)) throw Error('ZIP 中存在无效文件路径。');
    if (name && !name.endsWith('/') && !name.startsWith('__MACOSX/')) {
      if(entries.has(name))throw Error('ZIP 中存在重复文件路径。');
      entries.set(name,{uncompressedSize:directory.getUint32(cursor+24,true),method:directory.getUint16(cursor+10,true),
        symlink:(directory.getUint32(cursor+38,true) >>> 28) === 10, encrypted:directory.getUint16(cursor+8,true)&1,headerOffset:directory.getUint32(cursor+42,true),
        compressedSize:directory.getUint32(cursor+20,true)});
    }
    cursor = next;
  }
  return {entries,offset};
}
export async function readRequirementDocument(file) {
  if(!file||file.size>5*1024*1024)throw Error('需求文档最大 5 MB。');
  if(/\.(?:txt|md)$/i.test(file.name))return file.text();
  if(!/\.docx$/i.test(file.name))throw Error('支持 DOCX、Markdown 和纯文本。');
  const {entries,offset}=await zipDirectory(file);
  const document=entries.get('word/document.xml');
  if(!document||document.encrypted||![0,8].includes(document.method)||
    document.uncompressedSize>2000000||document.compressedSize>2000000)throw Error('无法读取此 DOCX 正文。');
  const xml=await (await zipMember(file,document,offset,2000000)).text();
  if(!xml||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('DOCX 正文格式无效。');
  const parsed=new DOMParser().parseFromString(xml,'application/xml');
  const namespace='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const paragraphs=[...parsed.getElementsByTagNameNS(namespace,'p')];
  const text=paragraphs.map(p=>[...p.getElementsByTagNameNS(namespace,'t')].map(t=>t.textContent).join('')).join('\n');
  if(!text.trim())throw Error('文档没有可提取正文。图片内文字请先转为文本。');
  return text;
}
