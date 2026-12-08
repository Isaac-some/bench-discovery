import { frameTimes } from './team-model-protocols.js';

function waitFor(video, event, signal, action) {
  return new Promise((resolve, reject) => {
    const end = (failure) => {
      video.removeEventListener(event, success);
      video.removeEventListener('error', error);
      deadline.removeEventListener('abort', error);
      if (failure) reject(Error(signal.aborted ? '任务已停止。' : '浏览器无法解码该视频。'));
      else resolve();
    };
    const success = () => end(false),
      error = () => end(true);
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(30000)]);
    video.addEventListener(event, success, { once: true });
    video.addEventListener('error', error, { once: true });
    deadline.addEventListener('abort', error, { once: true });
    if (deadline.aborted) return error();
    try {
      action();
    } catch {
      error();
    }
  });
}
export async function sampleBrowserVideo(blob, count, signal) {
  const video = document.createElement('video');
  const src = URL.createObjectURL(blob);
  video.muted = true;
  video.preload = 'auto';
  try {
    await waitFor(video, 'loadeddata', signal, () => {
      video.src = src;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(video.videoWidth, 1280);
    canvas.height = Math.max(1, Math.round((canvas.width * video.videoHeight) / video.videoWidth));
    const context = canvas.getContext('2d');
    const frames = [];
    for (const time of frameTimes(video.duration, count)) {
      await waitFor(video, 'seeked', signal, () => {
        video.currentTime = time;
      });
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const image = canvas.toDataURL('image/jpeg', 0.9);
      if (!image.startsWith('data:image/jpeg;base64,')) throw Error('无法编码视频帧。');
      frames.push({ time, data: image.slice(image.indexOf(',') + 1) });
    }
    return frames;
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(src);
  }
}
