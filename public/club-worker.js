self.addEventListener("push", (event) => {
  const data = event.data?.json() || {};
  event.waitUntil(
    self.registration.showNotification(data.title || "SaveFile", {
      body: data.body || "Your collection is ready.",
      icon:
        data.route === "#screenfile"
          ? "/screenfile-192.png"
          : "/savefile-192.png",
      tag: "savefile-club",
      data: data.route || "#dashboard",
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const route = event.notification.data;
  const url =
    self.location.origin +
    "/" +
    (/^#(blogs\/[a-f0-9-]+|updates|games|screenfile|dashboard)$/.test(route)
      ? route
      : "#dashboard");
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(async (windows) => {
        const w = windows.find((w) =>
          w.url.startsWith(self.location.origin + "/"),
        );
        if (w) {
          await w.focus();
          w.postMessage({ route: new URL(url).hash });
          return;
        }
        await self.clients.openWindow(url);
      }),
  );
});

// Only the requesting tab can supply bytes. No media, keys or tokens are cached here.
self.addEventListener("install", (e) => e.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    url.origin !== self.location.origin ||
    !/^\/room-stream\/[a-f0-9-]{36}$/.test(url.pathname)
  )
    return;
  event.respondWith(serveRoom(event, url.pathname.split("/").pop()));
});
async function serveRoom(event, token) {
  const tab = event.clientId && (await self.clients.get(event.clientId));
  const denied = () => new Response(null, { status: 403 });
  if (!tab) return denied();
  function ask(offset) {
    return new Promise((resolve, reject) => {
      const channel = new MessageChannel();
      const timer = setTimeout(() => {
        channel.port1.close();
        reject(Error());
      }, 45000);
      channel.port1.onmessage = (e) => {
        clearTimeout(timer);
        channel.port1.close();
        e.data ? resolve(e.data) : reject(Error());
      };
      tab.postMessage({ roomStream: token, offset }, [channel.port2]);
    });
  }
  const meta = await ask(-1).catch(() => null);
  if (!meta) return denied();
  const headers = new Headers({
    "Content-Type": meta.type,
    "Cache-Control": "private, no-store",
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
  });
  const range = event.request.headers.get("range");
  let pos = 0,
    end = meta.size - 1;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) return new Response(null, { status: 416 });
    pos = match[1]
      ? Number(match[1])
      : Math.max(0, meta.size - Number(match[2]));
    if (match[1] && match[2]) end = Math.min(end, Number(match[2]));
    if (pos > end)
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": "bytes */" + meta.size },
      });
    headers.set("Content-Range", "bytes " + pos + "-" + end + "/" + meta.size);
  }
  headers.set("Content-Length", String(end - pos + 1));
  const body =
    event.request.method === "HEAD"
      ? null
      : new ReadableStream({
          async pull(controller) {
            const part = new Uint8Array(await ask(pos));
            const n = Math.min(part.length, end - pos + 1);
            if (!n) throw Error();
            controller.enqueue(part.subarray(0, n));
            pos += n;
            if (pos > end) controller.close();
          },
        });
  return new Response(body, { status: range ? 206 : 200, headers });
}
