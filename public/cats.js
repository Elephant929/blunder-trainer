// Cat faces for the bots, drawn in code so they add almost nothing to the page.
const COATS = {
  kamilla: { fur: '#fbf7f0', dark: '#e2d6c6', ear: '#f5b5b5', eye: '#4aa3df', muzzle: '#fff' },
  chloe: { fur: '#454b5c', dark: '#2f3442', ear: '#e79a9a', eye: '#8fd14f', muzzle: '#fff', blaze: true },
  ginger: { fur: '#f2923c', dark: '#c9651a', ear: '#f9c3a0', eye: '#5fae3b', muzzle: '#fff1df', stripes: true },
  maisey: { fur: '#a9a39b', dark: '#6f6962', ear: '#eab3a8', eye: '#e8b93a', muzzle: '#f4f0ea', stripes: true },
  chin: { fur: '#7b8794', dark: '#57616d', ear: '#e8a9a4', eye: '#f0a63a', muzzle: '#fff', chin: true },
  mittens: { fur: '#fff6f0', dark: '#e9cfc6', ear: '#f7a9b8', eye: '#9b7fe0', muzzle: '#fff', paws: '#f28ba5' },
  badminton: { fur: '#454b5c', dark: '#2f3442', ear: '#e79a9a', eye: '#8fd14f', muzzle: '#fff', blaze: true, sport: true },
  olive: { fur: '#efe3cd', dark: '#6b4f3f', ear: '#6b4f3f', eye: '#5b9bd5', muzzle: '#8a6a56' },
  rufus: { fur: '#9c5a3c', dark: '#6e3a24', ear: '#e2a48e', eye: '#7fb069', muzzle: '#f6dfc8', stripes: true }
};
// Relaxed Uncle wears sunglasses, Uncle Ged reading glasses.
export function uncle(kind, evil) {
  const L = 'stroke="#1b1f2e" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"', cool = kind === 'relaxed';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M12 98Q16 80 38 80H62Q84 80 88 98Z" fill="${cool ? '#3bb3a3' : '#2c418f'}" ${L}/><path d="M40 70H60V84Q50 92 40 84Z" fill="#e5b08c" ${L}/>
<ellipse cx="23" cy="48" rx="6" ry="8" fill="#f2c3a0" ${L}/><ellipse cx="77" cy="48" rx="6" ry="8" fill="#f2c3a0" ${L}/><path d="M25 38Q25 12 50 12Q75 12 75 38V52Q75 78 50 78Q25 78 25 52Z" fill="#f2c3a0" ${L}/>
<path d="M24 42Q20 10 50 8Q80 10 76 42Q72 26 60 25Q44 28 36 24Q27 28 24 42Z" fill="#8a7a6c" ${L}/>
${cool ? `<path d="M29 41H48Q48 55 38 55Q29 54 29 41ZM52 41H71Q71 54 62 55Q52 55 52 41ZM48 43H52" fill="#1b1f2e" ${L}/><path d="M33 45L38 45M56 45L61 45" stroke="#fff" stroke-width="2" stroke-linecap="round"/>` : `<circle cx="38" cy="47" r="2.8" fill="#1b1f2e"/><circle cx="62" cy="47" r="2.8" fill="#1b1f2e"/><g fill="none" ${L}><circle cx="38" cy="47" r="9"/><circle cx="62" cy="47" r="9"/><path d="M47 47H53M31 34Q37 31 43 34M57 34Q63 31 69 34"/></g>`}
${evil ? `<path d="M28 31L45 39M72 31L55 39" stroke="#1b1f2e" stroke-width="5" stroke-linecap="round"/>` : ''}<path d="M50 50Q55 58 49 59" fill="none" ${L}/><path d="M${evil ? '39 70Q50 60 61 70' : cool ? '39 65Q50 76 61 65Z' : '41 66Q50 72 59 66'}" fill="${cool && !evil ? '#fff' : 'none'}" ${L}/></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
export function cat(name, evil) {
  const c = COATS[name], line = '#1b1f2e', L = `stroke="${line}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"`;
  const eye = x => evil
    ? `<path d="M${x < 50 ? '23 42L45 52Q42 63 33 62Q24 59 23 42' : '77 42L55 52Q58 63 67 62Q76 59 77 42'}Z" fill="#ffe14a" ${L}/><ellipse cx="${x}" cy="55" rx="2.4" ry="6" fill="${line}"/>`
    : `<ellipse cx="${x}" cy="54" rx="8.5" ry="9.5" fill="${c.eye}" ${L}/><ellipse cx="${x}" cy="54" rx="4" ry="7" fill="${line}"/><circle cx="${x + 2.5}" cy="50" r="2.4" fill="#fff"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<path d="M14 50L16 10L42 26H58L84 10L86 50Q92 90 50 92Q8 90 14 50Z" fill="${c.fur}" ${L}/><path d="M21 34L22 19L34 28Z M79 34L78 19L66 28Z" fill="${c.ear}"/>
${c.blaze ? '<path d="M50 28Q45 50 38 66H62Q55 50 50 28Z" fill="#fff"/>' : ''}${c.stripes ? `<path d="M50 27V40M40 28L42 37M60 28L58 37M15 62L25 64M16 73L26 72M85 62L75 64M84 73L74 72" stroke="${c.dark}" stroke-width="4.5" stroke-linecap="round" fill="none"/>` : ''}
<ellipse cx="50" cy="75" rx="18" ry="12.5" fill="${c.muzzle}"/>${c.chin ? `<path d="M36 80Q36 97 50 97Q64 97 64 80Q57 88 50 82Q43 88 36 80Z" fill="#fff" ${L}/>` : ''}${eye(34)}${eye(66)}
<path d="M44.500 66H55.500L50 72Z" fill="#e8747c" ${L}/><path d="${evil ? 'M33 73Q41 82 50 77Q59 82 67 73' : 'M38 76Q44 83 50 76Q56 83 62 76'}M50 72V77" fill="none" ${L}/>
${evil ? `<path d="M40 79L43 87L46 79ZM54 79L57 87L60 79Z" fill="#fff" ${L.replace('2.5', '1.8')}/>` : ''}<path d="M28 74L7 70M28 79L9 83M72 74L93 70M72 79L91 83" stroke="${line}" stroke-width="1.8" stroke-linecap="round"/>
${c.paws ? `<path d="M12 99Q8 80 20 79Q26 79 27 85Q34 84 33 99ZM88 99Q92 80 80 79Q74 79 73 85Q66 84 67 99Z" fill="${c.paws}" ${L}/>` : ''}${c.sport ? `<path d="M16 39Q50 24 84 39L85 47Q50 32 15 47Z" fill="#ffcb3d" ${L}/><path d="M71 99L79 84" stroke="#7a4a2b" stroke-width="5" stroke-linecap="round"/><ellipse cx="85" cy="72" rx="10" ry="13" transform="rotate(28 85 72)" fill="#ffffffd9" stroke="#d8323c" stroke-width="3.5"/><path d="M80 63L88 82M86 61L92 76M77 72L93 67M78 79L93 74" stroke="#8b93a7" stroke-width="1.2"/>` : ''}</svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
