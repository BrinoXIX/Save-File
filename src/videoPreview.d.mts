export function observePreview(
  video: HTMLVideoElement,
  open: (
    active: () => boolean,
  ) => Promise<{ src: string; stop: () => void } | undefined>,
  onPlaying: (playing: boolean) => void,
): () => void;
