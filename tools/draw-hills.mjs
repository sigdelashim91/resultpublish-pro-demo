// Draws the Hills scene once and saves it as plain shapes: node tools/draw-hills.mjs
// The uneven edges come from a fixed seed, so the picture is the same every time.
import fs from 'node:fs';
let seed = 20841;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), j = (n) => (rnd() - .5) * 2 * n, n1 = (v) => Math.round(v * 10) / 10;
const line = (p) => p.map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L');
// break a straight ridge into uneven rock
function rough(points, amount, depth = 4) {
  let p = points;
  for (let d = 0; d < depth; d++, amount *= .52) p = p.flatMap((a, i) => i === p.length - 1 ? [a] : [a, [(a[0] + p[i + 1][0]) / 2 + j(amount * .35), (a[1] + p[i + 1][1]) / 2 + j(amount)]]);
  return p;
}
// rounded outline through the points
const soft = (p) => `M${n1(p[0][0])} ${n1(p[0][1])}${p.slice(1, -1).map((a, i) => `Q${n1(a[0])} ${n1(a[1])} ${n1((a[0] + p[i + 2][0]) / 2)} ${n1((a[1] + p[i + 2][1]) / 2)}`).join('')}z`;
const hill = (base, waves) => Array.from({ length: 75 }, (_, i) => { const x = i * 20 - 20; return [x, base + waves.reduce((s, [h, w, o]) => s + Math.sin(x / w + o) * h, 0) + j(1.3)]; });
const at = (h, x) => { const i = Math.max(0, Math.min(h.length - 2, Math.floor((x + 20) / 20))), t = (x - h[i][0]) / (h[i + 1][0] - h[i][0]); return h[i][1] + (h[i + 1][1] - h[i][1]) * t; };
const shape = (h, bottom = 640) => `M${line(h)}L1460 ${bottom}L-20 ${bottom}z`;
const out = [], add = (g, fill, d, extra = '') => out.push([g, fill, d, extra]);

const puff = (x, y, s) => `M${n1(x)} ${n1(y)}c${n1(-16 * s)} 0 ${n1(-18 * s)} ${n1(-16 * s)} ${n1(-2 * s)} ${n1(-18 * s)}c${n1(2 * s)} ${n1(-17 * s)} ${n1(27 * s)} ${n1(-20 * s)} ${n1(34 * s)} ${n1(-6 * s)}c${n1(9 * s)} ${n1(-13 * s)} ${n1(32 * s)} ${n1(-9 * s)} ${n1(32 * s)} ${n1(6 * s)}c${n1(17 * s)} ${n1(-2 * s)} ${n1(20 * s)} ${n1(18 * s)} ${n1(4 * s)} ${n1(18 * s)}z`;
add('cloud', '#fbd985', puff(770, 96, 1.4)); add('cloud', '#fbd985', puff(1290, 60, 1.1)); add('cloud', '#fbd985', puff(1010, 40, 1));
// Himalaya, with the split top of Machhapuchhre in the middle
const ridge = rough([[-20, 300], [70, 236], [128, 262], [214, 172], [262, 206], [330, 150], [402, 238], [470, 214], [556, 262], [640, 176], [688, 86], [706, 104], [724, 74], [776, 168], [850, 236], [930, 204], [1010, 252], [1104, 158], [1160, 196], [1222, 138], [1300, 222], [1372, 190], [1460, 262]], 15);
add('far', '#8ba7a6', shape(ridge));
const snow = ridge.map(([x, y], i) => [x + j(4), y + 30 + Math.max(0, 250 - y) * .5 + Math.sin(i / 2.3) * 13 + Math.sin(i / 5.1) * 9 + j(5)]).reverse();
add('far', '#fffaf0', `M${line(ridge)}L${line(snow)}z`);
// the side of each peak away from the sun: it follows the ridge down and comes back along a spur
for (const [x, w, h] of [[214, 46, 74], [330, 62, 92], [724, 84, 150], [688, 15, 60], [1104, 50, 74], [1222, 66, 96], [70, 48, 50], [930, 56, 54]]) {
  const side = ridge.filter((p) => p[0] >= x - 2 && p[0] <= x + w), [a, b] = side[0], spur = [];
  for (let t = 1; t > .04; t -= .11) spur.push([a + w * (.5 * t + Math.sin(t * 11) * .07) , b + h * t * 1.06 + Math.sin(t * 19) * 2.5]);
  add('far', '#bccfcc', soft([...side, [x + w * .82, b + h * 1.02], ...spur, side[0]]));
  add('far', '#d8e3dd', soft([[a - 2, b + 9], [a - w * .2, b + h * .42], [a - w * .34, b + h * .86], [a - w * .2, b + h * .7], [a - w * .08, b + h * .5], [a - 2, b + 9]]));
}

