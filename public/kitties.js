// The 32 cats that stand for players on Checkmeow, so nobody has to type a name. The same as in the sister app (src/cats.js there).
// Drawn as SVG. type: k q r b n p. Each coat belongs to one starting square.
const COATS = {
  w: {
    r: [{n:'Biscuit', f:'#f3cf97', q:'#d9a35e', m:'tabby', e:'#4f8f5b'}, {n:'Butterscotch', f:'#e9a94f', q:'#fff4e0', m:'blaze', e:'#3e7fb5'}],
    n: [{n:'Mochi', f:'#fffaf2', q:'#ef9a45', m:'calico', q2:'#6b5a60', e:'#5a9e4f'}, {n:'Clementine', f:'#f58f3d', q:'#d96a1d', m:'tabby', e:'#3c8f6a'}],
    b: [{n:'Latte', f:'#f7e6cd', q:'#8a5f49', m:'mask', e:'#3f9fe0'}, {n:'Maple', f:'#fdf0dc', q:'#dd8a4a', m:'half', e:'#4c9ad0'}],
    q: [{n:'Duchess', f:'#ffffff', q:'#f6dfe6', m:'fluff', e:'#4aa8ea', e2:'#e0a21c'}],
    k: [{n:'Marmalade', f:'#f6a042', q:'#cf6a1a', m:'tabbyfluff', e:'#4d9a4a'}],
    p: [{n:'Peach', f:'#ffc79e', q:'#fff3e6', m:'muzzle', e:'#5b8f4c'}, {n:'Noodle', f:'#fbe7b0', q:'#dcb254', m:'spots', e:'#4b8cc2'},
        {n:'Waffle', f:'#e2ac68', q:'#b9793a', m:'tabby', e:'#5c8f3f'}, {n:'Snowball', f:'#ffffff', q:'#e8eef4', m:'plain', e:'#3f9fe0'},
        {n:'Pumpkin', f:'#f28a2e', q:'#fff1dd', m:'blaze', e:'#417f4c'}, {n:'Custard', f:'#ffe08a', q:'#fffaf0', m:'muzzle', e:'#c0602c'},
        {n:'Tofu', f:'#fdf6ea', q:'#c9a184', m:'eyepatch', e:'#5a9e4f'}, {n:'Nacho', f:'#fff2df', q:'#ee8f36', m:'half', e:'#4b8cc2'}]
  },
  b: {
    r: [{n:'Boulder', f:'#8a8f9c', q:'#5f6472', m:'tabby', e:'#ffd23f'}, {n:'Domino', f:'#41404d', q:'#f7f3ee', m:'blaze', e:'#9be36b'}],
    n: [{n:'Pirate', f:'#6b7386', q:'#2f3140', m:'eyepatch', e:'#ffb52e'}, {n:'Truffle', f:'#6b4738', q:'#46291f', m:'tabby', e:'#a8e05f'}],
    b: [{n:'Fig', f:'#5a4a63', q:'#352a3e', m:'mask', e:'#7fe0e6'}, {n:'Pepper', f:'#3e3a42', q:'#c5722f', m:'half', e:'#ffe066'}],
    q: [{n:'Midnight', f:'#35333f', q:'#4b4858', m:'fluff', e:'#ffd21f'}],
    k: [{n:'Sergeant Socks', f:'#3a3945', q:'#ffffff', m:'tuxfluff', e:'#7fdc5a'}],
    p: [{n:'Smokey', f:'#7d8798', q:'#c9d0da', m:'muzzle', e:'#ffd23f'}, {n:'Cocoa', f:'#7a5140', q:'#c79a7c', m:'muzzle', e:'#9be36b'},
        {n:'Pixel', f:'#4a4754', q:'#8d889c', m:'spots', e:'#6fe3d0'}, {n:'Shadow', f:'#2f2d38', q:'#2f2d38', m:'plain', e:'#ffe23f'},
        {n:'Socks', f:'#454350', q:'#ffffff', m:'tux', e:'#8be35f'}, {n:'Raisin', f:'#6a5468', q:'#46334a', m:'tabby', e:'#ffc43a'},
        {n:'Bandit', f:'#8c8f98', q:'#34343f', m:'mask', e:'#79d8ff'}, {n:'Tortie', f:'#4b342d', q:'#d0762e', m:'calico', q2:'#8d5a3c', e:'#c9ec5c'}]
  }
};

