import { requirementComposer, axisFields, candidateChoice, updateSelectedCounts } from './team-project-input.js';
import { pilotComposition, pilotMethods } from './team-pilot-solutions.js';
// Public pilot measurements and visitor runs retain their own dataset and version boundaries.
import { capabilityById, capabilityDictionary, categoryCapabilities } from './capability-dictionary.mjs';
import { projectProfile, matchProjectObservations } from './project-match.mjs';
import { recordedBrowserVersion } from './team-model-protocols.js';
import { extractProjectDraft } from './team-profile-draft.js';
import { readRequirementDocument } from './requirement-document.js';
import { esc } from './team-report-reader.js';

const pilotNames = {
  holdout: '办公室人脸 · OTB FaceOcc2',
  holdout2: '商场行人 · CAVIAR',
  calibration: '受控双层平移 · 合成校准',
};
const axisNames = { camera: '视窗相对背景的水平移动', subject: '主体相对背景的水平移动' };
const capabilityIds = { camera: 'camera-motion-recognition', subject: 'action-recognition' };
const axisKey = (a) =>
  JSON.stringify([a.capabilityId, a.datasetId, a.datasetVersion, a.scene, a.ruleId, a.ruleVersion]);

async function pilot(split) {
  if (!Object.hasOwn(pilotNames, split)) throw Error('找不到该次试验。');
  const response = await fetch(new URL('motion-' + split + '.json', import.meta.url));
  if (!response.ok) throw Error('未能读取公开试点原答。');
  return response.json();
}

async function pilotRows(split) {
  const data = await pilot(split);
  return Object.keys(data.rows[0].outputs).flatMap((name) =>
    Object.entries(axisNames).map(([axis, label]) => ({
      capabilityId: capabilityIds[axis],
      label,
      scene: '首帧框·水平位移',
      ruleId: 'exact',
      ruleVersion: '1',
      datasetId: 'pilot-' + split,
      datasetVersion: data.packSha256,
      datasetName: pilotNames[split],
      modelName: name,
      modelVersion: '1.0',
      composition: pilotComposition(name, '1.0'),
      uri: 'pilot-solution:' + name,
      taskId: 'pilot:' + split + ':' + name,
      sampleIds: data.rows.map((q) => q.id),
      total: data.rows.length,
      evaluated: data.rows.length,
      passed: data.rows.filter((q) => q.outputs[name][axis] === q.expected[axis]).length,
    })),
  );
}

async function runRows(task, datasets) {
  if (!['completed', 'partial', 'failed', 'cancelled'].includes(task.status) || !task.model) return [];
  const version = await recordedBrowserVersion(task);
  if (!version) return [];
  const uri = task.source === 'external' && task.model.externalSetup
    ? 'external-setup:' + JSON.stringify([task.model.name, task.model.externalSetup])
    : task.source === 'external'
      ? (task.model.composition ? 'external-config:' + JSON.stringify([task.model.name, task.model.composition.normalize('NFKC')]) : 'external:' + task.model.name)
      : 'model:' + (task.model.id || task.model.name);
  const groups = new Map();
  for (const set of task.datasets || []) {
    const current = datasets.get(set.id);
    const sampleMap =
      current && String(set.version) === String(current.version)
        ? new Map(current.samples.map((q) => [q.id, q]))
        : new Map();
    for (const item of task.items.filter((q) => q.datasetId === set.id)) {
      const sample = sampleMap.get(item.sampleId);
      const capabilityId =
        item.capabilityId ||
        sample?.capabilityId ||
        (item.category !== '运镜测试' ? categoryCapabilities.get(item.category) : null);
      if (!capabilityById.has(capabilityId) || !item.rule) continue;
      const axis = {
        capabilityId,
        scene: item.category || '未分类',
        ruleId: item.rule,
        ruleVersion: '1',
        datasetId: set.id,
        datasetName: set.name,
        datasetVersion: String(set.version),
      };
      const key = axisKey(axis);
      if (!groups.has(key))
        groups.set(key, {
          ...axis,
          uri,
          modelName: task.model.name,
          composition: task.model.composition,
          modelVersion: version,
          taskId: task.id,
          passed: 0,
          evaluated: 0,
          total: 0,
          sampleIds: [],
        });
      const group = groups.get(key);
      group.total++;
      group.sampleIds.push(item.sampleId);
      if (item.status === 'passed') group.passed++;
      if (['passed', 'failed'].includes(item.status)) group.evaluated++;
    }
  }
  return [...groups.values()];
}