// hills with rice terraces
const back = hill(372, [[24, 190, .6], [12, 83, 2], [5, 37, 1]]), mid = hill(424, [[26, 230, 3.4], [9, 97, .4], [3, 31, 2]]), front = hill(492, [[12, 260, 1.2], [5, 90, 2.2]]);
add('mid', '#6f9a5f', shape(back)); add('near', '#3f7a4c', shape(mid));
const terraces = (h, from, to, rows, gap, colour, g) => { for (let r = 1; r <= rows; r++) { const a = from + r * 9 + j(16), b = to - r * 12 + j(22), p = []; for (let x = a; x < b; x += 17) p.push([x, at(h, x) + r * gap + Math.sin(x / 41 + r) * 2.4 + j(.8)]); if (p.length > 3) add(g, 'none', `M${line(p)}`, `${colour} ${n1(1.6 + rnd() * 1.6)}`); } };
terraces(back, 20, 330, 5, 9, '#94b778', 'mid'); terraces(back, 900, 1420, 6, 8, '#94b778', 'mid'); terraces(mid, 960, 1440, 7, 9, '#6fa05f', 'near'); terraces(mid, -10, 260, 6, 9, '#6fa05f', 'near');

const box = (x, y, w, h, t = 1) => `M${line([[x + j(t), y + j(t)], [x + w + j(t), y + j(t)], [x + w + j(t), y + h], [x + j(t), y + h]])}z`;
function house(x, y, w, wall, roof, g) { // two-tone mud house
  const h = w * .56; add(g, wall, box(x, y - h, w, h)); add(g, '#a4532c', box(x, y - h * .36, w, h * .36));
  add(g, roof, `M${line([[x - w * .13, y - h + 2 + j(1)], [x + w * .2 + j(2), y - h * 1.56], [x + w * .82 + j(2), y - h * 1.54], [x + w * 1.13, y - h + 2 + j(1)]])}z`);
  add(g, '#3a2a22', box(x + w * .42, y - h * .5, w * .15, h * .5, .5)); add(g, '#3a2a22', box(x + w * .13, y - h * .74, w * .13, h * .24, .5)); add(g, '#3a2a22', box(x + w * .72, y - h * .74, w * .13, h * .24, .5));
}
const blob = (x, y, r, squash = .8) => { const k = 14, p = Array.from({ length: k }, (_, i) => { const a = i / k * 6.283, q = r * (.93 + rnd() * .14); return [x + Math.cos(a) * q, y + Math.sin(a) * q * squash]; }); return `M${n1((p[0][0] + p[k - 1][0]) / 2)} ${n1((p[0][1] + p[k - 1][1]) / 2)}${p.map((a, i) => { const b = p[(i + 1) % k]; return `Q${n1(a[0])} ${n1(a[1])} ${n1((a[0] + b[0]) / 2)} ${n1((a[1] + b[1]) / 2)}`; }).join('')}z`; };
// leaves in rounded clumps: a dark mass, then lighter clumps where the sun falls
const round = (x, y, q) => `M${n1(x - q)} ${n1(y)}a${n1(q)} ${n1(q * .92)} 0 1 0 ${n1(q * 2)} 0a${n1(q)} ${n1(q * .92)} 0 1 0 ${n1(-q * 2)} 0z`;
const LIGHT = { '#4e7d4a': '#6a9a58', '#5b8a50': '#78a75f', '#2c5f3c': '#417a4b', '#336b42': '#4b8653', '#1a4730': '#28603f', '#1f5038': '#2f6a47', '#2f6a41': '#4b8d58' };
function leaves(x, y, r, c, g) {
  const lumps = [[0, .1, .74], [-.6, .22, .5], [.6, .2, .52], [-.34, -.36, .56], [.32, -.4, .54], [0, -.62, .46]].map(([a, b, q]) => [x + (a + j(.07)) * r, y + (b + j(.06)) * r, q * r * (1 + j(.1))]);
  add(g, c, lumps.map((l) => round(...l)).join(''));
  add(g, LIGHT[c], [[-.36, -.42, .36], [.1, -.68, .28], [.42, -.3, .24], [-.62, .06, .22]].map(([a, b, q]) => round(x + (a + j(.05)) * r, y + (b + j(.05)) * r, q * r)).join(''));
}
const tree = (x, y, r, c, g) => { add(g, '#4a3626', `M${n1(x - r * .14)} ${n1(y)}Q${n1(x - r * .05)} ${n1(y - r * .5)} ${n1(x - r * .08)} ${n1(y - r)}h${n1(r * .16)}Q${n1(x + r * .06)} ${n1(y - r * .5)} ${n1(x + r * .15)} ${n1(y)}z`); leaves(x, y - r * 1.4, r, c, g); };
for (const [x, w, wall, roof] of [[86, 30, '#efe2c8', '#5d6a6b'], [142, 24, '#e6b566', '#7a5238'], [1002, 28, '#efe2c8', '#7a5238'], [1066, 34, '#e9ddc4', '#5d6a6b'], [1296, 26, '#e6b566', '#5d6a6b']]) house(x, at(back, x + w / 2) + 10, w, wall, roof, 'mid');
for (let i = 0; i < 15; i++) { const x = [30, 58, 196, 214, 240, 392, 860, 884, 962, 1120, 1146, 1188, 1244, 1350, 1392][i] + j(6); tree(x, at(back, x) + 9 + rnd() * 6, 9 + rnd() * 6, rnd() > .5 ? '#4e7d4a' : '#5b8a50', 'mid'); }
house(268, at(mid, 290) + 12, 46, '#f3e7cf', '#7a5238', 'near'); house(1210, at(mid, 1232) + 16, 52, '#e6b566', '#5d6a6b', 'near');
for (const x of [226, 338, 362, 1160, 1186, 1300, 1338]) tree(x + j(4), at(mid, x) + 12, 14 + rnd() * 9, rnd() > .5 ? '#2c5f3c' : '#336b42', 'near');