const HEAD = 'M-27 3C-29-8-27-18-24-31Q-22-34-19-31L-8-22Q0-24 8-22L19-31Q22-34 24-31C27-18 29-8 27 3C27 16 15 22 0 22S-27 16-27 3Z';
const FLUFF = 'M-27 3C-29-8-27-18-24-31Q-22-34-19-31L-8-22Q0-24 8-22L19-31Q22-34 24-31C27-18 29-8 28 0L34 6L28 9L31 16L23 17L22 23L12 21L0 26L-12 21L-22 23L-23 17L-31 16L-28 9L-34 6L-28 0Z';
const BODY = 'M-15-2C-23 8-24 24-21 32Q-20 35-16 35H16Q20 35 21 32C24 24 23 8 15-2Z';

const HATS = {
  k: 'M-20-22L-24-47L-11-36L-4-45V-51H-9V-57H-4V-62H4V-57H9V-51H4V-45L11-36L24-47L20-22Q0-28-20-22Z',
  q: 'M-19-22L-27-43L-14-34L-10-50L0-35L10-50L14-34L27-43L19-22Q0-28-19-22Z',
  b: 'M-14-20C-20-36-9-48 0-58C9-48 20-36 14-20Q0-25-14-20Z',
};
const HORSE = 'M4 40L8 16L-7 21Q-13 22-15 16L-16 11Q-16 8-13 6L0-6Q3-14 9-17L11-25L17-18C30-13 32 4 28 40Z';
const TOWER = 'M-29 36L-26 12H-31V-6H-18V1H-7V-6H7V1H18V-6H31V12H26L29 36Z';
const TAILS = ['M16 30C34 34 40 20 33 10','M-16 30C-34 34-40 20-33 10','M16 30C36 30 30 14 38 8','M-16 30C-36 30-30 14-38 8'];