async function observations(store) {
  const [pilots, runs, datasets] = await Promise.all([
    Promise.all(Object.keys(pilotNames).map(pilotRows)),
    store.list('runs'),
    store.list('datasets'),
  ]);
  const sets = new Map(datasets.map((d) => [d.id, d]));
  const local = await Promise.all(runs.map(r=>runRows(r, sets)));
  return [...pilots.flat(), ...local.flat()];
}

export async function projectChoices(store) {
  const rows = await observations(store);
  const choices = new Map();
  for (const r of rows) {
    const key = JSON.stringify([r.datasetId, r.datasetVersion]);
    if (!choices.has(key))
      choices.set(key, {
        name: r.datasetName,
        version: r.datasetVersion,
        axes: new Map(),
        candidates: new Map(),
      });
    const group = choices.get(key);
    group.axes.set(axisKey(r), {
      capabilityId: r.capabilityId,
      label: r.label || capabilityById.get(r.capabilityId).name,
      scene: r.scene,
      ruleId: r.ruleId,
      ruleVersion: r.ruleVersion,
      datasetId: r.datasetId,
      datasetVersion: r.datasetVersion,
    });
    group.candidates.set(JSON.stringify([r.uri, r.modelName, r.modelVersion]), {
      name: r.modelName,
      version: r.modelVersion,
      uri: r.uri,
    });
  }
  return {
    datasets: [...choices.values()].map((g) => ({
      ...g,
      axes: [...g.axes.values()],
      candidates: [...g.candidates.values()],
    })),
    capabilities: capabilityDictionary.map(({ id, name, aliases }) => ({ id, name, aliases })),
  };
}

export async function createProject(body, store) {
  if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200)
    throw Error('请输入 1 至 200 字的项目名称。');
  const materials = body.materials || [];
  if (
    !Array.isArray(materials) ||
    materials.some((m) => typeof m?.text !== 'string' || typeof m.fileName !== 'string') ||
    materials.reduce((n, m) => n + m.text.length, 0) > 48000
  )
    throw Error('需求材料合计最多 48,000 字符。');
  const draft = extractProjectDraft(materials, capabilityDictionary);
  const profile = projectProfile(body.projectProfile);
  const rows = await observations(store);
  const groups = profile.axes.map((a) => rows.filter((r) => axisKey(r) === axisKey(a)));
  const projectMatch = await matchProjectObservations(profile, groups, (id) => store.get('datasets', id));
  const report = {
    id: 'project-' + crypto.randomUUID(),
    title: body.title.trim(),
    createdAt: new Date().toISOString(),
    mode: '浏览器本地 · 项目选型',
    projectProfile: profile,
    projectMatch,
    candidateCount: profile.candidates.length,
    materials,
    projectDraft: draft,
    gaps: projectMatch.candidates.flatMap((c) => (c.nextTest ? [c.name + ' · ' + c.nextTest] : [])),
  };
  await store.put('reports', report);
  return report;
}

