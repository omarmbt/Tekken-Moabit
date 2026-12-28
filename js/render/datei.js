// Holt eine Datei aus assets/. Die Netze (.bin, .dat) liegen gepackt (gzip) im Ordner, das halbiert den Download.
export async function hole(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const b = await r.arrayBuffer(), k = new Uint8Array(b, 0, 2);
  return k[0] === 0x1f && k[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b;
}