function headArt(c, side, type, i) {
  const line = side === 'w' ? '#4a3340' : '#16141f', dark = side === 'b';
  const s = [], shape = /fluff/.test(c.m) ? FLUFF : HEAD;
  s.push(`<path d="${shape}" fill="${c.f}" stroke="${line}" stroke-width="2.4" stroke-linejoin="round"/>`);
  const ear = c.m === 'mask' ? c.q : '#f7a3b2';
  const m = c.m;
  if (m === 'half') s.push(`<path d="M0-22.500Q5-23 8-21.500L19-29.500Q21.500-32 23-30C25.500-18 27.500-8 25.700 3C25.500 15 14 20.700 0 20.700Q5 0 0-22.500Z" fill="${c.q}"/>`);
  if (m === 'mask') s.push(`<path d="M-25-14L-23-30L-20-30L-10-21ZM25-14L23-30L20-30L10-21Z" fill="${c.q}"/><ellipse cy="7" rx="17" ry="12.500" fill="${c.q}"/>`);
  if (m === 'calico') s.push(`<path d="M-25.500-6C-26-16-24-24-22.500-31L-8-21Q-6-10-14-6Z" fill="${c.q}"/><path d="M25.500-2C26-14 24-24 22.500-31L11-22Q8-8 17-3Z" fill="${c.q2}"/>`);
  s.push(`<path d="M-22-17L-21-27L-13-20ZM22-17L21-27L13-20Z" fill="${ear}"/>`);
  if (/tabby/.test(m)) s.push(`<path d="M0-21V-12M-7-20L-6-13M7-20L6-13M-25 2H-18M-24 8L-18 7M25 2H18M24 8L18 7" stroke="${c.q}" stroke-width="3.200" stroke-linecap="round" fill="none"/>`);
  if (m === 'spots') s.push(`<g fill="${c.q}"><circle cx="-7" cy="-16" r="3"/><circle cx="3" cy="-18" r="2.500"/><circle cx="10" cy="-13" r="3"/><circle cx="-21" cy="6" r="2.500"/><circle cx="21" cy="7" r="2.500"/></g>`);
  if (m === 'blaze') s.push(`<path d="M0-21C4-8 5 0 14 8C16 17 8 20.700 0 20.700S-16 17-14 8C-5 0-4-8 0-21Z" fill="${c.q}"/>`);
  if (/tux|muzzle/.test(m)) s.push(`<ellipse cy="12" rx="13" ry="8.500" fill="${c.q}"/>`);
  if (m === 'eyepatch') s.push(`<ellipse cx="11" cy="-2" rx="10" ry="11" fill="${c.q}"/>`);
  if (m === 'fluff') s.push(`<path d="M-6-20Q0-10 6-20M-28 8L-22 7M28 8L22 7" stroke="${c.q}" stroke-width="3" stroke-linecap="round" fill="none"/>`);
  // eyes: open, sleepy, wink by index so neighbours differ
  const mood = c.evil ? 'evil' : type === 'p' ? ['open','happy','open','wide','wink','open','sleepy','open'][i] : 'open';
  const eye = (x, col, md) => {
    if (md === 'evil') { const d = x < 0 ? 1 : -1; return `<path d="M${x - 8 * d}-7L${x + 7 * d} 0Q${x + 5 * d} 7 ${x} 6.500Q${x - 8 * d} 5 ${x - 8 * d}-7Z" fill="${col}" stroke="${line}" stroke-width="1.800" stroke-linejoin="round"/><ellipse cx="${x}" cy="1.500" rx="1.700" ry="4" fill="#17131c"/><path d="M${x - 9 * d}-10L${x + 7 * d}-3" stroke="${line}" stroke-width="3.200" stroke-linecap="round"/>`; }
    if (md === 'happy') return `<path d="M${x-5} 0Q${x}-7 ${x+5} 0" stroke="${dark ? '#fff' : line}" stroke-width="2.800" fill="none" stroke-linecap="round"/>`;
    if (md === 'sleepy') return `<path d="M${x-6}-1H${x+6}A6 6 0 0 1 ${x-6}-1Z" fill="${col}" stroke="${line}" stroke-width="1.800"/><circle cx="${x}" cy="1.500" r="2.500" fill="#17131c"/>`;
    const r = md === 'wide' ? 7.400 : 6.300;
    return `<ellipse cx="${x}" cy="-1" rx="${r}" ry="${r+.7}" fill="${col}" stroke="${line}" stroke-width="1.500"/><ellipse cx="${x}" cy="-1" rx="${md==='wide'?4.400:3}" ry="5" fill="#17131c"/><circle cx="${x+1.800}" cy="-3.500" r="1.900" fill="#fff"/>`;
  };
  s.push(eye(-11, c.e, mood === 'wink' ? 'open' : mood), eye(11, c.e2 || c.e, mood === 'wink' ? 'happy' : mood));
  if (type === 'q') s.push(`<path d="M-17-5L-21-9M-14-8L-16-12M17-5L21-9M14-8L16-12" stroke="${dark ? '#fff' : line}" stroke-width="2" stroke-linecap="round"/>`);
  const mouthDark = dark && !/tux|blaze/.test(m);
  s.push(`<path d="M-3 6.500H3L0 10Z" fill="#ff7d95" stroke="#ff7d95" stroke-width="1.500" stroke-linejoin="round"/><path d="M0 10Q-1 15-6 13.500M0 10Q1 15 6 13.500" stroke="${mouthDark ? '#f3e9ee' : line}" stroke-width="1.800" fill="none" stroke-linecap="round"/>`);
  s.push(`<path d="M-19 8L-33 5M-19 12L-32 14M19 8L33 5M19 12L32 14" stroke="${dark ? '#e8e2ee' : '#8a7480'}" stroke-width="1.300" stroke-linecap="round"/>`);
  if (c.evil) s.push(`<path d="M-9 12.500L-7 19L-4.500 14ZM9 12.500L7 19L4.500 14Z" fill="#fff" stroke="${line}" stroke-width="1.200" stroke-linejoin="round"/>`);
  if (!c.evil && (type !== 'p' || i % 2)) s.push(`<circle cx="-18" cy="7" r="3" fill="#ff8fa3" opacity=".45"/><circle cx="18" cy="7" r="3" fill="#ff8fa3" opacity=".45"/>`);
  return s.join('');
}

