export function targetUrl(baseUrl, protocol, modelId) {
  const url = new URL(baseUrl);
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !(
      url.protocol === 'https:' ||
      (url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname))
    )
  )
    throw Error('模型服务地址无效。');
  const path = url.pathname.replace(/\/+$/, '');
  if (protocol === 'gemini') {
    const name = modelId.replace(/^models\//, '');
    if (!/^[a-zA-Z0-9._-]+$/.test(name)) throw Error('Gemini 模型 ID 格式无效。');
    const suffix = '/models/' + encodeURIComponent(name) + ':generateContent';
    url.pathname = path.endsWith(suffix) ? path : (path || '/v1beta') + suffix;
  } else {
    const suffix = {
      'openai-chat': '/chat/completions',
      'openai-responses': '/responses',
      anthropic: '/messages',
    }[protocol];
    url.pathname = path.endsWith(suffix) ? path : (path || '/v1') + suffix;
  }
  return url;
}

export function checkAsset(asset, model) {
  const mime = asset.mime?.split(';')[0]?.toLowerCase() || '';
  if (!asset.readable) throw Error('附件不可读：' + asset.name);
  if (mime.startsWith('video/')) {
    if (model.videoInput?.mode === 'frames') {
      if (!model.inputs?.includes('image')) throw Error('抽帧需要已开启图片输入的模型。');
      return mime;
    }
    if (model.protocol !== 'gemini' || !model.inputs.includes('video'))
      throw Error('视频题需要已启用视频输入的 Gemini 接口。');
  } else if (mime.startsWith('image/')) {
    if (!model.inputs.includes('image')) throw Error('模型未开启图片输入。');
  } else if (!mime.startsWith('text/') && mime !== 'application/json') {
    throw Error('当前执行器不支持此附件类型：' + mime);
  }
  return mime;
}

const mediaType = asset => (asset.mime || '').split(';')[0].toLowerCase();
export function directAttachments(attachments, model, sampleId) {
  if (model.videoInput?.mode !== 'provided-images') return attachments;
  const images = attachments.filter(a=>mediaType(a)==='image/jpeg');
  if (attachments.some(a=>mediaType(a).startsWith('video/')) && !images.length)
    throw Error('题目 '+sampleId+' 含视频，缺少随工单提供的 JPEG 代理图。');
  return images;
}

// The digest identifies the same unmodified bytes used to build the outgoing image part.
export function recordProvidedImage(row,asset,bytes,sha256) {
  if (bytes[0]!==0xff || bytes[1]!==0xd8 || bytes[2]!==0xff) throw Error('代理图不是有效的 JPEG：'+asset.name);
  row.providedImageInputs.push({assetId:asset.id,name:asset.name,sha256});
}

export function requestFor({ protocol, modelId }, parts, apiKey) {
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) {
    if (protocol === 'gemini') headers['x-goog-api-key'] = apiKey;
    else if (protocol === 'anthropic') headers['x-api-key'] = apiKey;
    else headers.Authorization = 'Bearer ' + apiKey;
  }
  if (protocol === 'gemini') {
    return {
      headers,
      body: {
        contents: [
          {
            role: 'user',
            parts: parts.map((p) =>
              p.text !== undefined
                ? { text: p.text }
                : { inlineData: { mimeType: p.mime, data: p.data } },
            ),
          },
        ],
      },
    };
  }
  if (protocol === 'anthropic') {
    headers['anthropic-version'] = '2023-06-01';
    const content = parts.map((p) =>
      p.text !== undefined
        ? { type: 'text', text: p.text }
        : { type: 'image', source: { type: 'base64', media_type: p.mime, data: p.data } },
    );
    return {
      headers,
      body: { model: modelId, max_tokens: 1024, messages: [{ role: 'user', content }] },
    };
  }
  if (protocol === 'openai-responses') {
    const content = parts.map((p) =>
      p.text !== undefined
        ? { type: 'input_text', text: p.text }
        : { type: 'input_image', image_url: 'data:' + p.mime + ';base64,' + p.data },
    );
    return { headers, body: { model: modelId, store: false, input: [{ role: 'user', content }] } };
  }
  const content =
    parts.length === 1
      ? parts[0].text
      : parts.map((p) =>
          p.text !== undefined
            ? { type: 'text', text: p.text }
            : { type: 'image_url', image_url: { url: 'data:' + p.mime + ';base64,' + p.data } },
        );
  return { headers, body: { model: modelId, messages: [{ role: 'user', content }] } };
}

