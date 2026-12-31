// The daily visit and the first ask for phone alerts (1.32.0). Installed once by main.js.
//
// The daily visit (Monti 2026-12-31: "The goal is to reward daily play"): the first time the game is in view on a new
// day by the phone's calendar, the engine pays the next day of a 7-day week (engine checkIn, TUNING.daily) and a card
// shows the week. The card waits its turn: never over another card, the "while you were away" recap goes first, and
// never in the first half hour of a brand-new porch (the opening).
//
// The alerts ask: once, in the Android app, a card asks whether the player wants phone alerts before Android's own
// yes-or-no prompt comes up (Android 13 and up). "Not now" leaves the switches in Settings.
import * as E from '../engine.js';
import { openSheet, esc, fmtNum } from '../ui.js';
import { ICONS } from '../art/icons.js';
import { flyToHud } from './porch.js';
import { alertsSupported, alertPermission, alertPrefs, quietWords, setAlertPref, askAlertPermission, alertsChanged } from '../alerts.js';

const DAY_WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
/** "150 coins", "1 golden feather", "5 golden feathers" */
export function rewardWords(r) {
  const out = [];
  if (r.coins) out.push(`${fmtNum(r.coins)} coin${r.coins === 1 ? '' : 's'}`);
  if (r.trinkets) out.push(`${fmtNum(r.trinkets)} trinket${r.trinkets === 1 ? '' : 's'}`);
  if (r.feathers) out.push(`${r.feathers} golden feather${r.feathers === 1 ? '' : 's'}`);
  return out.join(' and ');
}
const icon = r => (r.feathers ? ICONS.feather : r.trinkets ? ICONS.trinket : ICONS.coin);
const amount = r => (r.feathers ? `${r.feathers}` : r.trinkets ? `${r.trinkets}` : fmtNum(r.coins));

/** The week as seven little tickets: days gone by ticked, today's stamped, the rest still to come. */
export function weekHTML(info) {
  return `<ol class="dv-week" aria-label="This week">${info.rewards.map((r, i) => {
    const d = i + 1, state = d < info.day ? 'done' : d === info.day ? 'today' : 'next';
    const big = r.feathers > 1;
    return `<li class="dv-day ${state}${big ? ' big' : ''}" aria-label="Day ${d}: ${esc(rewardWords(r))}${state === 'done' ? ', collected' : state === 'today' ? ', today' : ''}">
      <span class="dv-n">Day ${d}</span><span class="dv-ic">${icon(r)}</span><b class="dv-amt">${amount(r)}</b>${state === 'done' ? '<span class="dv-tick" aria-hidden="true">✓</span>' : ''}</li>`;
  }).join('')}</ol>`;
}

/** The card for today's visit, before it is collected (`info`: E.dailyInfo). Never scolds: a week that starts over just starts. */
export function dailyCardHTML(info) {
  const week = info.rewards.length, d = info.day, reward = info.rewards[d - 1];
  const head = d === week ? 'A whole week!' : d === 1 ? 'Good to see you' : `${d} days in a row`;
  const lead = d === week ? `Seven days running. Here are ${rewardWords(reward)}.`
    : d === 1 ? `A little something for stopping by: ${rewardWords(reward)}.`
    : `${cap(rewardWords(reward))} for coming back${reward.feathers ? '!' : '.'}`;
  const next = d === week ? `Tomorrow a new week starts with ${rewardWords(info.next.reward)}.`
    : d === 1 ? `Come back tomorrow for ${rewardWords(info.next.reward)}. The gifts grow through the week, and start over after a day missed.`
    : `Tomorrow, day ${DAY_WORDS[info.next.day]}: ${rewardWords(info.next.reward)}.`;
  return `<div class="dv-card">
      <span class="stamp dv-stamp">daily visit</span>
      <h2 class="dv-h">${esc(head)}</h2>
      <p class="dv-lead">${esc(lead)}</p>
      ${weekHTML(info)}
      <p class="note dv-next">${esc(next)}</p>
      <div class="dv-btns"><button class="btn sun" data-act="collect">${icon(reward)}<span>Collect</span></button></div>
    </div>`;
}
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);

/** `why`: 'seed' (the feeder just ran empty), 'seedAway' (it ran empty while you were out), 'stream' (a livestream just ended) or 'rare' (news just came in). */
export function alertsAskHTML(why = 'seed', prefs = alertPrefs()) {
  const moment = why === 'rare' ? 'Rare bird news just came in.' : why === 'stream' ? 'Your livestream just wrapped up.' : why === 'seedAway' ? 'The feeder ran empty while you were out.' : 'The feeder ran empty a moment ago.';
  return `<div class="dv-card dv-ask">
      <span class="stamp green dv-stamp">phone alerts</span>
      <h2 class="dv-h">Want a heads-up?</h2>
      <p class="dv-lead">${esc(moment)} Next time, your phone can let you know when the feeder runs empty, a livestream wraps up or rare bird news comes in.</p>
      <p class="note">${esc(quietWords(prefs))}. Change the hours or turn any of them off in Settings. Everything stays on your phone.</p>
      <div class="dv-btns"><button class="btn secondary" data-act="later">Not now</button><button class="btn sun" data-act="yes">Yes, tell me</button></div>
    </div>`;
}

