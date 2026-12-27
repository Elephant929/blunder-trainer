// The first page: everything you can do, on big colourful tiles, with some of the characters looking on.
import { BOTS, as } from './bots.js';
export function initHome(app) {
  const { esc, el } = app, bots = BOTS.filter(b => !b.retired && !b.coach), coaches = BOTS.filter(b => b.style), any = l => l[Math.floor(Math.random() * l.length)], by = id => BOTS.find(b => b.id === id);
  // New faces on every visit, but the same ones while the page redraws.
  const coach = any(coaches), cast = ['kamilla', 'ginger1', 'uncle2', 'chin', 'maisey1', 'chloe'].map(by), foe = any(bots.filter(b => !cast.includes(b))), rival = any(bots.filter(b => b !== foe)); let was = '';
  const tile = (cls, act, t, small, art = '', tag = '') => `<button class="tile ${cls}" data-h="${act}"><span><b>${t}</b><small>${small}</small></span>${art && `<span class="art">${art}</span>`}${tag && `<i>${tag}</i>`}</button>`, icon = id => document.querySelector(`#n-${id} svg`).outerHTML;
  function draw() {
    const f = app.fun(), n = f.stars.length, due = app.due(), old = app.unfinished(), s = old && as(old.bot, old.evil), g = app.games();
    const h = `<div class="hero"><div class="cast" aria-hidden="true">${cast.map(b => app.face(b, 1)).join('')}</div><h2>${app.player() ? `Ready, ${esc(app.player())}?` : 'Ready to play?'}</h2>${app.me()}</div>
<div class="tiles">${s ? tile('go wide', 'resume', `Carry on against ${esc(s.name)}`, 'Your last game is waiting', app.face(s, 1)) : ''}
${tile('t1', 'play', 'Play a bot', `${bots.length} to beat, from easy to strong`, app.face(foe, 1))}${tile('t2', 'coach', 'Play a coach', `${esc(coach.name)} is waiting. Or pick your own`, app.face(coach, 1))}${tile('t3', 'online', 'Play online', 'Real people: Blitz, Rapid or Daily', icon('online'), app.turns() ? 'Your turn!' : esc(app.tag()))}
${tile('t4', 'daily', n >= f.of ? 'Today’s five: done!' : 'Today’s five puzzles', n >= f.of ? 'New ones tomorrow' : n ? `${n} of ${f.of} done` : 'Quick and fun, new every day', icon('deck'), f.streak ? `${f.streak} day streak` : '')}
${tile('t5', 'deck', 'More puzzles', 'Endless, a rush, or from your games', icon('open').replace(/<path[^>]*>/, '<path d="M13.500 1.500 4 13.500h6L8.500 22.500 19.500 9.500h-6.500Z"/>'))}${tile('t6', 'train', 'Fix my blunders', due ? `${due} waiting for you` : app.cards() ? 'All caught up for now' : 'Turn your mistakes into puzzles', icon('train'))}
${tile('t7', 'open', 'Learn an opening', 'Gambits, traps and silly ones', icon('open'))}${tile('t8', 'watch', 'Watch a match', 'Any two characters', app.face(foe, 1) + app.face(rival, 1))}${tile('t9', 'replay', 'Replay my games', 'Play a past game again', icon('play'))}${tile('t10', 'add', 'My games', g ? `${g.toLocaleString()} to go through with a coach` : 'Get them from Chess.com', icon('add'))}</div>
<p class="look"><button data-h="look">Change the background</button> <button data-h="music">Music: ${app.music() ? 'on' : 'off'}</button></p>`;
    if (h !== was) { was = h; el.innerHTML = h; }
  }
  el.addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (!b) return; const k = b.dataset.h; if (k === 'daily' && app.fun().stars.length >= app.fun().of) return app.go('deck'); k === 'resume' ? app.act.resume(app.unfinished().id) : app.act[k] ? app.act[k]() : app.go(k); });
  return { draw };
}
