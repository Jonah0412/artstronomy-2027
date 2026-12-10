// Fetches and decodes film frames off the main thread. Compressed blobs are kept here for the whole
// visit; decoded bitmaps are transferred to the page, which decides how long to keep them.
const blobs = new Map();
const inflight = new Map();

function getBlob(url) {
  if (blobs.has(url)) return Promise.resolve(blobs.get(url));
  if (!inflight.has(url)) {
    inflight.set(url, fetch(url)
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.blob(); })
      .then((b) => { blobs.set(url, b); return b; })
      .finally(() => inflight.delete(url)));
  }
  return inflight.get(url);
}

self.onmessage = async ({ data: { id, op, url, w, h } }) => {
  try {
    const blob = await getBlob(url);
    if (op === 'fetch') { self.postMessage({ id, ok: true }); return; }
    const bitmap = await createImageBitmap(blob, w ? { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' } : undefined);
    self.postMessage({ id, ok: true, bitmap }, [bitmap]);
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err) });
  }
};
