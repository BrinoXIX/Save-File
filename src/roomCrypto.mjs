const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const encode = new TextEncoder();
const importKey = (raw) =>
  crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
async function derive(secret, salt) {
  const key = await crypto.subtle.importKey(
    "raw",
    encode.encode(secret),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, hash: "SHA-256", iterations: 600000 },
    key,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
function params(iv, id) {
  return {
    name: "AES-GCM",
    iv,
    additionalData: encode.encode("SaveFile-room-v1/" + id),
  };
}
async function wrapRaw(secret, raw) {
  const salt = random(16),
    iv = random(12);
  const wrapped = await crypto.subtle.encrypt(
    params(iv, "key"),
    await derive(secret, salt),
    raw,
  );
  return {
    key: await importKey(raw),
    envelope: btoa(
      String.fromCharCode(...salt, ...iv, ...new Uint8Array(wrapped)),
    ),
  };
}
async function unwrapRaw(secret, envelope) {
  const data = Uint8Array.from(atob(envelope), (c) => c.charCodeAt(0));
  const raw = await crypto.subtle.decrypt(
    params(data.slice(16, 28), "key"),
    await derive(secret, data.slice(0, 16)),
    data.slice(28),
  );
  return new Uint8Array(raw);
}
export async function unlockRoom(secret, envelope) {
  const raw = envelope ? await unwrapRaw(secret, envelope) : random(32);
  try {
    return envelope
      ? { key: await importKey(raw), envelope }
      : await wrapRaw(secret, raw);
  } finally {
    raw.fill(0);
  }
}
// Only the wrapping changes. Media, index IDs and authenticated context stay intact.
export async function linkRoom(previous, envelope, account) {
  const raw = await unwrapRaw(previous, envelope);
  try {
    return await wrapRaw(account, raw);
  } finally {
    raw.fill(0);
  }
}
export const types = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/avif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
];
export async function seal(key, id, file) {
  validateFile(file);
  if (file.size > PART + 1000)
    throw Error("Use encrypted parts for larger files.");
  const iv = random(12);
  const data = await new Blob([
    new Uint8Array([types.indexOf(file.type)]),
    file,
  ]).arrayBuffer();
  const bytes = await crypto.subtle.encrypt(params(iv, id), key, data);
  return new Blob([iv, bytes], { type: "application/octet-stream" });
}
export async function unseal(key, id, file) {
  const data = await file.arrayBuffer();
  const raw = await crypto.subtle.decrypt(
    params(new Uint8Array(data, 0, 12), id),
    key,
    new Uint8Array(data, 12),
  );
  const type = types[new Uint8Array(raw)[0]];
  if (!type) throw Error("Invalid media");
  return new Blob([new Uint8Array(raw, 1)], { type });
}

// The original UUID file is now a small authenticated index. Legacy objects
// retain their original format. Chunks are bound to their UUID and position.
export const LIMIT = 1000000000,
  PART = 5000000;
export function validateFile(file) {
  if (!types.includes(file.type) || !file.size)
    throw Error("Choose a supported image or video.");
  if (file.size > LIMIT) throw Error("Each file must be 1 GB or smaller.");
}
export const pathFor = (id, index) => "parts/" + id + "/" + index;
export async function uploadParts(
  keyForUpload,
  file,
  preview,
  write,
  cleanup,
  progress,
  reel = false,
  posterTitle,
) {
  validateFile(file);
  const id = crypto.randomUUID(),
    paths = [];
  try {
    for (let start = 0; start < file.size; start += PART) {
      const path = pathFor(id, paths.length);
      const part = file.slice(start, start + PART, file.type);
      const sealed = await seal(keyForUpload, path, part);
      paths.push(path);
      await write(path, sealed);
      progress(Math.min(file.size, start + PART));
    }
    const meta = JSON.stringify({
      type: file.type,
      size: file.size,
      preview,
      reel,
      posterTitle,
    });
    const iv = random(12);
    const ciphertext = await crypto.subtle.encrypt(
      params(iv, "index/" + id),
      keyForUpload,
      encode.encode(meta),
    );
    await write(
      id,
      new Blob(["SFV2", iv, ciphertext], { type: "application/octet-stream" }),
    );
    return id;
  } catch (error) {
    if (paths.length) await cleanup(paths).catch(() => {});
    throw error;
  }
}
export async function readIndex(key, id, blob) {
  if ((await blob.slice(0, 4).text()) !== "SFV2") {
    const file = await unseal(key, id, blob);
    return {
      type: file.type,
      size: file.size,
      legacy: true,
      preview: "",
      file,
    };
  }
  const bytes = await blob.arrayBuffer();
  const raw = await crypto.subtle.decrypt(
    params(new Uint8Array(bytes, 4, 12), "index/" + id),
    key,
    new Uint8Array(bytes, 16),
  );
  const meta = JSON.parse(new TextDecoder().decode(raw));
  validateFile(meta);
  if (
    !Number.isSafeInteger(meta.size) ||
    meta.size < 1 ||
    typeof meta.preview !== "string" ||
    (meta.preview && !meta.preview.startsWith("data:image/jpeg;base64,"))
  )
    throw Error("Invalid media index");
  return { ...meta, legacy: false };
}