// coat index i picks which of that colour's cats this is; `as` lets a promoted kitten keep its coat
function catSVG(side, type, coat, i = 0) {
  const line = side === 'w' ? '#4a3340' : '#16141f', rim = side === 'w' ? '#ffffff' : '#14122b';
  const team = side === 'w' ? '#ff5d8f' : '#8d7bff', gold = '#ffc83d';
  const fl = /fluff/.test(coat.m), hs = fl ? FLUFF : HEAD;
  const P = { p:[50,46,.86, 50,60,.82], k:[50,57,.82, 50,64,.84], q:[50,56,.82, 50,64,.84], b:[50,56,.84, 50,64,.84], n:[36,40,.8, 40,60,.84], r:[50,36,.84, 50,60,.9] }[type];
  const H = `translate(${P[0]} ${P[1]}) scale(${P[2]})`, B = `translate(${P[3]} ${P[4]}) scale(${P[5]})`;
  const tail = TAILS[(i + (type === 'n' ? 1 : 0)) % (type === 'n' ? 2 : 4)];
  const tl = type === 'n' ? TAILS[1] : tail;
  const HT = 'translate(65 55) scale(.92)', TT = 'translate(50 58) scale(1.080 1)';
  const out = [];
  out.push(`<g fill="${rim}" stroke="${rim}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round">`);
  if (type !== 'r') out.push(`<g transform="${B}"><path d="${BODY}"/><path d="${tl}" fill="none" stroke-width="17"/></g>`);
  out.push(`<g transform="${H}"><path d="${hs}"/>${HATS[type] ? `<path d="${HATS[type]}"/>` : ''}</g>`);
  if (type === 'n') out.push(`<path transform="${HT}" d="${HORSE}"/>`);
  if (type === 'r') out.push(`<path transform="${TT}" d="${TOWER}"/>`);
  out.push('</g>');
  const tailCol = /mask|tabby|half|calico/.test(coat.m) ? coat.q : coat.f;
  if (type !== 'r') {
    out.push(`<g transform="${B}"><path d="${tl}" fill="none" stroke="${line}" stroke-width="10.500" stroke-linecap="round"/><path d="${tl}" fill="none" stroke="${tailCol}" stroke-width="6" stroke-linecap="round"/>`);
    out.push(`<path d="${BODY}" fill="${coat.f}" stroke="${line}" stroke-width="2.400"/>`);
    if (/tux|blaze|muzzle|fluff/.test(coat.m)) out.push(`<ellipse cy="18" rx="10" ry="13" fill="${coat.m === 'fluff' ? coat.q : coat.m === 'tabbyfluff' ? '#ffd9a3' : coat.q}"/>`);
    if (type === 'k') out.push(`<path d="M-15-2C-27 8-29 26-26 35H-12C-15 22-13 10-6 2ZM15-2C27 8 29 26 26 35H12C15 22 13 10 6 2Z" fill="${team}" stroke="${line}" stroke-width="2.200" stroke-linejoin="round"/>`);
    out.push(`<path d="M-12 35Q-12 27-6.500 27T-1 35ZM12 35Q12 27 6.500 27T1 35Z" fill="${/tux|blaze/.test(coat.m) ? coat.q : coat.m === 'mask' ? coat.q : coat.f}" stroke="${line}" stroke-width="2"/></g>`);
  }
  if (type === 'p' || type === 'n') out.push(`<path d="M${P[0]-15} ${P[1]+17}Q${P[0]} ${P[1]+26} ${P[0]+15} ${P[1]+17}" stroke="${team}" stroke-width="5" fill="none" stroke-linecap="round"/>`);
  out.push(`<g transform="${H}">${headArt(coat, side, type, i)}`);
  const hat = (fill, extra) => out.push(`<path d="${HATS[type]}" fill="${fill}" stroke="${line}" stroke-width="2.600" stroke-linejoin="round"/>${extra}`);
  if (type === 'k') hat(gold, `<path d="M-19-28Q0-34 19-28" stroke="${team}" stroke-width="4.500" fill="none"/><circle cy="-38" r="3.200" fill="${team}"/>`);
  if (type === 'q') hat(gold, `<g fill="${team}" stroke="${line}" stroke-width="1.800"><circle cx="-27" cy="-44" r="4.200"/><circle cx="-10" cy="-51" r="4.200"/><circle cx="10" cy="-51" r="4.200"/><circle cx="27" cy="-44" r="4.200"/></g>`);
  if (type === 'b') hat(side === 'w' ? '#fff' : '#f1ecff', `<path d="M0-49V-29M-7-41H7" stroke="${team}" stroke-width="4.500" stroke-linecap="round"/><path d="M-14.500-22Q0-27 14.500-22" stroke="${gold}" stroke-width="4.500" fill="none"/>`);
  out.push('</g>');
  if (type === 'q') out.push(`<g fill="#fff" stroke="${line}" stroke-width="1">${[-12,-6,0,6,12].map(x => `<circle cx="${50+x}" cy="${79 - x*x/40}" r="3"/>`).join('')}</g>`);
  if (type === 'n') out.push(`<g transform="${HT}"><path d="${HORSE}" fill="${side === 'w' ? '#c98a55' : '#a9a3c9'}" stroke="${line}" stroke-width="2.600" stroke-linejoin="round"/><path d="M11-25L17-18C30-13 32 4 28 40H20C24 14 22-2 9-14Z" fill="${team}" stroke="${line}" stroke-width="2" stroke-linejoin="round"/><circle cx="4" cy="0" r="2.600" fill="#17131c"/><circle cx="-11" cy="12" r="1.600" fill="#17131c"/><path d="M-3 20L4-4" stroke="${gold}" stroke-width="3" stroke-linecap="round"/></g>`);
  if (type === 'r') out.push(`<g transform="${TT}"><path d="${TOWER}" fill="${side === 'w' ? '#e8b98a' : '#7d78a8'}" stroke="${line}" stroke-width="2.600" stroke-linejoin="round"/><path d="M-26 12H26" stroke="${line}" stroke-width="2"/><path d="M-8 36V27A8 8 0 0 1 8 27V36Z" fill="${line}"/><path d="M-21 20H-13M13 20H21M-20 28H-14M14 28H20" stroke="${line}" stroke-width="2" opacity=".5"/></g><g fill="${coat.m==='blaze'?coat.q:coat.f}" stroke="${line}" stroke-width="2"><ellipse cx="38" cy="58" rx="6" ry="5"/><ellipse cx="62" cy="58" rx="6" ry="5"/></g>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${out.join('')}</svg>`;
}

const made = {}, ALL = [...'wb'].flatMap(c => Object.keys(COATS[c]).flatMap(t => COATS[c][t].map((_, i) => `${c}-${t}-${i}`)));
// A cat is named by its colour, piece and number, such as b-k-0. Unknown ones become the first cat.
const coat = k => { const [c, t, i] = (ALL.includes(k) ? k : ALL[0]).split('-'); return { c, t, i: +i, x: COATS[c][t][i] }; };
export const KITTIES = ALL, kittyName = k => coat(k).x.n, kitty = k => made[k] ||= (a => 'data:image/svg+xml,' + encodeURIComponent(catSVG(a.c, a.t, a.x, a.i)))(coat(k));
