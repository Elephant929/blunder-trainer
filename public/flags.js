// A small flag for each character, drawn here because Windows shows flag emoji as letters.
const r = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const down = (...c) => c.map((k, i) => r(0, i * 40 / c.length, 60, 40 / c.length + .5, k)).join(''), across = (...c) => c.map((k, i) => r(i * 60 / c.length, 0, 60 / c.length + .5, 40, k)).join('');
const star = (x, y, s, c, turn = 0) => `<path transform="translate(${x} ${y}) rotate(${turn}) scale(${s})" d="M0-10L2.4-3.2L9.5-3.1L3.8 1.2L5.9 8.1L0 4L-5.900 8.100L-3.800 1.200L-9.500-3.100L-2.400-3.200Z" fill="${c}"/>`;
const FLAGS = {
  Lithuania: down('#fdb913', '#006a44', '#c1272d'), Russia: down('#fff', '#0039a6', '#d52b1e'),
  Thailand: r(0, 0, 60, 40, '#a51931') + r(0, 6.7, 60, 26.6, '#f4f5f8') + r(0, 13.3, 60, 13.4, '#2d2a4a'),
  'United Kingdom': r(0, 0, 60, 40, '#012169') + '<path d="M0 0L60 40M60 0L0 40" stroke="#fff" stroke-width="8"/><path d="M0 0L60 40M60 0L0 40" stroke="#c8102e" stroke-width="3"/><path d="M30 0V40M0 20H60" stroke="#fff" stroke-width="13"/><path d="M30 0V40M0 20H60" stroke="#c8102e" stroke-width="8"/>',
  'Hong Kong': r(0, 0, 60, 40, '#de2910') + [0, 72, 144, 216, 288].map(a => `<path transform="translate(30 20) rotate(${a})" d="M0-1C-8-5-6-14 2-15C-1-11 6-8 0-1Z" fill="#fff"/>`).join(''),
  Greece: r(0, 0, 60, 40, '#fff') + [0, 2, 4, 6, 8].map(i => r(0, i * 4.44, 60, 4.5, '#0d5eaf')).join('') + r(0, 0, 22.2, 22.2, '#0d5eaf') + '<path d="M11.100 0V22.200M0 11.100H22.200" stroke="#fff" stroke-width="4.400"/>',
  Germany: down('#111', '#dd0000', '#ffce00'), Switzerland: r(0, 0, 60, 40, '#da291c') + r(26, 8, 8, 24, '#fff') + r(18, 16, 24, 8, '#fff'),
  Netherlands: down('#ae1c28', '#fff', '#21468b'), Belgium: across('#111', '#fdda24', '#ef3340'), Colombia: r(0, 0, 60, 20, '#fcd116') + r(0, 20, 60, 10, '#003893') + r(0, 30, 60, 10, '#ce1126'),
  Jamaica: r(0, 0, 60, 40, '#009b3a') + '<path d="M0 0L30 20L0 40ZM60 0L30 20L60 40Z" fill="#111"/><path d="M0 0L60 40M60 0L0 40" stroke="#fed100" stroke-width="7"/>',
  Brazil: r(0, 0, 60, 40, '#009739') + '<path d="M30 4L55 20L30 36L5 20Z" fill="#fedd00"/><circle cx="30" cy="20" r="8.500" fill="#012169"/><path d="M22 18Q31 16 38 23" fill="none" stroke="#fff" stroke-width="1.800"/>',
  Ireland: across('#169b62', '#fff', '#ff883e'), Japan: r(0, 0, 60, 40, '#fff') + '<circle cx="30" cy="20" r="12" fill="#bc002d"/>', Italy: across('#009246', '#fff', '#ce2b37'),
  Nigeria: across('#008751', '#fff', '#008751'), Sweden: r(0, 0, 60, 40, '#006aa7') + r(16, 0, 8, 40, '#fecc00') + r(0, 16, 60, 8, '#fecc00'), Vietnam: r(0, 0, 60, 40, '#da251d') + star(30, 20.5, 1.25, '#ff0')
};
const FROM = {
  kamilla: 'Russia', chloe: 'Thailand', badminton: 'Thailand', chin: 'Hong Kong', ginger1: 'United Kingdom', ginger: 'United Kingdom', maisey1: 'United Kingdom', maisey: 'United Kingdom', uncle1: 'Lithuania', uncle2: 'Lithuania', ged: 'Lithuania',
  olive: 'Greece', rufus: 'Germany', mittens: 'Switzerland', pip: 'Netherlands', nora: 'Jamaica', bram: 'Belgium', rosa: 'Colombia',
  lola: 'Brazil', finn: 'Ireland', yuki: 'Japan', marco: 'Italy', amara: 'Nigeria', sven: 'Sweden', linh: 'Vietnam'
};
export const flag = id => FROM[id] ? `<img class="flag" alt="${FROM[id]}" title="${FROM[id]}" src="data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40">${FLAGS[FROM[id]]}</svg>`)}">` : '';
