const endpoint = '/api/team/models';
const protocols = {
  'openai-chat': { name: 'OpenAI Chat Completions', url: 'https://api.openai.com/v1' },
  'openai-responses': { name: 'OpenAI Responses', url: 'https://api.openai.com/v1' },
  anthropic: { name: 'Anthropic Messages', url: 'https://api.anthropic.com/v1' },
  gemini: { name: 'Gemini GenerateContent', url: 'https://generativelanguage.googleapis.com/v1beta' },
};
const inputNames = { text: '文本', image: '图片', video: '视频' };
const checkResults = new Map();
const post = (data) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data),
});

export async function mountModels(container, { id, ui }) {
  if (!document.querySelector('link[data-model-style]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL('./team-models.css', import.meta.url).href;
    link.dataset.modelStyle = '';
    document.head.append(link);
  }
  const root = document.createElement('section');
  root.className = 'team-models';
  container.replaceChildren(root);
  const { esc } = ui;
  root.innerHTML = `<header class="page-head"><div><h1>评测模型</h1><p class="muted">${ui.publicDemo ? '本地算术基线可直接运行。也可以连接自己的文本模型服务。' : '配置执行任务的模型，检查服务连接与输入能力。'}</p></div>
    <button class="primary" data-new type="button">添加模型</button></header>
    <section class="panel" aria-label="模型列表"><div class="panel-head">
      <h2>${ui.publicDemo ? '本浏览器的执行模型' : '团队模型'} <small class="subtle" data-count></small></h2>
      <label class="search"><span class="sr">搜索模型</span><input type="search" placeholder="搜索名称、模型 ID 或协议"></label></div>
      <div data-list><p class="empty" role="status">正在读取模型…</p></div></section><p class="error" role="alert" data-error></p>`;
  const list = root.querySelector('[data-list]'),
    count = root.querySelector('[data-count]');
  const search = root.querySelector('input[type=search]'),
    error = root.querySelector('[data-error]');
  let models = [],
    pending = false;
  const checking = new Set();
  const key = (model) => JSON.stringify([model.id, model.updatedAt]);
  function draw() {
    const q = search.value.trim().toLowerCase();
    const visible = models.filter((m) =>
      [m.name, m.modelId, protocols[m.protocol]?.name, m.protocol].some((v) =>
        String(v || '')
          .toLowerCase()
          .includes(q),
      ),
    );
    count.textContent = String(models.length);
    if (!visible.length) {
      list.innerHTML = models.length
        ? '<div class="empty"><h3>未找到匹配的模型</h3><p>可以按显示名称或模型 ID 搜索。</p></div>'
        : '<div class="empty"><h3>还没有评测模型</h3><p>添加模型服务后，即可在新建评测任务时选择它。</p></div>';
      return;
    }
    list.innerHTML = `<div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">模型</th><th scope="col">连接协议</th>
      <th scope="col">输入能力</th><th scope="col">使用状态</th><th scope="col">操作</th></tr></thead><tbody>${visible
        .map((m) => {
          const check = checkResults.get(key(m)),
            loading = checking.has(m.id);
          const state = check
            ? `<small class="${check.ok ? 'subtle' : 'error'}" role="status">${esc(check.message)}</small>`
            : '';
          return `<tr data-model="${esc(m.id)}"><td><strong>${esc(m.name)}</strong><small class="mono">${esc(m.modelId)}</small></td>
          <td data-label="连接协议">${esc(m.builtin ? '离线规则计算' : protocols[m.protocol]?.name || m.protocol)}<small>${m.builtin ? '算式、数量与折扣 · 免费' : m.keyConfigured ? '已配置密钥' : '未填写密钥'}</small>${state}</td>
          <td data-label="输入能力">${esc((m.inputs || ['text']).map((x) => inputNames[x] || x).join('、'))}</td>
          <td><span class="pill ${m.enabled ? 'ok' : ''}">${m.enabled ? '已启用' : '已停用'}</span></td>
          <td><div class="actions"><button class="secondary" data-edit type="button" ${m.builtin ? 'hidden' : ''} ${pending ? 'disabled' : ''}>编辑</button>
          <button class="plain" data-check type="button" ${!m.enabled || loading || pending ? 'disabled' : ''}
            title="${m.builtin ? '在本机执行一道算术题' : m.enabled ? '发送一条简短的文字请求' : '启用模型后可检查连接'}">${loading ? '检查中…' : m.builtin ? '检测执行器' : '检查连接'}</button>
          <button class="plain" data-toggle type="button" ${m.builtin ? 'hidden' : ''} ${loading || pending ? 'disabled' : ''}>${m.enabled ? '停用' : '启用'}</button></div></td></tr>`;
        })
        .join('')}</tbody></table></div>`;
  }
  async function load() {
    error.textContent = '';
    try {
      models = await ui.api(endpoint);
      draw();
      return true;
    } catch (e) {
      list.innerHTML =
        '<div class="empty"><h3>无法读取模型配置</h3><button class="secondary" type="button" data-retry>重试</button></div>';
      error.textContent = e.message;
      return false;
    }
  }
  function editor(m) {
    const initial = m?.protocol || 'openai-chat';
    const modal = ui.modal(
      m ? '编辑评测模型' : '添加评测模型',
      `<form data-model-form autocomplete="off">${ui.publicDemo ? '<p class="subtle">凭据仅保存在当前标签页的内存中。使用自己的服务时，浏览器会直接请求该地址，需要服务允许跨域访问。</p>' : ''}<div class="form-grid">
      <label class="field">显示名称<input name="name" required maxlength="160" placeholder="任务中使用的名称" value="${esc(m?.name || '')}"></label>
      <label class="field">连接协议<select name="protocol">${Object.entries(protocols).filter(([id]) => !ui.publicDemo || id === 'openai-chat')
        .map(([id, p]) => `<option value="${id}" ${id === initial ? 'selected' : ''}>${p.name}</option>`)
        .join('')}</select></label>
      <label class="field full">模型 ID<input name="modelId" class="mono" required maxlength="250" spellcheck="false" placeholder="填写供应商提供的模型标识" value="${esc(m?.modelId || '')}"></label>
      <label class="field full">接口地址<input type="url" name="baseUrl" required maxlength="2048" class="mono" spellcheck="false" value="${esc(m?.baseUrl || protocols[initial].url)}"></label>
      <label class="field full">API 密钥<input type="password" name="apiKey" maxlength="4096" autocomplete="new-password" placeholder="${m?.keyConfigured ? '已配置 · 留空保留原密钥' : '服务需要鉴权时填写'}"><small class="subtle" data-key-note></small></label>
      <div class="field full" role="group" aria-label="支持的输入类型"><span>输入能力</span><div class="model-input-options">
        <label><input type="checkbox" checked disabled> 文本</label><label ${ui.publicDemo ? 'hidden' : ''}><input type="checkbox" name="image" ${m?.inputs?.includes('image') ? 'checked' : ''}> 图片</label>
        <label data-video><input type="checkbox" name="video" ${m?.inputs?.includes('video') ? 'checked' : ''}> 视频</label></div></div>
      <label class="check-row full"><input type="checkbox" name="enabled" ${m?.enabled === false ? '' : 'checked'}> 启用此模型，可用于新评测任务</label></div>
      <p class="error" role="alert" data-form-error></p><div class="actions"><button class="secondary" data-cancel type="button">取消</button>
      <button class="primary" type="submit">保存模型</button></div></form>`,
    );
    const dialog = modal || document.querySelector('#overlay'),
      form = dialog.querySelector('[data-model-form]');
    if (location.hash.split('?')[0] === '#/models/new') {
      dialog.addEventListener(
        'close',
        () => {
          if (location.hash.split('?')[0] === '#/models/new')
            history.replaceState(history.state, '', '#/models');
        },
        { once: true },
      );
    }
    const f = form.elements,
      submit = form.querySelector('[type=submit]'),
      fail = form.querySelector('[data-form-error]');
    let previousProtocol = initial;
    const sync = () => {
      form.querySelector('[data-video]').hidden = f.protocol.value !== 'gemini';
      if (f.protocol.value !== 'gemini') f.video.checked = false;
      const addressChanged =
        m &&
        (f.baseUrl.value.trim().replace(/\/+$/, '') !== m.baseUrl || f.protocol.value !== m.protocol);
      form.querySelector('[data-key-note]').textContent =
        m?.keyConfigured && addressChanged ? '已更换服务或协议。新服务需要鉴权时，请重新填写密钥。' : '';
      f.apiKey.placeholder =
        m?.keyConfigured && !addressChanged ? '已配置 · 留空保留原密钥' : '服务需要鉴权时填写';
    };
    f.protocol.addEventListener('change', () => {
      if (f.baseUrl.value === protocols[previousProtocol].url)
        f.baseUrl.value = protocols[f.protocol.value].url;
      previousProtocol = f.protocol.value;
      sync();
    });
    f.baseUrl.addEventListener('input', sync);
    sync();
    form.querySelector('[data-cancel]').onclick = () => ui.closeModal();
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (submit.disabled) return;
      const payload = {
        name: f.name.value.trim(),
        modelId: f.modelId.value.trim(),
        protocol: f.protocol.value,
        baseUrl: f.baseUrl.value.trim(),
        apiKey: f.apiKey.value.trim(),
        inputs: [
          'text',
          ...(f.image.checked ? ['image'] : []),
          ...(f.protocol.value === 'gemini' && f.video.checked ? ['video'] : []),
        ],
        enabled: f.enabled.checked,
      };
      fail.textContent = '';
      submit.disabled = true;
      submit.textContent = '保存中…';
      try {
        await ui.api(m ? endpoint + '/' + encodeURIComponent(m.id) : endpoint, post(payload));
        f.apiKey.value = '';
        if (dialog.contains(form)) {
          ui.closeModal();
          ui.notify('模型配置已保存');
        }
        if (root.isConnected) await load();
      } catch (e) {
        fail.textContent = e.message;
      } finally {
        submit.disabled = false;
        submit.textContent = '保存模型';
      }
    };
    f.name.focus();
  }
  search.oninput = draw;
  root.querySelector('[data-new]').onclick = () => editor(null);
  list.addEventListener('click', async (event) => {
    if (event.target.closest('[data-retry]')) {
      await load();
      return;
    }
    const button = event.target.closest('button'),
      row = button?.closest('[data-model]');
    if (!row) return;
    const model = models.find((m) => m.id === row.dataset.model);
    if (!model) return;
    if (button.hasAttribute('data-edit')) {
      editor(model);
      return;
    }
    if (button.hasAttribute('data-check')) {
      if (ui.publicDemo && !model.builtin &&
        !window.confirm('向 ' + model.baseUrl + ' 发送 1 条连接测试请求？费用按你的服务账户计收。')) return;
      checking.add(model.id);
      error.textContent = '';
      draw();
      try {
        const r = await ui.api(endpoint + '/' + encodeURIComponent(model.id) + '/check', post(ui.publicDemo ? {destination:model.baseUrl} : {}));
        checkResults.set(key(model), { ok: true, message: (model.builtin ? '执行成功 · ' : '连接成功 · ') + r.latencyMs + ' ms' });
      } catch (e) {
        checkResults.set(key(model), { ok: false, message: '连接失败 · ' + e.message });
      } finally {
        checking.delete(model.id);
        draw();
      }
    }
    if (button.hasAttribute('data-toggle') && !pending) {
      pending = true;
      error.textContent = '';
      draw();
      try {
        const latest = (await ui.api(endpoint)).find((m) => m.id === model.id);
        if (!latest) throw Error('找不到这项模型配置，请刷新页面。');
        const { id, name, modelId, protocol, baseUrl, inputs } = latest;
        await ui.api(
          endpoint + '/' + encodeURIComponent(id),
          post({ name, modelId, protocol, baseUrl, inputs, enabled: !model.enabled }),
        );
        ui.notify(model.enabled ? '模型已停用' : '模型已启用');
        await load();
      } catch (e) {
        error.textContent = e.message;
      } finally {
        pending = false;
        draw();
      }
    }
  });
  const loaded = await load();
  if (loaded && id === 'new' && root.isConnected) editor(null);
}
