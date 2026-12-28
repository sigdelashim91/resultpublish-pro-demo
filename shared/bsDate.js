// Bikram Sambat and English dates. Schools keep birth dates in either one; parents always choose BS.
import nepali from 'nepali-date-converter';

const NepaliDate = nepali.default || nepali;
const text = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const BS_FROM = 2035; // a student's birth year at or above this is BS, below it is English

export function bsToAd(date) {
  const [y, m, d] = date.split('-').map(Number);
  try {
    const bs = new NepaliDate(y, m - 1, d);
    if (bs.getYear() !== y || bs.getMonth() !== m - 1 || bs.getDate() !== d) return null; // that month has fewer days
    const ad = bs.toJsDate();
    return text(ad.getFullYear(), ad.getMonth() + 1, ad.getDate());
  } catch { return null; }
}
export function adToBs(date) {
  const [y, m, d] = date.split('-').map(Number);
  try { const bs = new NepaliDate(new Date(y, m - 1, d)); return text(bs.getYear(), bs.getMonth() + 1, bs.getDate()); } catch { return null; }
}
export const showBs = (date) => (date && Number(date.slice(0, 4)) < BS_FROM ? adToBs(date) || date : date);
// Every way the school may have written this birthday.
export const sameDay = (date) => [...new Set([date, Number(date.slice(0, 4)) >= BS_FROM ? bsToAd(date) : adToBs(date)].filter(Boolean))];
export function todayBs() {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu' }).format(new Date()).split('-').map(Number);
  return adToBs(text(y, m, d));
}
