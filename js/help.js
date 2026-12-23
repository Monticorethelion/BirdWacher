// Help: a small card behind each count at the top of the screen, and the "How the porch works" page in Settings.
import { openSheet, fmtNum } from './ui.js';
import { ICONS } from './art/icons.js';

const PURSE = {
  coins: {
    name: 'Coins', icon: 'coin', line: 'Everyday money, for seed and trips.',
    from: ['Birds leave them on the porch', 'Every new kind of bird you meet', 'Livestream tips and Studio grants'],
    buys: ['Feeders and seed', 'Trips and expeditions to find new birds', 'More porch spots, and bigger Studio setups'],
  },
  trinkets: {
    name: 'Trinkets', icon: 'trinket', line: 'Little finds the birds carry in.',
    from: ['Birds leave them now and then', 'Birds leave more after sitting on a toy or a favourite seat', 'Some Studio grants and fan milestones'],
    buys: ['Furniture and toys', 'Upgrades for the ones you own', 'A local guide for a trip'],
  },
  feathers: {
    name: 'Golden feathers', icon: 'feather', line: 'Hard to come by, so save them for something good.',
    from: ['Rare birds leave them most often', 'Some Studio grants and fan milestones', 'Now and then, a great livestream clip'],
    buys: ['Cameras, lenses and other gear', 'The last porch spot', 'An expedition: one feather each, with coins', 'Habitat reserves, late in the game'],
  },
};
const STEPS = [
  ['porch', 'Keep the feeder full', 'Birds only come while there is seed. Mixed seed is always free.'],
  ['shop', 'Put out what they like', 'Every bird has favourite foods and favourite seats. Its journal page tells you which.'],
  ['camera', 'Tap a bird', 'Take its photo, up to 3 each visit. A better camera takes better ones.'],
  ['coin', 'Collect the gifts', 'Birds leave coins and trinkets when they go. Tap the pile to gather them.'],
  ['travel', 'Take a trip', 'Spot birds in other places and invite one home. Put out what it likes, and it will find your porch.'],
  ['studio', 'Go live', 'Lay out food for the feeder cam. Birds come to eat, people watch, and you keep the tips.'],
];
const CLOSE = `<button class="sheet-x" data-act="close" aria-label="Close">${ICONS.close}</button>`;
const list = items => `<ul>${items.map(x => `<li>${x}</li>`).join('')}</ul>`;
const rows = items => items.map(([icon, title, text]) =>
  `<li><span class="help-ic" aria-hidden="true">${ICONS[icon]}</span><span><b>${title}</b>${text}</span></li>`).join('');

/** opener: gives the element to focus once the card closes (the counts are redrawn, so it is looked up again). */
function openCard(name, html, opener) {
  const sheet = openSheet(CLOSE + html, { center: true, onClose: () => { document.removeEventListener('keydown', onKey); opener?.()?.focus(); } });
  const onKey = e => { if (sheet.el.isConnected && e.key === 'Escape') sheet.close(); else if (!sheet.el.isConnected) document.removeEventListener('keydown', onKey); };
  document.addEventListener('keydown', onKey);
  sheet.el.classList.add('help-sheet');
  sheet.el.setAttribute('aria-label', name);
  sheet.el.addEventListener('click', e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'close') sheet.close();
    else if (act === 'help') openHelp(opener);
  });
  sheet.el.querySelector('.sheet-x').focus();
}

/** What one currency is, where it comes from and what it buys. key: 'coins' | 'trinkets' | 'feathers'. */
export function openPurse(key, state, opener) {
  const p = PURSE[key]; if (!p) return;
  openCard(p.name, `
    <div class="help-head"><span class="help-big" aria-hidden="true">${ICONS[p.icon]}</span><div><h2>${p.name}</h2><p class="note">You have ${fmtNum(state[key])}.</p></div></div>
    <p>${p.line}</p>
    <h3>Where they come from</h3>${list(p.from)}
    <h3>What they buy</h3>${list(p.buys)}
    <button class="btn secondary help-more" data-act="help">How the porch works</button>`, opener);
}

export function openHelp(opener) {
  openCard('How the porch works', `
    <h2>How the porch works</h2>
    <p>There's no rush and no way to lose. While there is seed, birds keep visiting even when the game is closed.</p>
    <ol class="help-steps">${rows(STEPS)}</ol>
    <h3>What you collect</h3>
    <ul class="help-steps">${rows(Object.values(PURSE).map(p => [p.icon, p.name, p.line]))}</ul>
    <p class="note">Tap a count at the top of the screen to see where it comes from and what it buys.</p>`, opener);
}