export function readOutput(protocol, data) {
  let output;
  if (protocol === 'gemini')
    output = data.candidates?.[0]?.content?.parts
      ?.filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('');
  else if (protocol === 'anthropic')
    output = data.content
      ?.filter((p) => p.type === 'text')
      .map((p) => p.text)
      .join('');
  else if (protocol === 'openai-responses')
    output = data.output
      ?.flatMap((p) =>
        p.type === 'message'
          ? (p.content || []).filter((c) => c.type === 'output_text').map((c) => c.text)
          : [],
      )
      .join('');
  else output = data.choices?.[0]?.message?.content;
  if (typeof output !== 'string' || !output.trim()) throw Error('模型没有返回可评分文本。');
  if (new TextEncoder().encode(output).byteLength > 512 * 1024) throw Error('模型回答超过单题记录容量。');
  const reported = protocol === 'gemini' ? data.modelVersion : data.model;
  const reportedModel = typeof reported === 'string' && reported.trim().length <= 250 ? reported.trim() : '';
  return { output, usage: data.usage ?? data.usageMetadata ?? null, ...(reportedModel ? {reportedModel} : {}) };
}

export function videoInputConfig(value) {
  if (!value || value.mode === 'direct') return {mode:'direct'};
  if (value.mode === 'provided-images') return {mode:'provided-images'};
  if (value.mode !== 'frames' || !Number.isInteger(value.count) || value.count < 1 || value.count > 16)
    throw Error('请选择直接输入，或为每段视频均匀抽取 1 至 16 张图片。');
  return {mode:'frames',count:value.count};
}

export function frameTimes(duration, count) {
  if (!Number.isFinite(duration) || duration <= 0) throw Error('无法读取视频时长。');
  return Array.from({length:count}, (_,index) => (index + 0.5) * duration / count);
}

export function videoInputVersion(model, environment) {
  if (model.videoInput?.mode==='provided-images') return model.modelId+' · 工单 JPEG 代理图 v1';
  return model.videoInput?.mode === 'frames'
    ? model.modelId + ' · 均匀抽帧 ' + model.videoInput.count + ' 张 · ' + environment + ' v1'
    : model.modelId;
}


// A recorded execution belongs to its concrete endpoint, wire protocol, input settings and harness.
// Only the digest leaves the task snapshot. Credentials are never part of an identity.
export function executionSettings(model, harness) {
  if (!['openai-chat','openai-responses','anthropic','gemini'].includes(model.protocol) ||
      !model.modelId || !model.baseUrl || !Array.isArray(model.inputs)) return null;
  try {
    const endpoint = targetUrl(model.baseUrl, model.protocol, model.modelId);
    const input = videoInputConfig(model.videoInput);
    const settings = [1, harness, model.protocol, endpoint.href, model.modelId,
      [...new Set(model.inputs)].sort(), input.mode, input.count ?? null];
    if (model.prompt) settings.push(model.prompt);
    return JSON.stringify(settings);
  } catch {
    return null;
  }
}

export function executionVersion(model, harness, fingerprint) {
  return videoInputVersion(model, harness) + ' · 配置 ' + fingerprint;
}

export async function browserExecutionVersion(model) {
  const settings = executionSettings(model, '浏览器');
  if (!settings) return null;
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(settings)));
  const fingerprint = Array.from(bytes.slice(0,16), b => b.toString(16).padStart(2,'0')).join('');
  return executionVersion(model, '浏览器', fingerprint);
}

export function recordedBrowserVersion(run) {
  if (run.source !== 'direct' || run.model.identityVersion === 1)
    return run.model.evaluationVersion || (run.source === 'direct' ? null : run.model.modelId);
  return browserExecutionVersion(run.model);
}

// Compare service identity independently from the model selected on that service.
// Gemini embeds the model name in its route, so retain the actual service prefix.
export async function controlledModelSettings(model, runner) {
  const url = targetUrl(model.baseUrl, model.protocol, model.modelId);
  if (model.protocol === 'gemini')
    url.pathname = url.pathname.replace(/\/models\/[^/]+:generateContent$/, '/models/{model}:generateContent');
  const service = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(url.href));
  return {
    runner, protocol:model.protocol, endpoint:Array.from(new Uint8Array(service),x=>x.toString(16).padStart(2,'0')).join(''),
    inputs:[...new Set(model.inputs)].sort(), model:model.modelId,
    videoInput:model.videoInput ? videoInputConfig(model.videoInput) : null,
    sampling:'使用服务端默认采样，平台未指定 seed 或温度',
  };
}
