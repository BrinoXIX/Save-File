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
export async function unlockRoom(secret, envelope) {
  if (!envelope) {
    const salt = random(16),
      iv = random(12),
      raw = random(32);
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
  const data = Uint8Array.from(atob(envelope), (c) => c.charCodeAt(0));
  const raw = await crypto.subtle.decrypt(
    params(data.slice(16, 28), "key"),
    await derive(secret, data.slice(0, 16)),
    data.slice(28),
  );
  return { key: await importKey(raw), envelope };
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
  if (!types.includes(file.type) || !file.size || file.size > 48000000)
    throw Error("Unsupported file or larger than 48 MB.");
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
