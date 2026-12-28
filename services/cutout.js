// Turns a phone photo of a sign or stamp on white paper into clean ink on a clear background.
// Each spot is compared with the paper right around it, so shadows and yellow light do not leave marks.
const MAX = 1000, CELL = 8;

const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('That picture could not be opened.')); i.src = src; });

export async function cutout(src, strength = 50) {
  const img = await load(src);
  const k = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const image = ctx.getImageData(0, 0, w, h), px = image.data;

  let clear = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i] < 40) clear++;
  if (clear > w * h * 0.1) return trim(canvas, px, w, h); // already has a clear background

  // Paper colour: the bright end of every small cell. Growing the bright parts and then shrinking them back covers the ink
  // but leaves the edge of a shadow where it is, so a shadow is treated as darker paper.
  const cw = Math.ceil(w / CELL), ch = Math.ceil(h / CELL), paper = new Float32Array(cw * ch * 3);
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) for (let c = 0; c < 3; c++) {
    const seen = [];
    for (let y = cy * CELL; y < Math.min(h, (cy + 1) * CELL); y += 2) for (let x = cx * CELL; x < Math.min(w, (cx + 1) * CELL); x += 2) seen.push(px[(y * w + x) * 4 + c]);
    seen.sort((a, b) => a - b);
    paper[(cy * cw + cx) * 3 + c] = seen[Math.floor(seen.length * 0.85)];
  }
  const around = (from, pick, r) => {
    const out = new Float32Array(from.length);
    for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) for (let c = 0; c < 3; c++) {
      const near = [];
      for (let y = Math.max(0, cy - r); y <= Math.min(ch - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(cw - 1, cx + r); x++) near.push(from[(y * cw + x) * 3 + c]);
      out[(cy * cw + cx) * 3 + c] = pick(near);
    }
    return out;
  };
  const smooth = around(around(around(paper, (n) => Math.max(...n), 4), (n) => Math.min(...n), 4), (n) => n.reduce((a, b) => a + b, 0) / n.length, 1);
  const at = (x, y, c) => { // blend between cells, so no squares show
    const fx = Math.min(cw - 1, Math.max(0, x / CELL - 0.5)), fy = Math.min(ch - 1, Math.max(0, y / CELL - 0.5)), x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(cw - 1, x0 + 1), y1 = Math.min(ch - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
    const v = (xx, yy) => smooth[(yy * cw + xx) * 3 + c];
    return (v(x0, y0) * (1 - tx) + v(x1, y0) * tx) * (1 - ty) + (v(x0, y1) * (1 - tx) + v(x1, y1) * tx) * ty;
  };

  const low = 0.06 + strength * 0.0026, high = low + 0.24; // how much darker than paper counts as ink
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, r = [0, 1, 2].map((c) => Math.min(1, px[i + c] / Math.max(1, at(x, y, c))));
    const a = Math.min(1, Math.max(0, (1 - Math.min(r[0], r[1]) - low) / (high - low))); // blue is left out: only yellowish paper is dark there alone
    for (let c = 0; c < 3; c++) px[i + c] = a ? Math.max(0, Math.min(255, 255 * (1 - (1 - r[c]) / Math.max(a, 0.35)))) : 255;
    px[i + 3] = Math.round(a * 255);
  }
  dropSpecks(px, w, h);
  ctx.putImageData(image, 0, 0);
  return trim(canvas, px, w, h);
}

// Dust and paper grain are tiny separate dots; pen strokes are not.
function dropSpecks(px, w, h) {
  const seen = new Uint8Array(w * h), stack = [], blobs = [];
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || px[s * 4 + 3] < 30) continue;
    const blob = []; let edge = false; stack.push(s); seen[s] = 1;
    while (stack.length) {
      const p = stack.pop(), x = p % w; blob.push(p);
      if (x < 2 || x > w - 3 || p < w * 2 || p >= w * (h - 2)) edge = true;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < w * h && !seen[q] && px[q * 4 + 3] >= 30) { seen[q] = 1; stack.push(q); }
    }
    blobs.push({ blob, edge });
  }
  const most = blobs.reduce((n, { blob }) => Math.max(n, blob.length), 0), least = Math.max(12, w * h * 0.00004);
  for (const { blob, edge } of blobs) if (blob.length < least || (edge && blob.length < most * 0.2)) for (const p of blob) px[p * 4 + 3] = 0;
}

function trim(canvas, px, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 60) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) throw new Error('No sign or stamp could be seen. Take the photo closer, in good light, on plain white paper.');
  const p = 6; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(w - 1, x1 + p); y1 = Math.min(h - 1, y1 + p);
  const out = Object.assign(document.createElement('canvas'), { width: x1 - x0 + 1, height: y1 - y0 + 1 });
  out.getContext('2d').drawImage(canvas, -x0, -y0);
  return new Promise((ok) => out.toBlob(ok, 'image/png'));
}
