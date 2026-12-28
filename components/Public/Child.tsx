import React from 'react';

// A schoolchild drawn with curves and real joints: hip, knee, shoulder and elbow each turn on their own.
// Feet stand on y = 0 and the child looks to the right. Movement is in index.css under "Children".
export interface ChildLook { girl?: boolean; skin: string; hair: string; shirt: string; cloth: string; bag: string; ribbon?: string; waves?: boolean; }
export const CHILDREN: ChildLook[] = [
  { skin: '#b97c55', hair: '#231a18', shirt: '#a9cbe8', cloth: '#26345c', bag: '#b83a26', waves: true },
  { girl: true, skin: '#c98d64', hair: '#1f1715', shirt: '#a9cbe8', cloth: '#26345c', bag: '#d98a1f', ribbon: '#d3283a' },
  { skin: '#a56a45', hair: '#2a1f1b', shirt: '#a9cbe8', cloth: '#26345c', bag: '#2f7560' },
];
const Dark = ({ d, o = .16 }: { d: string; o?: number }) => <path d={d} fill="#1a1030" fillOpacity={o} />;

const Leg = ({ c, far }: { c: ChildLook; far?: boolean }) => (
  <g transform="translate(0 -84)"><g className={`thigh ${far ? 'far' : ''}`}>
    {c.girl ? <path fill={c.skin} d="M-8 0C-9 14-8 28-6.500 40H6.500C8 28 9 14 8 0z" /> : <path fill={c.cloth} d="M-11-4C-12 12-10 28-8.500 42H8.500C10 28 12 12 11-4z" />}
    <g transform="translate(0 39)"><g className="shin">
      {c.girl ? <><path fill={c.skin} d="M-6.500-3C-7.500 6-6.500 16-5 24H5C7 15 7.500 6 6.500-3z" /><path fill="#f6f4ee" d="M-6 13C-5.800 22-5 30-4.600 37H5C5.600 29 6.600 21 6.600 13Q0 15.500-6 13z" /></>
        : <><circle r="8.600" fill={c.cloth} /><path fill={c.cloth} d="M-8.500-1C-8.500 12-8 24-7.500 36.500H8C8.500 24 9 12 8.500-1z" /></>}
      <path fill="#1d1a1e" d="M-7 35.500H6.500C9 38 17 38.500 19.500 42.500 20.500 45 19 45.500 17 45.500H-7C-9.500 45.500-9 38-7 35.500z" /><path stroke="#6c6570" strokeWidth="1.300" d="M-7.500 43.600H19" />
    </g></g>
    {far && <Dark o={.24} d={c.girl ? 'M-8 0C-9 14-8 28-6.500 40H6.500C8 28 9 14 8 0z' : 'M-11-4C-12 12-10 28-8.500 42H8.500C10 28 12 12 11-4z'} />}
  </g></g>
);
const Arm = ({ c, far }: { c: ChildLook; far?: boolean }) => (
  <g transform="translate(0 -131)"><g className={`arm ${far ? 'far' : c.waves ? 'waves' : ''}`}>
    <path fill={c.skin} d="M-4.600 16C-4.800 21-4.600 25-4.400 29H4.800C5.200 24 5.400 20 5 16z" />
    <g transform="translate(0 27)"><g className="fore">
      <path fill={c.skin} d="M-4.700-1C-4.800 9-4 17-3.200 23.500-5 27-4.500 33-.5 34 3.500 34.500 5.500 30 4.200 24 4.800 16 5.200 8 4.900-1z" /><path fill={c.skin} d="M3.600 23C6.500 24 7.600 27.500 6.600 30 5 30.500 3.800 28 3.200 26z" />
    </g></g>
    <path fill={c.shirt} d="M-7.500-3C-9.500 5-8.800 13-7.600 20Q0 23 7.600 19.500C8.800 12 9 4 6.500-3.500 3-7-4.500-7-7.500-3z" /><path fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1.400" d="M-7.400 18.300Q0 21.300 7.500 17.900" />
    {far && <Dark o={.18} d="M-7.500-3C-9.500 5-8.800 13-7.600 20Q0 23 7.600 19.500C8.800 12 9 4 6.500-3.500 3-7-4.500-7-7.500-3z" />}
  </g></g>
);

