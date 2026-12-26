// The backgrounds: a drawn scene for each, with chess pieces standing in it, and the colours that go with it.
// tint colours the panels, deep the header and the ground in front. sky runs from top to bottom, and hills from far to near.
export const THEMES = {
  sunset: { name: 'Sunset', dark: true, tint: '#f2466b', deep: '#2a1024', panel: { bg: '#2a1024', ink: '#fff1ec', dim: '#e3b6c0', line: '#6a3355', soft: '#421a38' }, sky: ['#8e2a86', '#f2466b', '#ff9a3c'], sun: ['#ffe9a8', 800, 420, 120], hills: ['#c93a72', '#8e2a76', '#561a52'], land: 'dunes', clouds: '#ffb08c' },
  purple: { name: 'Purple night', dark: true, tint: '#9a4ff0', deep: '#1b1036', panel: { bg: '#1b1036', ink: '#f4eeff', dim: '#c3b2ea', line: '#4a3480', soft: '#2b1b54' }, sky: ['#2a1260', '#7b2fd0', '#d13fa8'], sun: ['#fdf3d0', 1180, 200, 70], hills: ['#7a2fae', '#4c2088', '#2b1560'], land: 'hills', stars: true },
  teal: { name: 'Jungle teal', dark: true, tint: '#2fd19a', deep: '#06252b', panel: { bg: '#06252b', ink: '#e8fff9', dim: '#9fd0c8', line: '#1d5a5c', soft: '#0d3a40' }, sky: ['#0a6f78', '#18a591', '#7fe6b0'], sun: ['#f4ffd0', 1180, 300, 80], hills: ['#1fae88', '#0c7f72', '#07525a'], land: 'hills', clouds: '#c9fff0', trees: '#054049' },
  yellow: { name: 'Cat Chess yellow', tint: '#f0a800', deep: '#5a3a06', bar: '#ffd24a', onbar: '#2b2140', panel: { bg: '#fffaf0', ink: '#2b2140', dim: '#665a80', line: '#ecd99a', soft: '#ffe9a6' }, sky: ['#ffc928', '#ffd24a', '#ffe9a0'], sun: ['#fffbe6', 1180, 250, 90], hills: ['#ffc53d', '#f7a928', '#e58312'], land: 'dunes', clouds: '#fff7dc' },
  lava: { name: 'Lava', dark: true, tint: '#ff5a1f', deep: '#1c0a0a', panel: { bg: '#1c0a0a', ink: '#fff0ea', dim: '#e0b3a8', line: '#5e2a26', soft: '#3a1614' }, sky: ['#2a0707', '#a3161f', '#ff6a1f'], sun: ['#ffd27a', 800, 430, 110], hills: ['#c9341a', '#7a1518', '#3a0c0e'], land: 'peaks', clouds: '#5e1a1a' },
  gold: { name: 'Black and gold', dark: true, tint: '#d9a227', deep: '#16130c', panel: { bg: '#16130c', ink: '#fff8e6', dim: '#d3c49a', line: '#4d4226', soft: '#2e2716' }, sky: ['#0d0b08', '#4a3510', '#d9a227'], sun: ['#ffe9a8', 1180, 260, 76], hills: ['#9a721c', '#4f3a12', '#231b0b'], land: 'dunes', stars: true },
  bubblegum: { name: 'Bubblegum', tint: '#ff7ab8', deep: '#7d2a72', bar: '#ffb3d9', onbar: '#3a1230', panel: { bg: '#fff3f8', ink: '#3a1230', dim: '#7d4468', line: '#f0c2d8', soft: '#ffe0ee' }, sky: ['#a98bff', '#ff9ccb', '#ffd3e6'], sun: ['#ffffff', 1200, 260, 74], hills: ['#ffb0d2', '#e57fbd', '#b957a6'], land: 'hills', clouds: '#ffffff' }
};
// Chess pieces as big shapes, standing on y = 0 and about 100 high.
const PIECE = {
  p: 'M-26 0Q-26-12-16-16Q-8-34-9-46H-17V-54H-9A19 19 0 1 1 9-54H17V-46H9Q8-34 16-16Q26-12 26 0Z',
  r: 'M-32 0V-14L-22-20V-66L-31-74V-100H-17V-88H-8V-100H8V-88H17V-100H31V-74L22-66V-20L32-14V0Z',
  n: 'M-32 0V-13Q-20-16-20-30Q-22-46-4-58Q-16-54-28-46L-38-58Q-30-82-12-94L-8-108L4-97Q36-86 34-44Q33-24 28-13L34-10V0Z',
  b: 'M-28 0V-10Q-14-12-12-26H-18V-34H-12Q-24-56-3-88A7 7 0 1 1 3-88Q24-56 12-34H18V-26H12Q14-12 28-10V0Z',
  q: 'M-30 0V-12L-20-20L-34-78L-16-50L-14-92L0-54L14-92L16-50L34-78L20-20L30-12V0Z',
  k: 'M-30 0V-12L-18-20Q-11-45-13-60H-20V-67H-17L-27-93Q-14-103-4-103V-107H-10V-114H-4V-121H4V-114H10V-107H4V-103Q14-103 27-93L17-67H20V-60H13Q11-45 18-20L30-12V0Z'
};
const LAND = {
  waves: ['M0 640Q200 610 400 640T800 640T1200 640T1600 640V900H0Z', 'M0 730Q160 696 320 730T640 730T960 730T1280 730T1600 730V900H0Z', 'M0 815Q200 770 400 815T800 815T1200 815T1600 815V900H0Z'],
  dunes: ['M0 640Q300 520 700 640Q1100 730 1600 560V900H0Z', 'M0 700Q500 800 900 690Q1250 600 1600 710V900H0Z', 'M0 830Q400 730 820 810Q1240 880 1600 770V900H0Z'],
  hills: ['M0 620Q220 500 470 610Q720 700 960 580Q1260 460 1600 610V900H0Z', 'M0 730Q300 610 640 720Q1000 820 1240 700Q1430 620 1600 700V900H0Z', 'M0 800Q360 740 760 820Q1180 880 1600 780V900H0Z'],
  peaks: ['M0 680L190 470L330 600L560 360L800 620L960 500L1200 330L1420 560L1600 440V900H0Z', 'M0 760Q300 640 660 750Q1020 830 1280 710Q1450 650 1600 720V900H0Z', 'M0 830Q360 760 760 830Q1180 890 1600 800V900H0Z'], none: []
};
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
// Your own colour becomes a calm scene of its own.
export const ownTheme = c => ({ name: 'My colour', tint: c, deep: mix(c, '#0a0f1c', .62), sky: [mix(c, '#101828', .12), mix(c, '#ffffff', .3), mix(c, '#ffffff', .72)], sun: ['#ffffff', 1180, 260, 80], hills: [mix(c, '#ffffff', .25), mix(c, '#101828', .1), mix(c, '#101828', .35)], land: 'hills', clouds: '#ffffff' });
const stand = (t, x, y, s, base, light, shade) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="${PIECE[t]}" fill="${base}"/><clipPath id="c${t}${x}"><path d="${PIECE[t]}"/></clipPath><g clip-path="url(#c${t}${x})"><path d="M6-120H60V10H6Q16-50 6-120Z" fill="${light}"/><path d="M-60-120H-14Q-24-50-16 10H-60Z" fill="${shade}"/></g></g>`;
// narrow brings everything closer to the middle, for a phone held upright.
export function scene(t, narrow) {
  const near = x => narrow ? Math.round(800 + (x - 800) * .27) : x, small = narrow ? .62 : 1;
  const [a, b, c] = t.sky, L = LAND[t.land], [h1, h2, h3] = t.hills, cloud = (x, y, s, o) => `<path transform="translate(${near(x)} ${y}) scale(${s * small})" d="M-92 24Q-104-6-70-10Q-62-42-28-36Q-6-62 24-42Q50-54 62-24Q100-22 92 24Z" fill="${t.clouds}" opacity="${o}"/>`, rand = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, dots = (n, f) => [...Array(n)].map((_, i) => f(Math.round(rand(i) * 1600), Math.round(rand(i + 500) * 560), i)).join('');
  const men = (l, base, seat) => l.map(([k, x, y, s]) => [k, near(x), y, s * small]).map(([k, x, y, s]) => (seat || '') && `<ellipse cx="${x}" cy="${y}" rx="${34 * s}" ry="${5 * s}" fill="${seat}" opacity=".45"/>` + stand(k, x, y + 1, s, base, mix(base, '#ffffff', .2), mix(base, '#101828', .14))).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset=".78" stop-color="${c}"/></linearGradient></defs><rect width="1600" height="900" fill="url(#s)"/>
${t.stars ? dots(70, (x, y, i) => `<circle cx="${x}" cy="${y}" r="${1.2 + i % 3}" fill="#fff" opacity="${.45 + i % 4 * .15}"/>`) : ''}${t.sun ? `<circle cx="${near(t.sun[1])}" cy="${t.sun[2]}" r="${t.sun[3] * 1.7 * small}" fill="${t.sun[0]}" opacity=".22"/><circle cx="${near(t.sun[1])}" cy="${t.sun[2]}" r="${t.sun[3] * small}" fill="${t.sun[0]}"/>` : ''}
${t.clouds ? cloud(260, 170, 1.3, .55) + cloud(980, 120, 1, .5) + cloud(1390, 250, 1.4, .5) + cloud(620, 280, .9, .4) : ''}${L[0] ? `<path d="${L[0]}" fill="${h1}"/>${men([['r', 330, 646, 1.5], ['b', 900, 640, 1.3], ['p', 1040, 636, 1]], mix(h1, h2, .45), h2)}<path d="${L[1]}" fill="${h2}"/>` : ''}
${t.trees ? [90, 200, 520, 700, 1000, 1330, 1540].map((x, i) => `<g transform="translate(${x} ${754 + i % 3 * 8}) scale(${1 + i % 3 * .25})"><path d="M0-96L30-40H18L40 0H-40L-18-40H-30Z" fill="${t.trees}"/><path d="M0-96L30-40H18L40 0H6Z" fill="${mix(t.trees, '#ffffff', .12)}"/></g>`).join('') : ''}${L[1] ? men([['n', 150, 800, 2.5], ['k', 1430, 792, 2.6], ['p', 1240, 806, 1.7]], mix(h2, h3, .75), h3) + `<path d="${L[2]}" fill="${h3}"/>` : ''}
${t.land === 'waves' ? '<g stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".35" fill="none"><path d="M240 700q30-12 60 0t60 0M760 690q30-12 60 0t60 0M1080 770q36-14 72 0t72 0M430 790q36-14 72 0t72 0M700 860q36-14 72 0t72 0"/></g>' : ''}${t.flakes ? dots(60, (x, y, i) => `<circle cx="${x}" cy="${y * 1.5}" r="${2 + i % 3 * 1.6}" fill="#fff" opacity=".85"/>`) : ''}</svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
export const themeOf = v => THEMES[v] || (/^#[0-9a-f]{6}$/i.test(v) ? ownTheme(v) : THEMES.sunset);
const upright = matchMedia('(max-aspect-ratio: 4/5)'); let now = '';
upright.addEventListener('change', () => { const v = now; now = ''; setTheme(v); });
export function setTheme(v) {
  if (v === now) return; now = v; const t = themeOf(v), r = document.documentElement.style;
  r.setProperty('--tint', t.tint); r.setProperty('--field', t.deep); r.setProperty('--ground', t.hills[2] || t.deep); r.setProperty('--scene', `url("${scene(t, upright.matches)}")`); document.documentElement.dataset.theme = t.dark ? 'dark' : 'light'; if (!t.dark && !t.panel) delete document.documentElement.dataset.theme;
  r.setProperty('--bar', t.bar || t.deep); r.setProperty('--onbar', t.onbar || '#fff'); r.setProperty('--pill', t.bar ? t.onbar : '#ffcb3d'); r.setProperty('--onpill', t.bar ? '#fff' : '#17202b');
  for (const k of ['bg', 'ink', 'dim', 'line', 'soft']) t.panel ? r.setProperty('--' + k, t.panel[k]) : r.removeProperty('--' + k);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.bar || t.deep);
}
