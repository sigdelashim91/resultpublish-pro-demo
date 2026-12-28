import React from 'react';
import { School } from '../../types';

export const placeOf = (s: School) => [s.address, s.district].filter(Boolean).join(', ');
export const Logo = ({ school, className }: { school: Pick<School, 'name' | 'logoUrl'>; className: string }) => {
  const [failed, setFailed] = React.useState<string>();
  return school.logoUrl && failed !== school.logoUrl
  ? <img loading="lazy" onError={() => setFailed(school.logoUrl)} src={school.logoUrl} alt="" className={`${className} object-contain bg-white`} />
  : <span aria-hidden="true" className={`${className} initials flex items-center justify-center font-semibold`}>{school.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}</span>;
};
