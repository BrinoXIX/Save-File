// Only the in-memory display copy changes. Keep the uploaded file intact.
export async function loopGif(file) {
  if (file.type !== "image/gif") return file;
  const b = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  if (b.length < 13 || String.fromCharCode(...b.slice(0, 3)) !== "GIF")
    return file;
  const start = 13 + (b[10] & 128 ? 3 * (2 << (b[10] & 7)) : 0);
  if (start >= b.length) return file;
  const marker = new TextEncoder().encode("NETSCAPE2.0");
  for (let i = start; i + 18 < b.length && b[i] === 33;) {
    if (
      b[i + 1] === 255 &&
      b[i + 2] === 11 &&
      marker.every((x, j) => b[i + 3 + j] === x) &&
      b[i + 14] === 3 &&
      b[i + 15] === 1
    ) {
      return new Blob(
        [file.slice(0, i + 16), new Uint8Array(2), file.slice(i + 18)],
        { type: file.type },
      );
    }
    i += 2;
    while (i < b.length && b[i]) i += b[i] + 1;
    i++;
  }
  return new Blob(
    [
      file.slice(0, start),
      new Uint8Array([33, 255, 11, ...marker, 3, 1, 0, 0, 0]),
      file.slice(start),
    ],
    { type: file.type },
  );
}
