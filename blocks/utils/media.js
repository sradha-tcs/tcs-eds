// eslint-disable-next-line import/prefer-default-export
export function pauseMedia(element) {
  const videos = element.querySelectorAll('video');
  const audios = element.querySelectorAll('audio');
  const iframes = element.querySelectorAll('iframe');

  videos.forEach((video) => {
    if (video.pause) video.pause();
  });

  audios.forEach((audio) => {
    if (audio.pause) audio.pause();
  });

  iframes.forEach((iframe) => {
    iframe.style.pointerEvents = 'none';
  });
}