export function installDaily(ctx) {
  const { store } = ctx;
  let lastTouch = -Infinity, card = null, asking = false, lastClosed = -Infinity;
  const queue = [];   // cards waiting their turn: {kind: 'daily'} or {kind: 'ask', why}
  document.addEventListener('pointerdown', () => { lastTouch = performance.now(); }, true);
  const screen = () => document.getElementById('screen')?.dataset.screen || '';
  const calm = () => {
    const ov = document.getElementById('overlay'), s = store.get();
    return !document.hidden && !(ov && ov.children.length) && !(s && s.away) && screen() && screen() !== 'onboarding'
      && !document.querySelector('.porch.arranging') && performance.now() - lastTouch > 2000;
  };
  const due = () => {
    const s = store.get();
    if (!s || !s.homeRegion || screen() === 'onboarding') return null;
    const info = E.dailyInfo(s, ctx.now());
    return info.paid || info.opensAt ? null : info;
  };
  function checkIn() {
    if (document.hidden || !due() || queue.some(q => q.kind === 'daily') || (card && card.kind === 'daily' && card.el.isConnected)) return;
    queue.unshift({ kind: 'daily' });
  }
  /** Ask once, at a moment that shows why: the feeder just ran empty, or rare bird news just came in. */
  async function maybeAsk(why) {
    if (asking || !alertsSupported()) return;
    const prefs = alertPrefs();
    if (prefs.asked || !(prefs.rare || prefs.seed || prefs.stream)) return;
    const s = store.get();
    if (!s || !s.homeRegion || ctx.now() < s.openingUntil) return;   // not while a brand-new porch is settling in
    asking = true;
    const st = await alertPermission();
    if (st === 'prompt') queue.push({ kind: 'ask', why });
    else { setAlertPref('asked', true); asking = false; }   // already allowed, or off in the phone's settings: nothing to ask
  }

  function showNext() {
    if (card && card.el.isConnected) return;
    if (!queue.length || !calm()) return;
    if (queue[0].kind === 'ask' && performance.now() - lastClosed < 60000) return;   // never two cards back to back
    if (queue[0].kind === 'ask' && /^seed/.test(queue[0].why) && E.feederInfo(store.get(), ctx.now()).empty) return;   // after the refill, not in its way
    const next = queue.shift();
    if (next.kind === 'daily') {
      const info = due();
      if (!info) return;
      card = openSheet(dailyCardHTML(info), { center: true, label: 'Daily visit', onClose: () => { lastClosed = performance.now(); collect(); } });
      card.kind = 'daily';
      card.el.classList.add('dv-sheet');
      const btn = card.el.querySelector('[data-act="collect"]');
      // the reward is paid on Collect (or however the card is closed), so the coins fly to a purse that then fills up
      let paid = false;
      const collect = (from) => {
        if (paid) return; paid = true;
        const res = store.dispatch('checkIn', {});
        if (!res || !res.ok || !from) return;
        if (res.reward.coins) flyToHud(from, 'coins', Math.ceil(res.reward.coins / 40));
        if (res.reward.feathers) flyToHud(from, 'feathers', res.reward.feathers);
      };
      btn.onclick = () => { collect(btn.getBoundingClientRect()); card.close(); };
      btn.focus({ preventScroll: true });
    } else {
      card = openSheet(alertsAskHTML(next.why), { center: true, label: 'Phone alerts', onClose: () => { lastClosed = performance.now(); setAlertPref('asked', true); } });
      card.kind = 'ask';
      card.el.classList.add('dv-sheet');
      card.el.querySelector('[data-act="later"]').onclick = () => card.close();
      card.el.querySelector('[data-act="yes"]').onclick = async () => {
        card.close();
        const st = await askAlertPermission();
        alertsChanged();
        ctx.toast(st === 'granted' ? 'Alerts are on. Switch any of them off in Settings.' : 'No alerts, then. You can turn them on later in Settings.');
      };
    }
  }

  store.onEvent(ev => {
    if (ev.type === 'seedEmpty') maybeAsk('seed');
    else if (ev.type === 'chaseReported') maybeAsk('rare');
    else if (ev.type === 'streamEnded' && ev.recap && ev.recap.reason !== 'stopped') maybeAsk('stream');
    else if (ev.type === 'awayRecap' && ev.recap) { if ((ev.recap.chaseReports || []).length) maybeAsk('rare'); else if (ev.recap.seedEmpty) maybeAsk('seedAway'); }
  });
  const away = store.get() && store.get().away;   // the "while you were away" card made at start, before this was listening
  if (away && (away.chaseReports || []).length) maybeAsk('rare'); else if (away && away.seedEmpty) maybeAsk('seedAway');
  // the daily card: now, whenever the game comes back into view, and when a new day starts while it is open
  setTimeout(checkIn, 1200);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(checkIn, 800); });
  let lastMin = 0;
  store.subscribe(() => {
    const t = ctx.now();
    if (t - lastMin >= 60000) { lastMin = t; checkIn(); }   // once a minute: past midnight, or the opening just ended
    showNext();
  });
}
