// Porchlight Birds — global reactions to engine events on any screen. Owned by the porch part.
// install(ctx) is called once at startup by main.js. It shows friendly toasts for the important
// moments (throttled, de-duplicated, never a flood) and the "While you were away" scrapbook page.
import * as E from '../engine.js';
import { BIRD_BY_ID, REGIONS } from '../data/birds.js';
import { birdSVG } from '../art/bird.js';
import { openSheet, esc, fmtNum, fmtDuration } from '../ui.js';
import { ICONS } from '../art/icons.js';
import { starsHTML } from './porch.js';

const birdName = id => (BIRD_BY_ID[id] && BIRD_BY_ID[id].name) || 'a bird';
const regionName = id => (REGIONS.find(r => r.id === id) || {}).name || 'far away';
const currentScreen = () => (document.getElementById('screen') || {}).dataset?.screen || '';
const priceText = (p = {}) => [p.coins && `${fmtNum(p.coins)} coins`, p.trinkets && `${p.trinkets} trinkets`, p.feathers && `${p.feathers} feather${p.feathers > 1 ? 's' : ''}`].filter(Boolean).join(', ');
const overlayBusy =() => { const o = document.getElementById('overlay'); return !!(o && o.children.length); };

let installed = false;

export function install(ctx) {
  if (installed) return;
  installed = true;
  const { store } = ctx;

  // ── toast queue: one at a time, 1.5 s apart, same key at most once per 20 s, max 4 waiting ──
  const queue = [];
  const lastByKey = new Map();
  let busyUntil = 0, timer = null;
  function say(text, { key = text, prio = 1, cooldown = 20000 } = {}) {
    const t = performance.now();
    if (lastByKey.has(key) && t - lastByKey.get(key) < cooldown) return;
    lastByKey.set(key, t);
    queue.push({ text, prio });
    queue.sort((a, b) => b.prio - a.prio);
    while (queue.length > 4) queue.pop();
    pump();
  }
  function pump() {
    if (timer || !queue.length) return;
    const wait = Math.max(0, busyUntil - performance.now());
    timer = setTimeout(() => {
      timer = null;
      const next = queue.shift();
      if (next) { ctx.toast(next.text); busyUntil = performance.now() + 1500; }
      pump();
    }, wait);
  }

  // ── away recap ──
  let recapTimer = null;
  function maybeShowRecap(delay = 700) {
    clearTimeout(recapTimer);
    recapTimer = setTimeout(() => {
      const s = store.get();
      if (!s || !s.homeRegion || !s.away) return;
      if (currentScreen() === 'onboarding') return;
      if (overlayBusy()) { maybeShowRecap(2500); return; }   // wait for the player's open card to close
      showRecap(s.away);
    }, delay);
  }
  function showRecap(away) {
    const recap = JSON.parse(JSON.stringify(away));
    store.dispatch('dismissAway');                 // shown once, whatever happens to the page next
    const span = fmtDuration(Math.max(0, recap.to - recap.from)).replace(/ \d+s$/, '');
    const visits = Object.entries(recap.visits || {}).sort((a, b) => b[1] - a[1]);
    const isNew = new Set(recap.newSpecies || []);
    const kept = new Set(recap.keepsakes || []);
    const birds = visits.map(([id, n]) => `<div class="nt-bird">${isNew.has(id) ? '<span class="stamp">new</span>' : ''}
        ${birdSVG(id, { size: 60 })}<div class="nt-n">x${n}</div><span class="nt-name">${esc(birdName(id))}</span></div>`).join('');
    const loot = [];
    if (recap.coins) loot.push(`<span class="chip">${ICONS.coin}<b>${fmtNum(recap.coins)}</b></span>`);
    if (recap.trinkets) loot.push(`<span class="chip">${ICONS.trinket}<b>${fmtNum(recap.trinkets)}</b></span>`);
    if (recap.feathers) loot.push(`<span class="chip">${ICONS.feather}<b>${fmtNum(recap.feathers)}</b></span>`);
    const lines = [];
    if (isNew.size) lines.push(`First visit${isNew.size > 1 ? 's' : ''} ever: ${[...isNew].map(birdName).join(', ')}!`);
    if (kept.size) lines.push(`Something special is waiting on the boards: a keepsake from the ${[...kept].map(birdName).join(' and the ')}.`);
    if (recap.autoPhotos && recap.autoPhotos.length) {
      const best = recap.autoPhotos.reduce((a, b) => (b.quality > a.quality ? b : a));
      lines.push(`The trail cam caught ${recap.autoPhotos.length} photo${recap.autoPhotos.length > 1 ? 's' : ''} (best: ${birdName(best.speciesId)}, ${starsHTML(best.quality)}).`);
    }
    if (recap.seedEmpty) lines.push('The feeder ran dry while you were out.');
    if (recap.giftsLost) lines.push(`${recap.giftsLost} bird${recap.giftsLost > 1 ? 's' : ''} found no room for a gift: the pile was full.`);
    if (recap.sightings && recap.sightings.length) lines.push(`On the trip: spotted ${recap.sightings.map(birdName).join(', ')}.`);
    if (recap.tripReady) lines.push('Your trip is over. Come and see who is coming home with you.');
    if (recap.milestones && recap.milestones.length) lines.push(`The channel passed ${recap.milestones.map(fmtNum).join(', ')} subscribers.`);
    else if (recap.subscribersGained >= 1) lines.push(`${fmtNum(recap.subscribersGained)} new subscriber${recap.subscribersGained >= 2 ? 's' : ''} on the feeder channel.`);
    if (recap.grantsCompleted && recap.grantsCompleted.length) lines.push(`${recap.grantsCompleted.length} grant${recap.grantsCompleted.length > 1 ? 's' : ''} finished: claim ${recap.grantsCompleted.length > 1 ? 'them' : 'it'} in the studio.`);
    const gifts = (store.get().gifts || []).length;
    const sh = openSheet(`<div class="nt-recap">
        <i class="tape"></i>
        <h2>While you were away</h2>
        <div class="note nt-when">${span} on the porch · ${recap.visitCount || 0} visit${recap.visitCount === 1 ? '' : 's'}</div>
        ${birds ? `<div class="nt-birds">${birds}</div>` : '<p class="note">Nobody came by. It was a quiet one.</p>'}
        ${loot.length ? `<div class="note">left on the porch for you:</div><div class="nt-loot">${loot.join('')}</div>` : ''}
        ${lines.length ? `<ul class="nt-lines">${lines.map(l => `<li>${l}</li>`).join('')}</ul>` : ''}
        <div class="nt-btns">
          ${recap.tripReady && currentScreen() !== 'travel' ? '<button class="btn secondary" data-go="travel">See the trip</button>' : ''}
          ${gifts && currentScreen() !== 'porch' ? '<button class="btn secondary" data-go="porch">To the porch</button>' : ''}
          <button class="btn sun" data-act="ok">${gifts ? 'Lovely' : 'Lovely'}</button>
        </div></div>`, { center: true });
    sh.el.classList.add('pb-sheet', 'nt-recap-sheet');
    sh.el.querySelector('[data-act="ok"]').onclick = () => sh.close();
    sh.el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { sh.close(); ctx.go(b.dataset.go); });
  }

  // ── engine events ──
  store.onEvent(ev => {
    const scr = currentScreen();
    if (scr === 'onboarding') return;
    switch (ev.type) {
      case 'awayRecap': maybeShowRecap(); break;
      case 'newSpecies': say(`New visitor! A ${birdName(ev.speciesId)} came to the porch.`, { key: 'new:' + ev.speciesId, prio: 3 }); break;
      case 'birdArrived': {
        const b = BIRD_BY_ID[ev.speciesId];
        if (!ev.first && b && b.rarity >= 3 && scr !== 'porch') say(`A ${b.name} is on the porch right now.`, { key: 'rare:' + ev.speciesId, prio: 2, cooldown: 120000 });
        break;
      }
      case 'keepsake': say(`The ${birdName(ev.speciesId)} left something precious on the porch...`, { key: 'ks:' + ev.speciesId, prio: 3 }); break;
      case 'seedEmpty': say(scr === 'porch' ? 'The feeder is empty. Time for a refill?' : 'The feeder on the porch has run empty.', { key: 'empty', prio: 2, cooldown: 600000 }); break;
      case 'tripReady': say(`Your trip to ${regionName(ev.regionId)} is over. Who is coming home?`, { key: 'trip', prio: 3, cooldown: 60000 }); break;
      case 'tripSighting': if (ev.isNew && scr !== 'travel') say(`Trip note: spotted a ${birdName(ev.speciesId)}!`, { key: 'sight:' + ev.speciesId, prio: 1 }); break;
      case 'grantComplete': say(`Grant finished! Claim it in the studio.`, { key: 'grant:' + ev.grantId, prio: 2 }); break;
      case 'milestone': say(`The channel reached ${fmtNum(ev.subscribers)} subscribers!${ev.reward ? ' +' + priceText(ev.reward) : ''}`, { key: 'ms:' + ev.subscribers, prio: 2 }); break;
      case 'giftPileFull': say('The gift pile is full. Collect a few so birds can leave more.', { key: 'full', prio: 2, cooldown: 300000 }); break;
      case 'autoPhoto': if (ev.first) say(`The trail cam caught your first photo of a ${birdName(ev.speciesId)}.`, { key: 'auto:' + ev.speciesId }); break;
      default: break;
    }
  });

  // a recap that was made before install (store.init emits before we are listening)
  maybeShowRecap(900);
}
