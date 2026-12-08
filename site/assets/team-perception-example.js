// Publisher video_5945, multiple-choice question 0. The original bytes and question are unchanged.
export const perceptionVideo = {
  filename: 'video_5945.mp4',
  size: 13081824,
  sha256: '54471f0e7700243301eff93d80aa2434b15ca02c66cece0fa1dcfc47ddba4252',
  mediaUrl: 'https://storage.googleapis.com/dm-perception-test/visualisation_videos/video_5945.mp4',
  browserUrl: 'https://storage.googleapis.com/download/storage/v1/b/dm-perception-test/o/visualisation_videos%2Fvideo_5945.mp4?alt=media&generation=1697045408132031',
};

export const perceptionQuestion = {
  id: 'video_5945-q0',
  category: '物理状态识别',
  capabilityId: 'state-recognition',
  rule: 'choice',
  input: 'The person interacts with an electric device among other objects. Is the electric device on at any point?',
  options: ["I don't know", 'yes', 'no'],
  answerFormat: 'Respond with the letter of the selected option.',
  expected: 'B',
};

export const perceptionSource = {
  title: 'DeepMind Technologies Limited · Perception Test (2023), video_5945 / Q0',
  url: 'https://github.com/google-deepmind/perception_test',
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  mediaUrl: perceptionVideo.mediaUrl,
  annotationUrl: 'https://ptchallenge-workshop.github.io/data.json',
};
