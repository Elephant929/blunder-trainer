// The human characters, drawn in code like the cats. hair: [behind the head, in front of it].
const HAIR = {
  long: ['M18 92Q12 50 20 32Q28 6 50 7Q72 6 80 32Q88 50 82 92Q72 88 71 60H29Q28 88 18 92Z', 'M24 46Q24 17 50 15Q76 17 76 46Q72 32 58 25Q46 38 28 38Q26 41 24 46Z'],
  tail: ['M66 20Q92 14 93 42Q94 62 84 74Q80 60 80 48Q78 34 66 30Z', 'M24 46Q22 13 50 12Q78 13 76 46Q74 30 62 24Q42 34 28 34Q25 39 24 46Z'],
  short: ['', 'M24 45Q20 26 30 18Q42 8 60 12Q78 15 77 34Q77 40 76 45Q74 36 70 30Q56 32 44 26Q34 28 29 34Q26 38 24 45Z'],
  tuft: ['', 'M24 44Q21 18 44 14Q43 7 49 4Q50 9 55 6Q54 10 58 13Q79 18 76 44Q73 33 67 29L60 33L54 27L46 33L40 27L31 32Q26 36 24 44Z'],
  bob: ['M18 66Q14 40 22 26Q32 7 50 7Q68 7 78 26Q86 40 82 66Q78 72 71 68V46H29V68Q22 72 18 66Z', 'M25 44Q25 17 50 15Q75 17 75 44Q74 34 71 32H29Q26 34 25 44Z'],
  curly: ['M20 62Q9 55 15 45Q8 34 19 28Q19 14 33 15Q40 4 52 9Q66 4 71 16Q84 17 82 30Q92 37 85 47Q91 57 80 63Q74 66 72 58H28Q26 66 20 62Z', 'M24 45Q22 34 29 31Q28 22 38 24Q43 16 51 21Q59 15 64 23Q74 22 72 31Q79 35 76 45Q73 37 68 36Q62 39 58 34Q51 39 45 34Q39 39 34 36Q27 37 24 45Z']
};
const LOOKS = {
  kamilla: { skin: '#fbd9bf', hair: 'long', tint: '#f6cf65', eye: '#3f8fd0', top: '#e86f9a', brow: '#c99a35', cheeks: true },
  chloe: { skin: '#f3c6a5', hair: 'tail', tint: '#5b3a29', eye: '#6b4a2f', top: '#3bb3a3', brow: '#43291c', cheeks: true },
  badminton: { skin: '#f3c6a5', hair: 'tail', tint: '#5b3a29', eye: '#6b4a2f', top: '#f7f8fc', brow: '#43291c', cheeks: true, sport: true },
  chin: { skin: '#eec39a', hair: 'short', tint: '#25262d', eye: '#3a2a20', top: '#4c5a70', brow: '#25262d', grey: true, age: true },
  pip: { skin: '#f7cfae', hair: 'tuft', tint: '#c8612c', eye: '#4c9a5b', top: '#7ac143', brow: '#9c4519', freckles: true },
  nora: { skin: '#8d5a3a', hair: 'curly', tint: '#2a1c18', eye: '#3a2418', top: '#f0a63a', brow: '#2a1c18' },
  bram: { skin: '#f0c4a0', hair: 'short', tint: '#7a5232', eye: '#4a6d8c', top: '#6a4c93', brow: '#5c3b22', beard: true },
  lola: { skin: '#b97a50', hair: 'curly', tint: '#4a2a1a', eye: '#4a2f20', top: '#ffd23d', brow: '#3a2015', cheeks: true, rings: true },
  finn: { skin: '#fbdcc6', hair: 'short', tint: '#b8522a', eye: '#4c9a5b', top: '#2f8f5b', brow: '#8a3a1a', freckles: true },
  yuki: { skin: '#f6d3b3', hair: 'bob', tint: '#20222b', eye: '#3a2a20', top: '#f2f4fa', brow: '#20222b', cheeks: true },
  marco: { skin: '#e2ad83', hair: 'tuft', tint: '#2f221d', eye: '#5a3d28', top: '#2f6fd0', brow: '#2f221d', beard: true },
  amara: { skin: '#6f4429', hair: 'long', tint: '#1d1615', eye: '#2a1a12', top: '#19a05f', brow: '#1d1615', rings: true },
  sven: { skin: '#fbdcc6', hair: 'short', tint: '#e8c46a', eye: '#4a86c0', top: '#2b4a7a', brow: '#b48a38', beard: true },
  linh: { skin: '#edc29a', hair: 'tail', tint: '#1f1d26', eye: '#3a2a20', top: '#d8323c', brow: '#1f1d26' },
  rosa: { skin: '#d69c73', hair: 'bob', tint: '#3a2320', eye: '#4a2f20', top: '#c23b4b', brow: '#3a2320', rings: true }
};
export function person(name, evil) {
  const p = LOOKS[name], line = '#1b1f2e', L = `stroke="${line}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"`, [behind, front] = HAIR[p.hair];
  const eye = x => `<ellipse cx="${x}" cy="49" rx="5.6" ry="${evil ? 5 : 6.4}" fill="#fff" stroke="${line}" stroke-width="1.8"/><circle cx="${x}" cy="49.500" r="3.500" fill="${evil ? '#d8323c' : p.eye}"/><circle cx="${x}" cy="49.500" r="1.7" fill="${line}"/><circle cx="${x + 1.4}" cy="47.700" r="1.100" fill="#fff"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${behind ? `<path d="${behind}" fill="${p.tint}" ${L}/>` : ''}
<path d="M14 99Q17 82 39 81H61Q83 82 86 99Z" fill="${p.top}" ${L}/><path d="M41 72H59V83Q50 91 41 83Z" fill="${p.skin}" ${L}/>
<ellipse cx="24" cy="51" rx="5" ry="7" fill="${p.skin}" ${L}/><ellipse cx="76" cy="51" rx="5" ry="7" fill="${p.skin}" ${L}/>${p.rings ? '<circle cx="23" cy="61" r="3" fill="#ffcb3d"/><circle cx="77" cy="61" r="3" fill="#ffcb3d"/>' : ''}
<path d="M26 40Q26 15 50 15Q74 15 74 40V53Q73 78 50 79Q27 78 26 53Z" fill="${p.skin}" ${L}/>
${p.beard ? `<path d="M26 52Q30 62 38 61Q50 55 62 61Q70 62 74 52V56Q72 80 50 81Q28 80 26 56Z" fill="${p.tint}" ${L}/><path d="M42 67Q50 73 58 67Z" fill="#fff"/>` : ''}
${p.cheeks ? '<circle cx="34" cy="60" r="4.500" fill="#f08a8a" opacity=".45"/><circle cx="66" cy="60" r="4.500" fill="#f08a8a" opacity=".45"/>' : ''}${p.freckles ? '<g fill="#c9814f"><circle cx="33" cy="58" r="1.200"/><circle cx="37" cy="60" r="1.200"/><circle cx="35" cy="62" r="1.200"/><circle cx="67" cy="58" r="1.200"/><circle cx="63" cy="60" r="1.200"/><circle cx="65" cy="62" r="1.200"/></g>' : ''}
${p.age ? '<path d="M37 62Q35 66 37 70M63 62Q65 66 63 70M42 31Q50 29 58 31" fill="none" stroke="#b98a63" stroke-width="1.800" stroke-linecap="round"/>' : ''}
<path d="${front}" fill="${p.tint}" ${L}/>${p.grey ? '<path d="M25 43Q25 36 29 33M27 45Q27 39 31 35M75 43Q75 36 71 33M73 45Q73 39 70 35" fill="none" stroke="#a9adb8" stroke-width="2" stroke-linecap="round"/>' : ''}
${eye(39)}${eye(61)}<path d="${evil ? 'M31 38L46 43M69 38L54 43' : 'M33 40Q39 36.500 45 39.500M67 40Q61 36.500 55 39.500'}" fill="none" stroke="${p.brow}" stroke-width="${evil ? 3.6 : 2.8}" stroke-linecap="round"/>
<path d="M50 52Q53 58 49 59" fill="none" stroke="${line}" stroke-width="1.800" stroke-linecap="round"/>${p.beard && !evil ? '' : `<path d="${evil ? 'M41 70Q50 63 59 70' : 'M41 66Q50 74 59 66'}" fill="none" ${L}/>`}
${p.sport ? `<path d="M25 33Q50 21 75 33L76 40Q50 28 24 40Z" fill="#ffcb3d" ${L}/><path d="M73 99L80 85" stroke="#7a4a2b" stroke-width="5" stroke-linecap="round"/><ellipse cx="85" cy="72" rx="10" ry="13" transform="rotate(28 85 72)" fill="#ffffffd9" stroke="#d8323c" stroke-width="3.500"/><path d="M80 63L88 82M86 61L92 76M77 72L93 67M78 79L93 74" stroke="#8b93a7" stroke-width="1.200"/>` : ''}</svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