export async function mountPilotAnswers(root, id) {
  const [, split, name] = id.split(':');
  const data = await pilot(split);
  if (!Object.hasOwn(data.rows[0].outputs, name)) throw Error('该试点没有这个方案。');
  const table = data.rows
    .map((r) => {
      const actual = r.outputs[name];
      return (
        '<tr><td>' +
        esc(r.id) +
        '</td>' +
        ['camera', 'subject']
          .map(
            (a) =>
              '<td>' +
              esc(r.expected[a]) +
              ' / ' +
              esc(actual[a]) +
              (actual[a] === r.expected[a] ? ' ✓' : ' ×') +
              '</td>',
          )
          .join('') +
        '</tr>'
      );
    })
    .join('');
  root.innerHTML =
    '<section class="panel pad stack"><header><a href="#/inquiry">← 问询台</a><h1>' +
    esc(name) +
    ' · ' +
    esc(pilotNames[split]) +
    '</h1><p>同一片段分别核对视窗移动和主体移动。每格依次为参考答案与该方案原答。</p></header><table><thead><tr><th>题号</th><th>视窗移动</th><th>主体移动</th></tr></thead><tbody>' +
    table +
    '</tbody></table><a href="' +
    esc(new URL('motion-' + split + '.json', import.meta.url).href) +
    '">完整逐题记录和帧哈希</a>' +
    (split === 'holdout2'
      ? '<p>片源与标注来自 EC Funded CAVIAR project / IST 2001 37540。<a href="https://homepages.inf.ed.ac.uk/rbf/CAVIARDATA1/">CAVIAR 原始资料</a></p>'
      : split === 'holdout'
        ? '<p><a href="https://github.com/opencv/opencv_extra/tree/0727b96905fadb9a4dc586d0b31124738c0956fa/testdata/cv/tracking/faceocc2">OTB FaceOcc2 原始资料</a></p>'
        : '') +
    '</section>';
}

