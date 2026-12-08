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
    if (model.protocol !== 'gemini' || !model.inputs.includes('video'))
      throw Error('视频题需要已启用视频输入的 Gemini 接口。');
  } else if (mime.startsWith('image/')) {
    if (!model.inputs.includes('image')) throw Error('模型未开启图片输入。');
  } else if (!mime.startsWith('text/') && mime !== 'application/json') {
    throw Error('当前执行器不支持此附件类型：' + mime);
  }
  return mime;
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
  return { output, usage: data.usage ?? data.usageMetadata ?? null };
}
