// Contact and social links in the footer. Only real addresses of each site are accepted. Used by the backend and the browser demo.
const SITES = { facebook: ['facebook.com', 'fb.com'], instagram: ['instagram.com'], youtube: ['youtube.com', 'youtu.be'], tiktok: ['tiktok.com'] };
const fail = (message) => Object.assign(new Error(message), { status: 400 });

export function tidySocial(b) {
  const out = {}, phone = String(b.whatsapp ?? '').replace(/[\s+()-]/g, '');
  if (phone) { if (!/^\d{8,15}$/.test(phone)) throw fail('Write the WhatsApp number with its country code, for example 9779800000000.'); out.whatsapp = /^9\d{9}$/.test(phone) ? `977${phone}` : phone; }
  for (const [k, hosts] of Object.entries(SITES)) {
    const text = String(b[k] ?? '').replace(/\s+/g, ' ').trim().slice(0, 300); if (!text) continue;
    let u; try { u = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`); } catch { /* reported below */ }
    if (!u || !hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`))) throw fail(`The ${k[0].toUpperCase() + k.slice(1)} link must be a ${hosts[0]} address.`);
    u.protocol = 'https:'; out[k] = u.href;
  }
  return out;
}
