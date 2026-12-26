// How the pieces look on this screen: the classic set, or a cat for each type of piece.
import CLASSIC from './pieces.js';
// One cat per type, told apart by hat and markings. White's cats are pale with a dark outline, Black's are dark with a pale one.
function catPiece(side, t) {
  const w = side === 'w', line = w ? '#1b1f2e' : '#f3eee4', fur = w ? '#fdf8ee' : '#2b2f3d', mark = w ? '#e7c79a' : '#565d74', eye = w ? '#1b1f2e' : '#ffd84a', gold = '#ffcb3d', L = `stroke="${line}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"`;
  const hat = {
    p: '',
    n: `<path d="M22 46Q18 14 50 12Q82 14 78 46L66 40Q50 34 34 40Z" fill="#9fb0c9" ${L}/><path d="M50 12V38" ${L}/><path d="M50 13Q58 0 78 6Q70 16 54 16Z" fill="#d9232c" ${L}/>`,
    b: `<path d="M34 38Q26 20 50 3Q74 20 66 38Z" fill="#8a5cc7" ${L}/><path d="M50 13V31M42 21H58" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`,
    r: `<path d="M27 38V9H38V17H45V9H55V17H62V9H73V38Z" fill="#b9836a" ${L}/><path d="M28 27H72" stroke="${line}" stroke-width="2.5"/>`,
    q: `<path d="M25 38L18 12L35 25L50 5L65 25L82 12L75 38Z" fill="${gold}" ${L}/><circle cx="50" cy="30" r="4" fill="#d9232c"/><circle cx="35" cy="32" r="3" fill="#3b82d9"/><circle cx="65" cy="32" r="3" fill="#3b82d9"/>`,
    k: `<path d="M27 38V20Q38 14 50 22Q62 14 73 20V38Z" fill="${gold}" ${L}/><path d="M50 20V2M42 9H58" stroke="${line}" stroke-width="8" stroke-linecap="round"/><path d="M50 20V2M42 9H58" stroke="${gold}" stroke-width="3.5" stroke-linecap="round"/><path d="M28 31H72" stroke="#d9232c" stroke-width="5"/>`
  }[t];
  const marks = {
    p: '', n: `<path d="M18 66L28 68M19 76L29 75M82 66L72 68M81 76L71 75" stroke="${mark}" stroke-width="5" stroke-linecap="round"/>`, b: `<path d="M50 40Q44 58 40 70H60Q56 58 50 40Z" fill="${mark}"/>`,
    r: `<path d="M52 40H74Q84 50 82 66Q66 72 56 60Z" fill="${mark}"/>`, q: `<circle cx="27" cy="72" r="6" fill="#f29aa5" opacity=".8"/><circle cx="73" cy="72" r="6" fill="#f29aa5" opacity=".8"/>`, k: `<path d="M20 74Q50 60 80 74Q76 93 50 94Q24 93 20 74Z" fill="${mark}"/>`
  }[t];
  const head = `<path d="M15 60L15 24L36 38H64L85 24L85 60Q88 94 50 95Q12 94 15 60Z" fill="${fur}" ${L}/><path d="M22 45L22 35L31 41ZM78 45L78 35L69 41Z" fill="#f2a7a7"/>${marks}
<ellipse cx="35" cy="61" rx="5" ry="7" fill="${eye}"/><ellipse cx="65" cy="61" rx="5" ry="7" fill="${eye}"/>${w ? '<circle cx="37" cy="58" r="1.8" fill="#fff"/><circle cx="67" cy="58" r="1.8" fill="#fff"/>' : '<ellipse cx="35" cy="61" rx="1.7" ry="5.5" fill="#1b1f2e"/><ellipse cx="65" cy="61" rx="1.7" ry="5.5" fill="#1b1f2e"/>'}
<path d="M45 72H55L50 77Z" fill="#e8747c"/><path d="M39 80Q45 87 50 80Q55 87 61 80" fill="none" stroke="${line}" stroke-width="3" stroke-linecap="round"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${t === 'p' ? `<g transform="translate(14 22) scale(.72)">${head}</g>` : `<g transform="translate(5 5) scale(.9)">${head}${hat}</g>`}</svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
const CATS = {}; for (const s of 'wb') for (const t of 'pnbrqk') CATS[s + t] = catPiece(s, t);
export const SETS = { classic: ['Classic', CLASSIC], cats: ['Cats', CATS] };
let set = CLASSIC; const watch = new Set();
export const piece = p => set[p];
export const onPieces = f => watch.add(f);
export function setPieces(name) { set = (SETS[name] || SETS.classic)[1]; for (const f of watch) f(); }

// Board colours: [name, light squares, dark squares]
export const BOARDS = { blue: ['Blue', '#e4e9f7', '#6b83c6'], green: ['Green', '#eeeed2', '#6f944f'], wood: ['Wood', '#f0d9b5', '#b58863'], sea: ['Sea', '#dceffb', '#4f9fc4'], pink: ['Pink', '#ffe6ee', '#e07f9f'], purple: ['Purple', '#ece5f7', '#8c6cc0'], grey: ['Grey', '#e6e6e6', '#8a8f98'] };
const HEX = /^#[0-9a-f]{6}$/i;
// v: a name from BOARDS, or the player's own "#light,#dark".
export const boardColours = v => { const own = String(v || '').split(','); return own.length === 2 && own.every(c => HEX.test(c)) ? own : (BOARDS[v] || BOARDS.blue).slice(1); };
export function setBoard(v) { const [l, d] = boardColours(v), s = document.documentElement.style; s.setProperty('--lt', l); s.setProperty('--dk', d); }
