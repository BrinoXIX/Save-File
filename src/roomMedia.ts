import { supabase } from "./supabase";
import { PART, unseal, pathFor, type Meta } from "./roomCrypto.mjs";
export const bucket = supabase?.storage.from("sf-private-room")!;
export type Item = { id: string; date: string; meta: Meta };
export async function thumbnail(file: Blob): Promise<string> {
  const video = file.type.startsWith("video/"),
    url = URL.createObjectURL(file);
  const el = video ? document.createElement("video") : new Image();
  let timer = 0;
  try {
    await new Promise<void>((resolve, reject) => {
      timer = window.setTimeout(() => reject(), 8000);
      el.onerror = () => reject();
      if (el instanceof HTMLVideoElement) {
        el.muted = true;
        el.playsInline = true;
        el.preload = "auto";
        el.onloadedmetadata = () => {
          if (el.duration > 0.2)
            el.currentTime = Math.min(1, el.duration * 0.15);
        };
        el.onseeked = () => resolve();
        el.onloadeddata = () => {
          if (!el.seeking) resolve();
        };
      } else el.onload = () => resolve();
      el.src = url;
    });
    const w = el instanceof HTMLVideoElement ? el.videoWidth : el.naturalWidth,
      h = el instanceof HTMLVideoElement ? el.videoHeight : el.naturalHeight;
    if (!w || !h) return "";
    const canvas = document.createElement("canvas"),
      scale = Math.min(1, 560 / Math.max(w, h));
    canvas.width = Math.max(1, w * scale);
    canvas.height = Math.max(1, h * scale);
    canvas.getContext("2d")!.drawImage(el, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.79);
  } catch {
    return "";
  } finally {
    clearTimeout(timer);
    el.removeAttribute("src");
    URL.revokeObjectURL(url);
  }
}
export async function fetchBlob(path: string) {
  const r = await bucket.download(path);
  if (r.error)
    throw Error("File unavailable. Check your connection and retry.");
  return r.data;
}
export function reader(item: Item, key: CryptoKey, active: () => boolean) {
  let cache = -1,
    pending: Promise<Blob>;
  return (i: number) => {
    if (!active()) throw Error("Locked");
    if (i !== cache) {
      cache = i;
      const path = pathFor(item.id, i);
      pending = fetchBlob(path)
        .then((data) => unseal(key, path, data))
        .then((blob) => {
          if (
            blob.size !== Math.min(PART, item.meta.size - i * PART) ||
            blob.type !== item.meta.type
          )
            throw Error("Incomplete file");
          return blob;
        })
        .catch((e) => {
          cache = -1;
          throw e;
        });
    }
    return pending;
  };
}
export async function assemble(
  item: Item,
  key: CryptoKey,
  active: () => boolean,
  progress: (n: number) => void,
) {
  if (item.meta.legacy) return unseal(key, item.id, await fetchBlob(item.id));
  const get = reader(item, key, active),
    parts: Blob[] = [];
  for (let i = 0; i < Math.ceil(item.meta.size / PART); i++) {
    parts.push(await get(i));
    progress(Math.min((i + 1) * PART, item.meta.size));
  }
  return new Blob(parts, { type: item.meta.type });
}
export async function streamVideo(
  item: Item,
  key: CryptoKey,
  active: () => boolean,
) {
  if (!navigator.serviceWorker) return;
  try {
    await navigator.serviceWorker.register("/club-worker.js");
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((r) => setTimeout(r, 500));
    if (!navigator.serviceWorker.controller || !active()) return;
    const token = crypto.randomUUID(),
      get = reader(item, key, active);
    let alive = true;
    const respond = async (e: MessageEvent) => {
      if (e.data?.roomStream !== token || !e.ports[0] || !alive || !active())
        return;
      const worker = e.source;
      if (worker !== navigator.serviceWorker.controller) return;
      const port = e.ports[0],
        offset = e.data.offset;
      try {
        if (offset === -1)
          return port.postMessage({
            type: item.meta.type,
            size: item.meta.size,
          });
        if (!Number.isInteger(offset) || offset < 0 || offset >= item.meta.size)
          throw Error();
        const part = await get(Math.floor(offset / PART));
        const bytes = await part.slice(offset % PART).arrayBuffer();
        if (alive && active()) port.postMessage(bytes, [bytes]);
        else port.postMessage(null);
      } catch {
        port.postMessage(null);
      }
    };
    navigator.serviceWorker.addEventListener("message", respond);
    return {
      src: "/room-stream/" + token,
      stop: () => {
        alive = false;
        navigator.serviceWorker.removeEventListener("message", respond);
      },
    };
  } catch {
    return;
  }
}
