const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('This picture could not be opened. Please choose a PNG or JPG.')); i.src = src; });
const asDataUrl = (b: Blob) => new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.readAsDataURL(b); });

// Logos keep their clear background (PNG). Signs and stamps lose the white paper. Photos become a small JPG.
export async function preparePicture(file: File, field: string): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    if (field === 'principalSignatureUrl' || field === 'stampUrl') { const { cutout } = await import('./cutout.js'); return await asDataUrl(await cutout(url) as Blob); }
    const img = await load(url), logo = field === 'logoUrl', scale = Math.min(1, (logo ? 500 : 1600) / Math.max(img.naturalWidth, img.naturalHeight));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.naturalWidth * scale), height: Math.round(img.naturalHeight * scale) });
    const pen = c.getContext('2d')!;
    if (!logo) { pen.fillStyle = '#fff'; pen.fillRect(0, 0, c.width, c.height); } // a JPG has no clear parts, they would turn black
    pen.drawImage(img, 0, 0, c.width, c.height);
    return logo ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85);
  } finally { URL.revokeObjectURL(url); }
}
