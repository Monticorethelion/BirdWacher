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
import { alertsSupported, alertPermission, alertPrefs, setAlertPref, askAlertPermission, alertsChanged } from '../alerts.js';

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

/** The card for a day just paid. `res` is the checkIn result ({day, reward, restarted}). */
export function dailyCardHTML(state, res, now) {
  const info = E.dailyInfo(state, now), week = info.rewards.length;
  const head = res.day === week ? 'A whole week!' : res.day === 1 ? (res.restarted ? 'A fresh week' : 'Welcome back') : `Day ${res.day} in a row`;
  const lead = res.day === week ? `Seven days running. Here are ${rewardWords(res.reward)}.`
    : res.day === 1 && res.restarted ? `You missed a day, so the week starts over. Here's day one: ${rewardWords(res.reward)}.`
    : res.day === 1 ? `Thanks for checking on the porch today. Here are ${rewardWords(res.reward)}.`
    : `${cap(rewardWords(res.reward))} for coming back${res.reward.feathers ? '!' : '.'}`;
  const next = res.day === week ? `Tomorrow a new week starts with ${rewardWords(info.next.reward)}.` : `Tomorrow, day ${DAY_WORDS[info.next.day]}: ${rewardWords(info.next.reward)}.`;
  return `<div class="dv-card">
      <span class="stamp dv-stamp">daily visit</span>
      <h2 class="dv-h">${esc(head)}</h2>
      <p class="dv-lead">${esc(lead)}</p>
      ${weekHTML(info)}
      <p class="note dv-next">${esc(next)} Skip a day and the week starts over.</p>
      <div class="dv-btns"><button class="btn sun" data-act="collect">${icon(res.reward)}<span>Collect</span></button></div>
    </div>`;
}
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);

export function alertsAskHTML() {
  return `<div class="dv-card dv-ask">
      <span class="stamp green dv-stamp">phone alerts</span>
      <h2 class="dv-h">Want a heads-up?</h2>
      <p class="dv-lead">Your phone can tell you when rare bird news comes in, and when the feeder runs empty.</p>
      <p class="note">Quiet from 10 PM to 8 AM. Turn either kind off any time in Settings. Nothing goes online.</p>
      <div class="dv-btns"><button class="btn secondary" data-act="later">Not now</button><button class="btn sun" data-act="yes">Yes, tell me</button></div>
    </div>`;
}

export function installDaily(ctx) {
  const { store } = ctx;
  let lastTouch = -Infinity, card = null, asking = false;
  const queue = [];   // cards waiting their turn: 'daily' results, then the alerts ask
  document.addEventListener('pointerdown', () => { lastTouch = performance.now(); }, true);
  const screen = () => document.getElementById('screen')?.dataset.screen || '';
  const calm = () => {
    const ov = document.getElementById('overlay'), s = store.get();
    return !document.hidden && !(ov && ov.children.length) && !(s && s.away) && screen() && screen() !== 'onboarding'
      && !document.querySelector('.porch.arranging') && performance.now() - lastTouch > 2000;
  };

  function checkIn() {
    if (document.hidden) return;
    const s = store.get();
    if (!s || !s.homeRegion || screen() === 'onboarding') return;
    const info = E.dailyInfo(s, ctx.now());
    if (info.paid || info.opensAt) return;
    const res = store.dispatch('checkIn', {});
    if (res && res.ok) queue.push({ kind: 'daily', res });
  }
  async function maybeAsk() {
    if (asking || !alertsSupported()) return;
    const prefs = alertPrefs();
    if (prefs.asked || !(prefs.rare || prefs.seed)) return;
    const s = store.get();
    if (!s || !s.homeRegion || ctx.now() < s.openingUntil) return;   // not while a brand-new porch is settling in
    asking = true;
    const st = await alertPermission();
    if (st === 'prompt') queue.push({ kind: 'ask' });
    else setAlertPref('asked', true);   // already allowed (or turned off in the phone's settings): nothing to ask
  }

  function showNext() {
    if (card && card.el.isConnected) return;
    if (!queue.length || !calm()) return;
    const next = queue.shift();
    if (next.kind === 'daily') {
      card = openSheet(dailyCardHTML(store.get(), next.res, ctx.now()), { center: true, label: 'Daily visit' });
      card.el.classList.add('dv-sheet');
      const btn = card.el.querySelector('[data-act="collect"]');
      btn.onclick = () => {
        const r = next.res.reward, from = btn.getBoundingClientRect();
        if (r.coins) flyToHud(from, 'coins', Math.ceil(r.coins / 40));
        if (r.feathers) flyToHud(from, 'feathers', r.feathers);
        card.close();
      };
      btn.focus({ preventScroll: true });
    } else {
      card = openSheet(alertsAskHTML(), { center: true, label: 'Phone alerts' });
      card.el.classList.add('dv-sheet');
      card.el.querySelector('[data-act="later"]').onclick = () => { setAlertPref('asked', true); card.close(); };
      card.el.querySelector('[data-act="yes"]').onclick = async () => {
        card.close();
        const st = await askAlertPermission();
        alertsChanged();
        ctx.toast(st === 'granted' ? 'Alerts are on. Switch either kind off in Settings.' : 'No alerts, then. You can turn them on later in Settings.');
      };
      // closed any other way (Back, a tap outside): that's a "not now" too
      const obs = new MutationObserver(() => { if (!card.el.isConnected) { setAlertPref('asked', true); obs.disconnect(); } });
      obs.observe(document.getElementById('overlay'), { childList: true });
    }
  }

  // check in now and whenever the game comes back into view or a new day starts while it is open
  setTimeout(() => { checkIn(); maybeAsk(); }, 1200);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(checkIn, 800); });
  let lastMin = 0;
  store.subscribe(() => {
    const t = ctx.now();
    if (t - lastMin >= 60000) { lastMin = t; checkIn(); maybeAsk(); }   // once a minute: past midnight, or the opening just ended
    showNext();
  });
}