const Child = ({ look: c }: { look: ChildLook }) => (
  <g className="child">
    <ellipse rx="27" ry="4" cy="1.500" fill="#0c2417" fillOpacity=".3" />
    <Leg c={c} far />
    <g className="bob">
      <Arm c={c} far />
      <path fill={c.bag} d="M-10-139C-27-145-39-135-40-117-41-104-40-94-35-89-28-85-17-86-10-88z" /><Dark o={.18} d="M-39-111C-31-107-20-107-11-109V-88C-18-86-29-85-35-89-39-94-40-102-39-111z" /><path fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1.300" strokeDasharray="3 2" d="M-36-107C-29-104-20-104-13-105" />
    </g>
    <Leg c={c} />
    <g className="bob">
      {c.girl && <><path fill={c.cloth} d="M-15-94C-18-80-25-66-26-54-13-47 13-47 27-54 24-68 17-82 15-94z" /><path fill="none" stroke="#0e1631" strokeOpacity=".5" strokeWidth="1.300" d="M-8-88C-10-75-14-62-15-51M1-88C1-74 0-62 0-49M9-88C11-75 14-63 16-51" /></>}
      <path fill={c.shirt} d="M-13-140C-19-128-18-106-15.500-87-6-82 7-82 15.500-87 18-103 18.500-126 13-140 7-145-7-145-13-140z" />
      <Dark o={.1} d="M-13-140C-19-128-18-106-15.500-87-10-84-5-83.500-2-83.500-8-101-9-122-5-143-9-143-11-142-13-140z" />
      {!c.girl && <path fill="#1d1a1e" d="M-15.800-90C-6-85 7-85 15.800-90L15.300-84.500C7-80-6-80-15.400-84.500z" />}
      <path fill="#8d2430" d="M7-139 11-137 13-108 9-101 5.500-108z" />
      <path fill="none" stroke={c.bag} strokeWidth="5" strokeLinecap="round" d="M-6-141C4-137 7-125 3-114-1-105-8-99-14-97" />
      {c.girl && <g className="plait"><path fill={c.hair} d="M-14-172C-23-168-25-160-21-154-26-149-26-143-21.500-139-25-134-23-127-18-125-13-128-12-134-15-138-11-143-11-149-14.500-153-10-158-9-166-14-172z" /><path fill={c.ribbon} d="M-18-128C-27-133-31-127-26-122-29-117-21-114-18-121-14-114-7-117-10-122-5-127-10-133-18-128z" /></g>}
      <path fill={c.skin} d="M-6-153C-6-147-7-143-9-141-3-134 6-134 10-140 7-143 7-147 7-151z" /><Dark o={.2} d="M-6-151C-3-146 4-144 7-145V-151z" /><path fill="#fff" d="M-10-143C-5-137 2-134 7-134L4-128C-3-130-9-135-13-140zM7-134C10-136 12-139 11-143L15-139 11-129z" />
      <g className="head">
        <path fill={c.skin} d="M-16-177C-17-195-3-203 8-200 20-197 25-186 24-176 26.500-172 27.500-169.500 25-168 25-158 18-149.500 7-149.500-6-149.500-15-161-16-177z" />
        <ellipse cx="10" cy="-163" rx="5" ry="3" fill="#d2442f" fillOpacity=".22" />
        <g className="eyes"><ellipse cx="12.500" cy="-174" rx="2.300" ry="3.100" fill="#1b1212" /><ellipse cx="21" cy="-174" rx="1.600" ry="2.900" fill="#1b1212" /><circle cx="13.300" cy="-175.200" r=".8" fill="#fff" /><circle cx="21.400" cy="-175.200" r=".6" fill="#fff" /></g>
        <path fill="none" stroke={c.hair} strokeWidth="1.700" strokeLinecap="round" d="M8.500-181Q12.500-183.500 16-181.200M19.500-181.600Q21.500-182.800 23.300-181" />
        <path fill="none" stroke="#5a2a1c" strokeOpacity=".75" strokeWidth="1.300" strokeLinecap="round" d="M18.500-168.500Q20.500-166.500 22-168" /><path fill="#7c2420" d="M11.500-160.500Q17-158.500 21.800-161 20-154.500 16-155 12.800-155.500 11.500-160.500z" /><path fill="#fff" d="M12.800-160.200Q17-158.700 20.800-160.700L20.200-159Q16.500-157.300 13.300-158.600z" />
        {c.girl ? <path fill={c.hair} d="M-18-168C-25-190-13-208 6-207 21-206 29-195 25.500-182 20-187 15-193 9-196 7-187 0-180-6-177-7-172-8-167-12-162-16-163-17-165-18-168z" />
          : <path fill={c.hair} d="M-17.500-169C-24-188-14-206 1-208 12-211 28-203 26-186 25-183 24.500-182 24-181 22-188 17-191 11-190.500 4-190-2-188-5-182-6-178-6-175-7.500-172-10-174-13-172-12.500-167-14-164-16.500-165-17.500-169z" />}
        <path fill="none" stroke="#fff" strokeOpacity=".16" strokeWidth="2.200" strokeLinecap="round" d="M-9-196C-4-202 4-204 11-203" />
        <ellipse cx="-5.500" cy="-170" rx="4" ry="5.600" fill={c.skin} /><path fill="none" stroke="#5a2a1c" strokeOpacity=".5" strokeWidth="1.200" d="M-7-173Q-3-172-5-167.500" />
      </g>
      <Arm c={c} />
    </g>
  </g>
);
export default Child;
