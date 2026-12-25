// The source belongs to one visible session. A late response cannot reopen it.
export function observePreview(video, open, onPlaying) {
  let generation = 0,
    release,
    disposed = false;
  function stop() {
    generation++;
    video.pause();
    video.removeAttribute("src");
    video.load();
    release?.();
    release = undefined;
    if (!disposed) onPlaying(false);
  }
  async function start() {
    const ticket = ++generation;
    const active = () => ticket === generation && !disposed && !document.hidden;
    try {
      const source = await open(active);
      if (!source) return;
      if (!active()) {
        source.stop();
        return;
      }
      release = source.stop;
      video.muted = true;
      video.src = source.src;
      await video.play();
      if (active()) onPlaying(true);
    } catch {
      if (ticket === generation) stop();
    }
  }
  const observer = new IntersectionObserver((entries) => {
    if (disposed) return;
    if (entries.at(-1)?.isIntersecting && !document.hidden) void start();
    else stop();
  });
  observer.observe(video);
  video.addEventListener("error", stop);
  document.addEventListener("visibilitychange", stop);
  return () => {
    disposed = true;
    observer.disconnect();
    video.removeEventListener("error", stop);
    document.removeEventListener("visibilitychange", stop);
    stop();
  };
}
