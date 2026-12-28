// Keep the same spelling rules in public search and the admin picker.
export function normalizeSchool(value) {
  return value.toLowerCase().replace(/[०-९]/g, d => String(d.charCodeAt(0) - 2406))
    .replace(/नवलपरासी|नवलपुर|nawalparasi/g, 'nawalpur')
    .replace(/गै[ँं]?डाकोट|gaidakot|gaindakoat/g, 'gaindakot')
    .replace(/कावासोती|kawaswoti/g, 'kawasoti')
    .replace(/देवचुली/g, 'devchuli').replace(/मध्यविन्दु|मध्यबिन्दु|madhyabindu/g, 'madhyabindu')
    .replace(/बौदीकाली|बौदिकाली|bungdikali/g, 'baudikali')
    .replace(/बुलिङटार|bullingtar/g, 'bulingtar').replace(/हुप्सेकोट/g, 'hupsekot')
    .replace(/विनयी|binayee|vinayi/g, 'binayi').replace(/त्रिवेणी|triveni/g, 'tribeni')
    .replace(/\bebs\b/g, 'english boarding school').replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();
}

export function schoolMatches(rows, query) {
  const q = normalizeSchool(query);
  if (!q) return query.trim() ? [] : rows;
  const terms = q.split(' ');
  return rows.filter(s => {
    const text = normalizeSchool([s.name, s.address, s.district, s.directoryId, s.alias].join(' '));
    return terms.every(term => text.includes(term));
  });
}
