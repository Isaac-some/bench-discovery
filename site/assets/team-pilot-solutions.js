// Descriptions of the four executed configurations from camera-motion-pilot/run.py (solve).
export const pilotMethods = {
  'A-static': '固定机位假设与模板匹配',
  'B-phase': '全画面运动补偿与模板匹配',
  'C-background': '框外背景跟踪与主体模板',
  'D-flow': '框内外分别跟踪角点',
};
const vision = {
  'A-static': '假设机位固定，使用归一化模板匹配定位末帧主体。',
  'B-phase': '首末帧全画面相位相关估计背景位移，用模板定位主体并扣除背景移动。',
  'C-background': '首帧框外选角点，逐帧 Lucas–Kanade 光流取中位背景位移；模板匹配主体，扣除背景移动。',
  'D-flow': '框内外分别选角点，以逐帧 Lucas–Kanade 光流估计主体和背景位移，再作差。',
};
export function pilotComposition(name, version) {
  if (version !== '1.0' || !Object.hasOwn(vision, name)) return '';
  return '执行框架：Python 试点脚本 run.py。模型：无。视觉工具：OpenCV 5.1.0。' +
    vision[name] + ' 输入：连续视频帧和首帧目标框。输出：相机与主体相对背景的水平移动方向。';
}

// The frozen local reports link to these exact tasks in team-evidence.json.
// A new, unrelated submission with the same display name has no such attribution.
const archivedTasks = {
  "ac78ff3c-d86c-4e43-b454-a705772662af": "A-static",
  "569c6506-41cf-4559-8992-2387563e1715": "B-phase",
  "6e00aa96-a33c-4fa8-ae09-5e09eecefcb2": "C-background",
  "22f32aba-a9eb-4aa3-adf1-682ff5c1dba3": "D-flow",
  "2d30e63b-e4ab-4461-bbf7-9ac102a5918d": "A-static",
  "26ca1b3a-f77c-4030-944f-0479a80ed3f5": "B-phase",
  "1bd64c25-e66b-488d-b398-0b6a7f37e68b": "C-background",
  "d3b5bfb6-cd91-4bcd-8a4a-549a34f43881": "D-flow",
  "4c4e0f88-f566-47aa-b435-307d38031df9": "A-static",
  "82f5da13-1778-4f56-88d1-82b0d8faea83": "B-phase",
  "70a3b98d-de54-4eb8-ace5-1d9617251d07": "C-background",
  "cf494a59-b7bd-451f-9c6f-4ce8907b6648": "D-flow"
};
export function archivedPilotComposition(name, version, taskId) {
  return archivedTasks[taskId] === name ? pilotComposition(name, version) : '';
}