add('near', '#2b6345', shape(front));
// the school: cream wall, blue tin roof, open veranda
const X = 440, Y = 494;
add('near', '#173d2a', box(X - 22, Y - 2, 306, 13)); add('near', '#f7eccf', box(X, Y - 60, 262, 60)); add('near', '#cfa85a', box(X, Y - 15, 262, 15));
for (const x of [16, 62, 158, 206]) { add('near', '#3c5a63', box(X + x, Y - 46, 27, 22)); add('near', 'none', `M${X + x + 13.5} ${Y - 46}v22M${X + x} ${Y - 35}h27`, '#f7eccf 1.6'); }
add('near', '#7c2f22', box(X + 114, Y - 47, 27, 47));
add('near', '#2f62a3', `M${line([[X - 16, Y - 57], [X + 5, Y - 88], [X + 259, Y - 90], [X + 279, Y - 58]])}z`); add('near', 'none', `M${Array.from({ length: 21 }, (_, i) => `${n1(X + 10 + i * 12)} ${n1(Y - 87)}L${n1(X - 6 + i * 13.5)} ${Y - 59}`).join('M')}`, '#4a7cba 1.2');
for (const x of [2, 50, 98, 150, 200, 254]) add('near', '#e6d5ab', box(X + x, Y - 59, 4, 59, .4));
// pipal tree on its stone resting place
add('near', '#8f8a7c', box(764, Y - 13, 84, 17)); add('near', 'none', `M766 ${Y - 5}h80M786 ${Y - 13}v8M812 ${Y - 13}v8M799 ${Y - 5}v9M828 ${Y - 5}v9`, '#6b675b 1.4');
add('near', '#4a3626', `M797 ${Y - 12}Q803 ${Y - 40} 790 ${Y - 62}L799 ${Y - 60}L805 ${Y - 48}L813 ${Y - 66}L820 ${Y - 63}Q809 ${Y - 38} 816 ${Y - 12}z`);
leaves(782, Y - 86, 30, '#2f6a41', 'near'); leaves(828, Y - 88, 31, '#2f6a41', 'near'); leaves(804, Y - 108, 35, '#2f6a41', 'near');
// the path from the school door to the bottom edge, where the ground drawing carries it on
const curve = (pts, n = 16) => pts.slice(1, -2).flatMap((p1, i) => { const p0 = pts[i], p2 = pts[i + 2], p3 = pts[i + 3]; return Array.from({ length: n }, (_, k) => { const t = k / n; return [0, 1].map((d) => .5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t * t + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t ** 3)); }); });
const ribbon = (mid, width, rough_ = 1.4) => { const L = [], R = []; mid.forEach((p, i) => { const a = mid[Math.max(0, i - 1)], b = mid[Math.min(mid.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, w = width(i / (mid.length - 1)) / 2, e = i < 3 || i > mid.length - 12 ? 0 : 1; L.push([p[0] - dy / len * w + j(rough_) * e, p[1] + dx / len * w * .72]); R.unshift([p[0] + dy / len * w + j(rough_) * e, p[1] - dx / len * w * .72]); }); return `M${line([...L, ...R])}z`; };
add('near', '#cfae6e', `M${line([[565, Y + 1], [588, Y + 1], [604, Y + 18], [640, Y + 40], [676, Y + 66], [604, Y + 66], [594, Y + 44], [572, Y + 22]])}z`);
for (const x of [24, 384, 896, 1010, 1330, 1392]) tree(x + j(6), at(front, x) + 14, 17 + rnd() * 10, rnd() > .5 ? '#1a4730' : '#1f5038', 'near');


const hills = out.splice(0);

// ---- The ground under the hills: 1440 wide, 1010 tall. The path winds down past three signposts to the suggestion box.
const G = 1010, middle = curve([[640, -70], [640, 0], [654, 62], [780, 128], [876, 216], [784, 330], [600, 430], [570, 528], [700, 640], [876, 742], [838, 832], [630, 884], [478, 916], [434, 968], [432, 1010], [432, 1080]]);
middle.push([432, G]);
for (const [x, y, w, h] of [[-40, 70, 620, 210], [900, 250, 640, 190], [-60, 560, 520, 230], [980, 610, 560, 210], [300, 830, 420, 120]]) add('ground', '#34704e', blob(x + w / 2, y + h / 2, w / 2, h / w));
const furrow = (x, y, w, n) => { for (let k = 0; k < n; k++) { const p = []; for (let i = 0; i <= w - k * 26; i += 22) p.push([x + k * 13 + i, y + k * 15 + Math.sin(i / 70 + k) * 5 + j(1)]); add('ground', 'none', `M${line(p)}`, `#4a8a61 ${n1(2 + rnd() * 1.6)}`); } };
furrow(1010, 300, 400, 6); furrow(20, 650, 360, 6); furrow(1060, 690, 340, 4);
add('ground', '#215038', ribbon(middle.map(([x, y]) => [x + 5, y + 9]), (t) => 74 + t * 62));
add('ground', '#cfae6e', ribbon(middle, (t) => 72 + t * 60, 2));
for (let i = 9; i < middle.length - 6; i += 5) { const [x, y] = middle[i], w = 14 + rnd() * 26; add('ground', '#b99657', blob(x + j(24), y + j(12), w / 2, .3)); }
const tuft = (x, y, s, c = '#5fa06f') => add('ground', c, `M${line([[x - 9 * s, y], [x - 12 * s, y - 13 * s], [x - 4 * s, y - 4 * s], [x - 2 * s, y - 19 * s], [x + 3 * s, y - 5 * s], [x + 11 * s, y - 14 * s], [x + 9 * s, y]])}z`);
for (const [x, y] of [[560, 60], [948, 120], [1000, 236], [690, 250], [470, 470], [690, 520], [560, 640], [970, 740], [1010, 880], [740, 868], [500, 900], [60, 330], [1380, 90], [330, 610], [1120, 560], [210, 960], [1300, 960]]) tuft(x + j(10), y + j(6), .8 + rnd() * .6);
const marigold = (x, y, s) => { for (let k = 0; k < 5; k++) { const a = x + (k - 2) * 11 * s + j(3), b = y - (16 + rnd() * 16) * s; add('ground', 'none', `M${n1(x + (k - 2) * 5 * s)} ${n1(y)}Q${n1(a)} ${n1((y + b) / 2)} ${n1(a)} ${n1(b)}`, '#3f8a55 2.4'); add('ground', k % 2 ? '#ee8516' : '#e2620e', blob(a, b, 6.4 * s, 1)); add('ground', '#a63f05', blob(a, b, 2.2 * s, 1)); } };
for (const [x, y, s] of [[770, 118, .8], [476, 560, .9], [986, 812, 1], [664, 968, 1.1], [1240, 268, .8]]) marigold(x, y, s);
const big = (x, y, r) => tree(x, y, r, rnd() > .5 ? '#1a4730' : '#1f5038', 'ground');
for (const [x, y, r] of [[1330, 440, 48], [1262, 470, 36], [250, 350, 42], [176, 386, 56], [60, 860, 60], [150, 908, 44], [1370, 640, 40], [420, 780, 38]]) { add('ground', '#215038', blob(x + 6, y + 2, r * .9, .2)); big(x, y, r); }
// one kid of the village: a goat that is not going to school
const gx = 1130, gy = 520; for (const q of [-19, -11, 12, 20]) add('ground', '#d9cdb6', `M${gx + q - 2.4} ${gy - 22}h5l-.6 22h-3.8z`);
add('ground', '#f3ead6', `M${gx - 27} ${gy - 36}C${gx - 24} ${gy - 48} ${gx + 12} ${gy - 48} ${gx + 25} ${gy - 41}C${gx + 32} ${gy - 34} ${gx + 29} ${gy - 19} ${gx + 20} ${gy - 18}C${gx} ${gy - 13} ${gx - 24} ${gy - 14} ${gx - 27} ${gy - 36}z`);
add('goat', '#f3ead6', `M${gx + 18} ${gy - 38}C${gx + 28} ${gy - 42} ${gx + 37} ${gy - 32} ${gx + 40} ${gy - 23}C${gx + 48} ${gy - 20} ${gx + 53} ${gy - 11} ${gx + 50} ${gy - 6}C${gx + 45} ${gy - 3} ${gx + 40} ${gy - 9} ${gx + 35} ${gy - 13}C${gx + 28} ${gy - 18} ${gx + 20} ${gy - 24} ${gx + 18} ${gy - 38}z`);
add('goat', '#7a5238', `M${gx + 36} ${gy - 24}C${gx + 32} ${gy - 34} ${gx + 38} ${gy - 38} ${gx + 45} ${gy - 38}C${gx + 41} ${gy - 33} ${gx + 41} ${gy - 28} ${gx + 42} ${gy - 22}zM${gx + 30} ${gy - 23}C${gx + 22} ${gy - 22} ${gx + 20} ${gy - 16} ${gx + 24} ${gy - 13}C${gx + 30} ${gy - 14} ${gx + 33} ${gy - 18} ${gx + 34} ${gy - 21}z`); add('goat', '#1d1a1c', blob(gx + 43, gy - 17, 1.7, 1));
add('ground', '#f3ead6', `M${gx - 25} ${gy - 38}C${gx - 34} ${gy - 44} ${gx - 35} ${gy - 36} ${gx - 27} ${gy - 32}z`);
const list = (name, a) => `export const ${name}: [string, string, string, string][] = ${JSON.stringify(a).replaceAll('],[', '],\n[')};\n`;
const file = new URL('../components/Public/hills.ts', import.meta.url);
fs.writeFileSync(file, `// Made by tools/draw-hills.mjs. Each shape: group, fill, path, outline.\n${list('HILLS', hills)}${list('GROUND', out)}// The middle of the path, for the child who walks it\nexport const PATH = ${JSON.stringify(middle.map((p) => p.map(n1)))};\n`);
console.log(hills.length, '+', out.length, 'shapes,', fs.statSync(file).size, 'bytes');