export async function mountProjectForm(container, ui) {
  const config = await ui.api('/api/team/inquiries/config');
  const { datasets: choices, capabilities } = config.projectOptions;
  const composer = requirementComposer({
    name: 'needs', label: '任务和验收条件', action: '从需求提取条件',
    placeholder: '描述要交付的结果，以及你会怎样验收。例如：识别视频中的镜头和主体运动，分别计算正确率。',
  });
  const sourceOptions = choices.map((group, index) => {
    const sameName = choices.some((other, i) => index !== i && other.name === group.name);
    const label = sameName ? group.name + ' · ' + group.version.slice(0, 12) : group.name;
    return '<option value="' + index + '">' + esc(label) + '</option>';
  }).join('');
  container.innerHTML = `<form class="panel pi-form">
    <header class="pi-heading"><h2>按项目比较方案</h2></header>
    <div class="pi-layout"><div class="pi-writing">
      <label class="field pi-title">项目名称<input name="title" value="视频运动方向标注" maxlength="200" required></label>
      ${composer}<p class="pi-status" aria-live="polite" data-draft-status></p>
    </div><aside class="pi-evidence"><h3>比较依据</h3>
      <label class="field">复用哪组实测<select name="source">${sourceOptions}</select></label>
      <small data-version></small>
      <label class="pi-preset"><input type="checkbox" name="preset" checked> 采用水平运动试点的门槛与权重</label>
    </aside></div>
    <details class="pi-review"><summary><strong>核对评分条件</strong><span data-counts></span></summary>
      <fieldset><legend>能力要求</legend><div data-axes></div></fieldset>
      <div data-hard></div>
      <fieldset><legend>参与比较的方案</legend><div class="pi-pool" data-candidates></div></fieldset>
    </details>
    <footer class="pi-footer"><span role="status" aria-live="polite"></span><button type="submit" class="primary">生成项目推荐 <span aria-hidden="true">→</span></button></footer></form>`;
  const form = container.querySelector('form');
  const source = () => choices[Number(form.elements.source.value)];
  let materialFile,
    loadedFile,
    draft = null,
    axes = [],
    hasChanges = false;
  async function materials() {
    const notes = form.elements.needs.value.trim(),
      file = form.elements.document.files[0];
    if (file && file !== loadedFile) {
      if (file.size > 5 * 1024 * 1024) throw Error('需求文档最多 5 MB。');
      materialFile = { fileName: file.name, text: await readRequirementDocument(file) };
      loadedFile = file;
    }
    const inputs = [
      ...(notes ? [{ fileName: '需求说明', text: notes }] : []),
      ...(file ? [materialFile] : []),
    ];
    if (inputs.reduce((n, m) => n + m.text.length, 0) > 48000) throw Error('需求材料合计最多 48,000 字符。');
    return inputs;
  }
  // Save overrides against the evidence and proposed value they were edited against.
  // Re-reading the same brief keeps edits. A new explicit value in the brief takes precedence.
  const overrides = new Map();
  function controlState(control) {
    if (control.type === 'checkbox') return [control.defaultChecked, control.checked];
    if (control.tagName === 'SELECT') return [control.options[0].value, control.value];
    return [control.defaultValue, control.value];
  }
  let displayedSource;
  function change() {
    const controls = () => form.querySelectorAll('.pi-review input, .pi-review select');
    const controlKey = (el) => {
      const axis = el.closest('[data-axis-key]');
      if (axis) return JSON.stringify([axis.dataset.axisKey, el.name.replace(/\d+$/, '')]);
      return el.name + ':' + el.value;
    };
    if (displayedSource !== undefined) {
      const edits = new Map();
      for (const control of controls()) {
        const [basis, value] = controlState(control);
        if (basis !== value) edits.set(controlKey(control), {basis, value});
      }
      overrides.set(displayedSource, edits);
    }
    displayedSource = form.elements.source.value;
    const g = source();
    const isPilot = g.axes[0].datasetId.startsWith('pilot-');
    form.elements.preset.disabled = !isPilot;
    const preset = form.elements.preset.checked && isPilot && !draft;
    const unmeasured = (draft?.axes || []).filter(
      (a) => !g.axes.some((x) => x.capabilityId === a.capabilityId),
    );
    axes = [
      ...g.axes,
      ...unmeasured.map((a) => ({
        ...g.axes[0],
        capabilityId: a.capabilityId,
        label: a.label,
        scene: '待补测',
        ruleId: '待确认',
      })),
    ];
    form.querySelector('[data-axes]').innerHTML = axes
      .map((a, i) => {
        const proposed = draft?.axes.find((x) => x.capabilityId === a.capabilityId);
        const motion = preset && a.scene !== '待补测';
        return axisFields({index: i, key: axisKey(a), name: a.label, context: [a.scene, a.ruleId].join(' · '),
          checked: !draft?.axes.length || Boolean(proposed),
          weight: proposed?.weight ?? (motion ? (i === 0 ? 60 : 40) : ''),
          gate: proposed?.minPercent ?? (motion ? (i === 0 ? 75 : 65) : ''),
          target: proposed?.targetPercent});
      })
      .join('');
    form.querySelector('[data-hard]').innerHTML = (draft?.hardConditions || [])
      .map(
        (h) =>
          '<label><input type="checkbox" name="condition" checked value="' +
          esc(h.condition) +
          '"> ' +
          esc(h.condition) +
          '（须另核实）</label>',
      )
      .join('');
    form.querySelector('[data-candidates]').innerHTML = g.candidates.map((c, i) =>
      candidateChoice(c, i, true, c.uri.startsWith('pilot-solution:') ? pilotMethods[c.name] : '')
    ).join('');
    form.querySelector('[data-version]').textContent = '实测版本 ' + g.version.slice(0, 12);
    for (const control of controls()) {
      const edit = overrides.get(displayedSource)?.get(controlKey(control));
      if (edit && edit.basis === controlState(control)[0]) {
        if (control.type === 'checkbox') control.checked = edit.value;
        else control.value = edit.value;
      }
    }
    updateSelectedCounts(form);
  }
  const draftStatus = form.querySelector('[data-draft-status]');
  const extract = form.querySelector('[data-extract]');
  extract.disabled = true;
  const dirty = () => {
    extract.disabled = !form.elements.needs.value.trim() && !form.elements.document.files.length;
    hasChanges = true;
    if (form.elements.preset.checked) { form.elements.preset.checked=false; draft=null; change(); }
    draftStatus.textContent = '需求已更新，提取条件后可逐项核对。';
  };
  form.elements.needs.oninput = dirty;
  const fileList = form.querySelector('[data-files]');
  function showFile() {
    const file = form.elements.document.files[0];
    fileList.hidden = !file;
    fileList.innerHTML = file ? '<li>' + esc(file.name) + ' <button type="button" data-remove>移除</button></li>' : '';
    dirty();
  }
  form.elements.document.onchange = showFile;
  fileList.onclick = (event) => {
    if (!event.target.closest('[data-remove]')) return;
    form.elements.document.value = '';
    showFile();
    form.elements.document.focus();
  };
  form.addEventListener('change', () => updateSelectedCounts(form));
  form.addEventListener('invalid', (event) => {
    if (event.target.closest('.pi-review')) form.querySelector('.pi-review').open = true;
  }, true);
  async function applyDraft() {
    const originalText = form.elements.needs.value;
    const originalFile = form.elements.document.files[0];
    const inputs = await materials();
    if (form.elements.needs.value !== originalText || form.elements.document.files[0] !== originalFile)
      throw Error('需求在读取期间发生变化，请重新提取条件。');
    draft = extractProjectDraft(inputs, capabilities);
    change();
    hasChanges = false;
    form.querySelector('.pi-review').open = true;
    draftStatus.textContent =
      draft.axes.length || draft.hardConditions.length
        ? '已提取 ' +
          draft.axes.length +
          ' 个维度和 ' +
          draft.hardConditions.length +
          ' 项硬条件，请核对以下取舍。'
        : '材料中未识别到明确的能力条件，可在下方手动选择。';
  }
  extract.onclick = () =>
    applyDraft().catch((error) => {
      draftStatus.textContent = error.message;
    });
  form.elements.preset.onchange=()=>{
    if (form.elements.preset.checked) {
      // An explicit template selection can fill blanks; extracted source conflicts stay unknown.
      if (form.elements.needs.value.trim() || form.elements.document.files.length) {
        form.elements.preset.checked=false;
        draftStatus.textContent='当前是自定义需求，请在下方确认各项权重与门槛。';
      } else draft=null;
    }
    change();
  };
  form.elements.source.onchange = () => { change(); form.querySelector('.pi-review').open = true; };
  change();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const submit = form.querySelector('button[type=submit]'),
      status = form.querySelector('[role=status]');
    submit.disabled = true;
    status.textContent = '';
    try {
      if (hasChanges) await applyDraft();
      const g = source();
      const selectedAxes = [...form.querySelectorAll('[name=axis]:checked')].map((el) => {
        const i = el.value,
          gate = form.elements['gate' + i].value;
        if (!form.elements['weight' + i].value.trim()) {
          form.querySelector('.pi-review').open = true;
          form.elements['weight' + i].focus();
          throw Error('请填写「' + axes[i].label + '」的项目权重，或取消该维度。');
        }
        return {
          ...axes[i],
          priority: form.elements['priority' + i].value,
          targetPercent: form.elements['target' + i].value ? Number(form.elements['target' + i].value) : null,
          weight: Number(form.elements['weight' + i].value),
          minPercent: gate ? Number(gate) : null,
        };
      });
      const candidates = [...form.querySelectorAll('[name=candidate]:checked')].map(
        (el) => g.candidates[el.value],
      );
      const result = await ui.api('/api/team/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          title: form.elements.title.value,
          materials: await materials(),
          projectProfile: {
            axes: selectedAxes,
            candidates,
            hardConditions: [...form.querySelectorAll('[name=condition]:checked')].map((el) => el.value),
          },
        }),
      });
      ui.go('inquiry/' + result.id);
    } catch (error) {
      status.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  };
}
