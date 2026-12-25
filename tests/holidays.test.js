// Holiday porch decorations (1.21.0): Christmas by the phone's date (December 13 to 26, Monti's dates), a switch per
// holiday in Settings kept in the save, and decorations drawn on every home's porch without moving anything else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HOLIDAYS, HOLIDAY_BY_ID, holidayOn, holidayInRange, pickHolidayPrefs, santaFlying } from '../js/data/holidays.js';
import { santaSVG } from '../js/art/santa.js';
import { getPreview, setPreview } from '../js/preview.js';
import { backdropSVG, porchLayersSVG, porchSVG, SCENERY_REGIONS, TIMES_OF_DAY, HOLIDAY_ART, seasonsFor } from '../js/art/scenery.js';
import * as E from '../js/engine.js';
import { exportSave, readImport } from '../js/save.js';
import { holidaysCardHTML } from '../js/settings.js';

const local = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();   // the phone's own calendar
function assertClean(svg, what) {
  assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'), `${what}: one whole <svg>`);
  assert.ok(!/NaN|undefined|Infinity/.test(svg), `${what}: no NaN / undefined / Infinity`);
  const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, `${what}: no duplicate ids`);
  for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(ref), `${what}: url(#${ref}) points at a def in the same SVG`);
}
const norm = (s) => s.replace(/\b(pbs|cb|cn|cs)\d+/g, '$1#');
const xmas = HOLIDAY_BY_ID.christmas;

test('holidays: Christmas runs December 13 to 26 by the local date, ends included', () => {
  assert.ok(xmas && xmas.defaultOn);
  assert.equal(holidayInRange(xmas, local(2026, 12, 12, 23)), false, 'not on the 12th');
  assert.equal(holidayInRange(xmas, local(2026, 12, 13, 0)), true, 'from the first minute of the 13th');
  assert.equal(holidayInRange(xmas, local(2026, 12, 25)), true);
  assert.equal(holidayInRange(xmas, local(2026, 12, 26, 23)), true, 'through the 26th');
  assert.equal(holidayInRange(xmas, local(2026, 12, 27, 0)), false, 'New Year takes over on the 27th');
  assert.equal(holidayInRange(xmas, local(2027, 7, 4)), false);
  // a range that runs over New Year
  const ny = { id: 'x', from: [12, 27], to: [1, 1] };
  for (const [m, d, want] of [[12, 26, false], [12, 27, true], [12, 31, true], [1, 1, true], [1, 2, false]]) assert.equal(holidayInRange(ny, local(2026, m, d)), want, `${m}/${d}`);
});

test('holidays: every home gets Christmas unless the player turned it off; no home, no decorations', () => {
  for (const r of SCENERY_REGIONS) {
    assert.equal(holidayOn(r, local(2026, 12, 20), null)?.id, 'christmas', r);
    assert.equal(holidayOn(r, local(2026, 12, 20), { christmas: false }), null, `${r}: switched off`);
    assert.equal(holidayOn(r, local(2026, 11, 20), null), null, `${r}: not in November`);
    assert.ok(HOLIDAY_ART.christmas.homes[r], `${r}: has its own Christmas dress`);
  }
  assert.equal(holidayOn(null, local(2026, 12, 20), null), null);
  for (const h of HOLIDAYS) assert.ok(h.name && h.blurb && ((h.from && h.to) || typeof h.dates === 'function' || typeof h.ranges === 'function'), h.id);
});

test('holidays: the save keeps only choices that differ from the default, through migrate, export and import', () => {
  assert.equal(pickHolidayPrefs(null), null);
  assert.equal(pickHolidayPrefs({ christmas: true }), null, 'the default is not stored');
  assert.deepEqual(pickHolidayPrefs({ christmas: false, nope: false, easter: 'x' }), { christmas: false });
  const t = local(2026, 12, 20);
  const s = E.createInitialState(t);
  assert.equal(s.holidays, null);
  assert.equal(E.actions.chooseHome(s, { regionId: 'desert_canyon' }, t).ok, true);
  assert.equal(E.holidayOf(s, t)?.id, 'christmas');
  assert.equal(E.actions.setHoliday(s, { holidayId: 'nope', on: false }, t).ok, false);
  assert.equal(E.actions.setHoliday(s, { holidayId: 'christmas', on: 'no' }, t).ok, false);
  const r = E.actions.setHoliday(s, { holidayId: 'christmas', on: false }, t);
  assert.equal(r.ok, true);
  assert.ok(r.events.some((e) => e.type === 'holidayChanged' && e.on === false));
  assert.deepEqual(s.holidays, { christmas: false });
  assert.equal(E.holidayOf(s, t), null);
  const back = readImport(exportSave(s));
  assert.ok(back.ok);
  assert.deepEqual(back.state.holidays, { christmas: false }, 'kept through a backup');
  assert.equal(E.migrate(JSON.parse(JSON.stringify(s))).holidays.christmas, false);
  E.actions.setHoliday(s, { holidayId: 'christmas', on: true }, t);
  assert.equal(s.holidays, null, 'back to the default leaves nothing stored');
  // an old save without the field, or with junk in it, loads with the defaults
  const old = JSON.parse(JSON.stringify(s)); delete old.holidays;
  assert.equal(E.migrate(old).holidays, null);
  assert.equal(E.migrate({ ...old, holidays: [1, 2] }).holidays, null);
  assert.equal(E.migrate({ ...old, holidays: 'christmas' }).holidays, null);
});

test('holidays: with no holiday the porch draws exactly as before', () => {
  for (const regionId of SCENERY_REGIONS) for (const timeOfDay of ['day', 'night']) {
    const a = porchLayersSVG({ regionId, timeOfDay }), b = porchLayersSVG({ regionId, timeOfDay, holiday: null });
    assert.equal(norm(a.floor), norm(b.floor)); assert.equal(norm(a.frame), norm(b.frame));
    assert.equal(norm(porchLayersSVG({ regionId, timeOfDay, holiday: 'no_such_day' }).frame), norm(a.frame), 'an unknown holiday draws nothing');
  }
});

test('holidays: Christmas dresses every porch, in every season and time of day, and moves nothing of the porch', () => {
  for (const regionId of SCENERY_REGIONS) for (const season of [null, ...seasonsFor(regionId)]) for (const timeOfDay of TIMES_OF_DAY) {
    const what = `${regionId} ${season} ${timeOfDay}`;
    const plain = porchLayersSVG({ regionId, timeOfDay, season, items: [{ id: 'tray_feeder', spot: 'feeder' }] });
    const L = porchLayersSVG({ regionId, timeOfDay, season, holiday: 'christmas', items: [{ id: 'tray_feeder', spot: 'feeder' }] });
    assertClean(L.floor, what + ' floor'); assertClean(L.frame, what + ' frame');
    assert.ok(L.floor.length > plain.floor.length + 2000, `${what}: greenery on the railing`);
    assert.ok(L.frame.length > plain.frame.length + 2000, `${what}: bulbs and a wreath`);
    // the porch itself is untouched: take the decoration groups out and the rest is what it always was, minus the warm lights
    const body = (svg) => norm(svg).replace(/<defs>.*?<\/defs>/, '');   // the shared defs lose the warm lights' glow
    assert.ok(body(L.floor).startsWith(body(plain.floor).slice(0, -'</svg>'.length)), `${what}: the floor layer only gains decorations at its end`);
    assertClean(porchSVG({ regionId, timeOfDay, season, holiday: 'christmas' }), what + ' porchSVG');
    assertClean(backdropSVG(regionId, { timeOfDay, season, holiday: 'christmas' }), what + ' backdrop with porch');
  }
});

test('holidays: coloured bulbs glow after dark and stand unlit by day; luminarias on the Desert Canyon porch', () => {
  const glowOf = (svg) => (svg.match(/fill="url\(#pbs\d+r\d+\)"/g) || []).length;
  for (const regionId of SCENERY_REGIONS) {
    const day = porchLayersSVG({ regionId, timeOfDay: 'day', holiday: 'christmas' }).frame;
    const night = porchLayersSVG({ regionId, timeOfDay: 'night', holiday: 'christmas' }).frame;
    const style = HOLIDAY_ART.christmas.homes[regionId].bulbs;
    if (style === 'c9') for (const c of ['#3f6fc8', '#3f9a5a']) assert.ok(night.includes(`stop-color="${c}"`), `${regionId}: a ${c} glow at night`);
    assert.equal(glowOf(day), 0, `${regionId}: no glow by day`);
    assert.ok(glowOf(night) >= 10, `${regionId}: every bulb glows at night`);
    assert.ok((night.match(/class="hol-tw"/g) || []).length >= 10 && !day.includes('hol-tw'), `${regionId}: the lit bulbs twinkle, the unlit ones do not`);
    // the warm porch lights are replaced, not doubled: their gold glow is gone
    assert.ok(!night.includes('stop-color="#ffe39a"'), `${regionId}: no warm strand under the coloured one`);
  }
  const desertNight = porchLayersSVG({ regionId: 'desert_canyon', timeOfDay: 'night', holiday: 'christmas' }).floor;
  const eastNight = porchLayersSVG({ regionId: 'eastern_backyard', timeOfDay: 'night', holiday: 'christmas' }).floor;
  assert.ok(desertNight.includes('stop-color="#ffbf66"') && !eastNight.includes('stop-color="#ffbf66"'), 'luminarias only in the desert');
});

test('holidays: the Settings card has a switch per holiday that shows the saved choice, under the one switch for them all', () => {
  const on = holidaysCardHTML({ holidays: null }), off = holidaysCardHTML({ holidays: { christmas: false } });
  const everyHome = HOLIDAYS.filter(h => h.regions === 'all');
  assert.equal((on.match(/role="switch"/g) || []).length, everyHome.length + 1, 'no home yet: only the every-home holidays');
  const us = holidaysCardHTML({ holidays: null, homeRegion: 'pacific_coast' });
  assert.ok(us.includes('data-holiday="pride"') && us.includes('data-holiday="fourth_of_july"') && !us.includes('data-holiday="may_day"'), 'a home sees its own holidays, switches and previews');
  assert.equal((us.match(/role="switch"/g) || []).length, HOLIDAYS.filter(h => h.regions === 'all' || h.regions.includes('pacific_coast')).length + 1);
  assert.match(on, /data-holiday="christmas"[^>]*aria-checked="true"/);
  assert.match(off, /data-holiday="christmas"[^>]*aria-checked="false"/);
});

test('holidays: Santa flies from 6 PM on December 24 to 6 AM on December 25, phone time, when Christmas is on', () => {
  const r = 'eastern_backyard';
  for (const [m, d, hr, want] of [[12, 24, 17, false], [12, 24, 18, true], [12, 24, 23, true], [12, 25, 0, true], [12, 25, 5, true], [12, 25, 6, false], [12, 25, 20, false], [12, 23, 22, false]]) {
    assert.equal(santaFlying(r, local(2026, m, d, hr), null), want, `${m}/${d} ${hr}:00`);
  }
  assert.equal(santaFlying(r, local(2026, 12, 24, 21), { christmas: false }), false, 'not with Christmas switched off');
  assert.equal(santaFlying(null, local(2026, 12, 24, 21), null), false, 'not before a home is chosen');
  for (const flip of [false, true]) {
    const svg = santaSVG({ flip });
    assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>') && !/NaN|undefined/.test(svg));
    assert.equal(svg.includes('scale(-1 1)'), flip, 'flipped heading left');
  }
});

test('holidays: a preview is scenery only and never saved', () => {
  assert.equal(getPreview(), null);
  assert.deepEqual(setPreview({ holiday: 'christmas', timeOfDay: 'night', santa: true }), { holiday: 'christmas', timeOfDay: 'night', santa: true });
  assert.equal(getPreview().santa, true);
  const t = local(2026, 8, 4), s = E.createInitialState(t);
  E.actions.chooseHome(s, { regionId: 'pacific_coast' }, t);
  assert.equal(E.holidayOf(s, t), null, 'the real day is untouched');
  assert.ok(!('preview' in s) && !exportSave(s).includes('preview'));
  setPreview(null);
  assert.equal(getPreview(), null);
});

test('holidays: a Christmas visitor can wear a tiny Santa hat, in every pose, and without it the bird is as before', async () => {
  const { birdSVG, BIRD_POSES } = await import('../js/art/bird.js');
  const { BIRDS } = await import('../js/data/birds.js');
  const strip = (s) => s.replace(/\bpb[0-9a-z]+/g, 'pb#');
  for (const b of BIRDS) for (const pose of BIRD_POSES) {
    if (b.night) continue;   // owls keep their own art and ignore the hat
    const plain = birdSVG(b.id, { pose, size: 64, props: false });
    assert.ok(strip(birdSVG(b.id, { pose, size: 64, props: false, hat: undefined })) === strip(plain), `${b.id} ${pose}: no hat, no change`);
    for (const kind of ['santa', 'party']) {
      const hat = birdSVG(b.id, { pose, size: 64, props: false, hat: kind });
      assert.ok(!/NaN|undefined/.test(hat), `${b.id} ${pose} ${kind}: clean`);
      if (pose !== 'sleep') assert.ok(hat.includes('class="bird-hat"'), `${b.id} ${pose} ${kind}: wears it`);
    }
  }
});

test('holidays: Santa hats from December 16 to 30, party hats on December 31 and January 1, never both', async () => {
  const { hatsOn } = await import('../js/data/holidays.js');
  const r = 'eastern_backyard', at = (y, m, d) => new Date(y, m - 1, d, 12).getTime();
  const want = [[12, 15, []], [12, 16, ['santa']], [12, 25, ['santa']], [12, 30, ['santa']], [12, 31, ['party']], [1, 1, ['party']], [1, 2, []]];
  for (const [m, d, hats] of want) assert.deepEqual(hatsOn(r, at(m === 1 ? 2027 : 2026, m, d), null), hats, `${m}/${d}`);
  assert.deepEqual(hatsOn(r, at(2026, 12, 20), { christmas: false }), [], 'not with Christmas switched off');
  assert.deepEqual(hatsOn(r, at(2026, 12, 31), { new_year: false }), [], 'not with New Year switched off');
  assert.deepEqual(hatsOn(null, at(2026, 12, 20), null), [], 'no home, no hats');
});

test('holidays: New Year takes over on December 27 and runs through January 1, with fireworks on its last two evenings', async () => {
  const { fireworksOn } = await import('../js/data/holidays.js');
  const { fireworkSVG, FIREWORK_KINDS } = await import('../js/art/fireworks.js');
  const r = 'english_hedgerow';
  for (const [y, m, d, want] of [[2026, 12, 26, 'christmas'], [2026, 12, 27, 'new_year'], [2026, 12, 31, 'new_year'], [2027, 1, 1, 'new_year'], [2027, 1, 2, null]]) {
    assert.equal(holidayOn(r, local(y, m, d), null)?.id ?? null, want, `${m}/${d}`);
  }
  assert.equal(holidayOn(r, local(2026, 12, 29), { new_year: false }), null, 'switched off');
  for (const [y, m, d, hr, want] of [[2026, 12, 30, 22, false], [2026, 12, 31, 12, false], [2026, 12, 31, 17, true], [2026, 12, 31, 23, true], [2027, 1, 1, 0, true], [2027, 1, 1, 4, true], [2027, 1, 1, 6, false], [2027, 1, 1, 21, true], [2027, 1, 2, 1, false]]) {
    assert.equal(!!fireworksOn(r, local(y, m, d, hr), null), want, `${m}/${d} ${hr}:00`);
  }
  assert.equal(fireworksOn(r, new Date(2026, 11, 31, 23, 45).getTime(), null).busy, true, 'busiest round midnight');
  assert.equal(fireworksOn(r, local(2026, 12, 31, 21), null).busy, false);
  assert.equal(fireworksOn(r, new Date(2027, 0, 1, 0, 1).getTime(), null).finale, true, 'a volley as the year turns');
  assert.equal(fireworksOn(r, new Date(2027, 0, 1, 0, 20).getTime(), null).finale, false);
  assert.equal(fireworksOn(r, local(2026, 12, 31, 21), { new_year: false }), null);
  for (const kind of FIREWORK_KINDS) { const s = fireworkSVG({ seed: kind, kind }); assert.ok(s.startsWith('<svg') && !/NaN|undefined/.test(s), kind); }
  for (const regionId of SCENERY_REGIONS) for (const timeOfDay of TIMES_OF_DAY) {
    const plain = porchLayersSVG({ regionId, timeOfDay }), L = porchLayersSVG({ regionId, timeOfDay, holiday: 'new_year' });
    assertClean(L.floor, `${regionId} ${timeOfDay} floor`); assertClean(L.frame, `${regionId} ${timeOfDay} frame`);
    assert.ok(L.frame.length > plain.frame.length + 600 && L.floor.length > plain.floor.length + 1500, `${regionId} ${timeOfDay}: dressed`);
    if (timeOfDay === 'night') assert.ok(L.frame.includes('stop-color="#f4f2ff"') && !L.frame.includes('stop-color="#ffe39a"'), `${regionId}: white string lights glow in place of the warm porch lights`);
  }
});

test('holidays: one switch turns every holiday off (decorations, hats, Santa, fireworks) and is kept in the save', async () => {
  const { hatsOn, fireworksOn, holidaysAllOn } = await import('../js/data/holidays.js');
  const r = 'eastern_backyard', off = { all: false };
  assert.equal(holidayOn(r, local(2026, 12, 20), off), null);
  assert.equal(holidayOn(r, local(2026, 12, 29), off), null);
  assert.deepEqual(hatsOn(r, local(2026, 12, 20), off), []);
  assert.equal(santaFlying(r, new Date(2026, 11, 24, 22).getTime(), off), false);
  assert.equal(fireworksOn(r, new Date(2026, 11, 31, 23, 45).getTime(), off), null);
  assert.equal(holidaysAllOn(null), true);
  assert.deepEqual(pickHolidayPrefs({ all: false, christmas: false }), { all: false, christmas: false }, 'the choices underneath are kept');
  assert.equal(pickHolidayPrefs({ all: true }), null, 'on is the default');
  const t = local(2026, 12, 20), s = E.createInitialState(t);
  E.actions.chooseHome(s, { regionId: 'desert_canyon' }, t);
  assert.equal(E.actions.setHoliday(s, { holidayId: 'all', on: false }, t).ok, true);
  assert.deepEqual(s.holidays, { all: false });
  assert.equal(E.holidayOf(s, t), null);
  assert.deepEqual(readImport(exportSave(s)).state.holidays, { all: false }, 'kept through a backup');
  const card = holidaysCardHTML(s);
  assert.ok(card.includes('data-holiday="all"') && !card.includes('data-holiday="christmas" role="switch"'), 'only the one switch shows while it is off');
  E.actions.setHoliday(s, { holidayId: 'all', on: true }, t);
  assert.equal(s.holidays, null);
  assert.equal(E.holidayOf(s, t)?.id, 'christmas');
  assert.ok(holidaysCardHTML(s).includes('data-holiday="christmas" role="switch"'));
});

test('holidays: a bird in a holiday hat keeps the hat in its photo, also after the holiday; older photos load as before', async () => {
  const { visitorHat } = await import('../js/data/holidays.js');
  const r = 'eastern_backyard', t = local(2026, 12, 20);
  const ids = Array.from({ length: 200 }, (_, i) => 'v' + i), hatted = ids.filter(id => visitorHat(id, r, t, null));
  assert.ok(hatted.length > 20 && hatted.length < 90, 'about one visitor in four');
  assert.ok(hatted.every(id => visitorHat(id, r, t, null) === 'santa'));
  assert.equal(visitorHat(hatted[0], r, local(2026, 12, 31), null), 'party', 'the same bird wears the party hat at New Year');
  assert.equal(visitorHat(hatted[0], r, t, { christmas: false }), undefined, 'not with Christmas switched off');
  const bare = ids.find(id => !visitorHat(id, r, t, null));
  const s = E.createInitialState(t - 3600e3);
  E.actions.chooseHome(s, { regionId: r }, t - 3600e3);
  const visit = (id) => { const v = { id, speciesId: 'northern_cardinal', spot: 'feeder', perch: 0, itemId: 'tray_feeder', seedId: 'sunflower', why: 'food', arrivedAt: t, leaveAt: t + 3600e3, stay: 3600e3, liked: false, photos: 0, poseSeed: 7 }; s.visitors.push(v); return v; };
  const p1 = E.actions.takePhoto(s, { visitorId: visit(hatted[0]).id }, t + 1000);
  assert.equal(p1.ok, true);
  const p2 = E.actions.takePhoto(s, { visitorId: visit(bare).id }, t + 2000);
  const photos = s.journal.northern_cardinal.photos;
  assert.equal(photos.find(p => p.at === t + 1000).hat, 'santa', 'the hat is kept with the photo');
  assert.ok(!('hat' in photos.find(p => p.at === t + 2000)), 'no hat, no field');
  // after the holiday, and through a save and a backup, the photo still has its hat
  const later = E.migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(later.journal.northern_cardinal.photos.find(p => p.at === t + 1000).hat, 'santa');
  assert.equal(readImport(exportSave(later)).state.journal.northern_cardinal.photos.find(p => p.at === t + 1000).hat, 'santa');
  // an older photo with no hat loads unchanged; a hat the game doesn't know is dropped
  const raw = JSON.parse(JSON.stringify(s));
  raw.journal.northern_cardinal.photos.forEach(p => { if (p.at === t + 1000) p.hat = 'crown'; });
  const m = E.migrate(raw).journal.northern_cardinal.photos;
  assert.ok(!('hat' in m.find(p => p.at === t + 1000)), 'unknown hat dropped');
  assert.deepEqual(m.find(p => p.at === t + 2000), photos.find(p => p.at === t + 2000), 'older photo unchanged');
  void p2;
});

test('holidays: Easter and Lunar New Year move each year, worked out on the phone; Valentine\'s wins its three days', async () => {
  const { easterSunday, holidayDates } = await import('../js/data/holidays.js');
  for (const [y, m, d] of [[2026, 4, 5], [2027, 3, 28], [2028, 4, 16], [2029, 4, 1], [2030, 4, 21], [2038, 4, 25], [2049, 4, 18]]) assert.deepEqual(easterSunday(y), [m, d], `Easter ${y}`);
  const lny = HOLIDAY_BY_ID.lunar_new_year, easter = HOLIDAY_BY_ID.easter;
  assert.deepEqual(holidayDates(lny, 2027), [[2, 6], [2, 20]], 'fifteen days, to the lantern festival');
  assert.deepEqual(holidayDates(lny, 2028), [[1, 26], [2, 9]]);
  assert.equal(holidayDates(lny, 2051), null, 'past the table: not shown');
  assert.deepEqual(holidayDates(easter, 2027), [[3, 26], [3, 29]], 'Good Friday to Easter Monday');
  const r = 'english_hedgerow', on = (y, m, d) => holidayOn(r, local(y, m, d), null)?.id || null;
  assert.equal(on(2027, 2, 5), null);
  assert.equal(on(2027, 2, 6), 'lunar_new_year');
  assert.equal(on(2027, 2, 13), 'valentines', 'the hearts for their three days');
  assert.equal(on(2027, 2, 15), 'valentines');
  assert.equal(on(2027, 2, 16), 'lunar_new_year', 'then the lanterns come back');
  assert.equal(on(2027, 2, 20), 'lunar_new_year');
  assert.equal(on(2027, 2, 21), null);
  assert.equal(on(2027, 3, 25), null);
  assert.equal(on(2027, 3, 26), 'easter');
  assert.equal(on(2027, 3, 29), 'easter');
  assert.equal(on(2027, 3, 30), null);
  assert.equal(holidayOn(r, local(2027, 3, 27), { easter: false }), null, 'each has its own switch');
});

test('holidays: Valentine\'s, Lunar New Year and Easter dress every porch cleanly, with their motion', async () => {
  const { holidayFxSVG, holidayTapSpot } = await import('../js/art/scenery.js');
  const { dragonSVG } = await import('../js/art/dragon.js');
  for (const holiday of ['valentines', 'lunar_new_year', 'easter']) for (const regionId of SCENERY_REGIONS) for (const timeOfDay of TIMES_OF_DAY) {
    const what = `${holiday} ${regionId} ${timeOfDay}`, season = seasonsFor(regionId)[0];
    const plain = porchLayersSVG({ regionId, timeOfDay, season }), L = porchLayersSVG({ regionId, timeOfDay, season, holiday });
    assertClean(L.frame, what + ' frame'); assertClean(L.floor, what + ' floor');
    assert.ok(L.frame.includes({ valentines: 'stroke-dasharray="1.4 1.2"', lunar_new_year: 'stroke-dasharray="1.2 1"', easter: 'class="hol-wobble"' }[holiday]), `${what}: its centre piece on the beam`);
    if (!(holiday === 'lunar_new_year' && timeOfDay !== 'day' && timeOfDay !== 'dawn')) assert.ok(norm(L.floor) === norm(plain.floor), `${what}: nothing on the floor or the railing`);   // the lanterns' light stands in for the porch lights' glow on the boards
    // lanterns light the porch at night in place of the warm porch lights; the others keep the porch lights
    if (timeOfDay === 'night') assert.equal(L.frame.includes('#ffe39a'), holiday !== 'lunar_new_year', `${what}: porch lights`);
  }
  assert.ok(porchLayersSVG({ regionId: 'eastern_backyard', holiday: 'easter' }).frame.includes('class="hol-wobble"'), 'the centre egg can wobble');
  const tap = holidayTapSpot('eastern_backyard', 'easter');
  assert.ok(tap && tap.x > 0.2 && tap.x < 0.8 && tap.y > 0.05 && tap.y < 0.25, 'the egg tap spot sits under the beam');
  assert.equal(holidayTapSpot('eastern_backyard', 'valentines'), null);
  const fx = holidayFxSVG('valentines', { timeOfDay: 'dusk' });
  assertClean(fx, 'valentine petals'); assert.equal((fx.match(/class="sfx-fall"/g) || []).length, 9);
  assert.equal(holidayFxSVG('easter'), '');
  for (const flip of [false, true]) assertClean(dragonSVG({ flip, phase: 2 }), 'dragon');
});

test('holidays: May Day, World Migratory Bird Day, Pride and the Fourth of July come at their own homes, with their hats and fireworks', async () => {
  const { secondSaturday, hatsOn, fireworksOn } = await import('../js/data/holidays.js');
  for (const [y, m, d] of [[2027, 5, 8], [2027, 10, 9], [2028, 5, 13], [2026, 5, 9], [2026, 10, 10]]) assert.deepEqual(secondSaturday(y, m), [m, d], `second Saturday ${y}-${m}`);
  const on = (r, y, m, d, h = 12) => holidayOn(r, local(y, m, d, h), null)?.id || null;
  assert.equal(on('english_hedgerow', 2027, 4, 29), null); assert.equal(on('english_hedgerow', 2027, 4, 30), 'may_day'); assert.equal(on('english_hedgerow', 2027, 5, 2), 'may_day');
  assert.equal(on('eastern_backyard', 2027, 5, 1), null, 'May Day is the hedgerow\'s');
  assert.equal(on('rainforest_lodge', 2027, 5, 7), null); assert.equal(on('rainforest_lodge', 2027, 5, 8), 'migratory_bird_day'); assert.equal(on('rainforest_lodge', 2027, 5, 9), 'migratory_bird_day'); assert.equal(on('rainforest_lodge', 2027, 5, 10), null);
  assert.equal(on('rainforest_lodge', 2027, 10, 9), 'migratory_bird_day', 'and again in October'); assert.equal(on('outback_station', 2027, 10, 9), null);
  for (const r of ['eastern_backyard', 'pacific_coast', 'desert_canyon']) { assert.equal(on(r, 2027, 6, 1), 'pride'); assert.equal(on(r, 2027, 6, 30), 'pride'); assert.equal(on(r, 2027, 7, 3), 'fourth_of_july'); assert.equal(on(r, 2027, 7, 6), null); }
  for (const r of ['english_hedgerow', 'rainforest_lodge', 'outback_station']) { assert.equal(on(r, 2027, 6, 15), null, `no Pride at ${r}`); assert.equal(on(r, 2027, 7, 4), null); }
  // hats go with their holiday's days and homes
  assert.deepEqual(hatsOn('english_hedgerow', local(2027, 5, 1), null), ['flower_crown']);
  assert.deepEqual(hatsOn('eastern_backyard', local(2027, 5, 1), null), []);
  assert.deepEqual(hatsOn('rainforest_lodge', local(2027, 10, 10), null), ['birder_hat']);
  assert.deepEqual(hatsOn('desert_canyon', local(2027, 6, 12), null), ['rainbow_bow']);
  assert.deepEqual(hatsOn('pacific_coast', local(2027, 7, 4), null), ['top_hat']);
  assert.deepEqual(hatsOn('pacific_coast', local(2027, 7, 4), { fourth_of_july: false }), [], 'off with its switch');
  // fireworks: the night of the Fourth only, from dusk into the small hours of the 5th
  const fw = (m, d, h) => fireworksOn('eastern_backyard', local(2027, m, d, h), null)?.holiday || null;
  assert.equal(fw(7, 4, 3), null, 'not the night before'); assert.equal(fw(7, 4, 12), null); assert.equal(fw(7, 4, 21), 'fourth_of_july'); assert.equal(fw(7, 5, 1), 'fourth_of_july'); assert.equal(fw(7, 5, 21), null); assert.equal(fw(7, 3, 22), null);
  assert.equal(fireworksOn('english_hedgerow', local(2027, 7, 4, 22), null), null);
});

test('holidays: batch 2 dresses its porches cleanly, with the hats drawn and the flock', async () => {
  const { flockSVG } = await import('../js/art/scenery.js');
  const { birdSVG } = await import('../js/art/bird.js');
  const homes = { may_day: ['english_hedgerow'], migratory_bird_day: ['rainforest_lodge'], pride: ['eastern_backyard', 'pacific_coast', 'desert_canyon'], fourth_of_july: ['eastern_backyard', 'pacific_coast', 'desert_canyon'] };
  for (const [holiday, regions] of Object.entries(homes)) for (const regionId of regions) for (const timeOfDay of TIMES_OF_DAY) {
    const what = `${holiday} ${regionId} ${timeOfDay}`, season = seasonsFor(regionId)[0];
    const plain = porchLayersSVG({ regionId, timeOfDay, season }), L = porchLayersSVG({ regionId, timeOfDay, season, holiday });
    assertClean(L.frame, what + ' frame'); assertClean(L.floor, what + ' floor');
    assert.ok(L.frame.length > plain.frame.length + 3000, `${what}: decorations on the beam`);
    assert.ok(norm(L.floor) === norm(plain.floor), `${what}: nothing on the floor or the railing`);
    if (timeOfDay === 'night') assert.ok(L.frame.includes('#ffe39a'), `${what}: the porch lights stay`);
  }
  assert.ok(porchLayersSVG({ regionId: 'english_hedgerow', holiday: 'may_day' }).frame.includes('class="hol-sway"'), 'May ribbons sway');
  assert.ok(porchLayersSVG({ regionId: 'rainforest_lodge', holiday: 'migratory_bird_day' }).frame.includes('class="hol-turn"'), 'paper birds turn');
  for (const flip of [false, true]) assertClean(flockSVG({ flip, seed: 3 }), 'flock');
  for (const hat of ['flower_crown', 'rainbow_bow', 'top_hat', 'birder_hat', 'witch_hat']) {
    const s = birdSVG('northern_cardinal', { pose: 'perch', size: 80, hat });
    assertClean(s, hat); assert.ok(s.includes('class="bird-hat"'), `${hat} drawn`);
  }
  assert.ok(!birdSVG('northern_cardinal', { pose: 'perch', size: 80, hat: 'nope' }).includes('bird-hat'), 'an unknown hat draws nothing');
});

test('holidays: Wattle Day, the Day of the Dead, Diwali and Halloween: dates, homes, who wins where they meet', async () => {
  const { holidayDates, hatsOn } = await import('../js/data/holidays.js');
  const on = (r, y, m, d) => holidayOn(r, local(y, m, d), null)?.id || null;
  assert.equal(on('outback_station', 2027, 9, 1), 'wattle_day'); assert.equal(on('outback_station', 2027, 9, 8), null); assert.equal(on('english_hedgerow', 2027, 9, 3), null);
  assert.deepEqual(holidayDates(HOLIDAY_BY_ID.diwali, 2026), [[11, 6], [11, 10]], 'five days round the main day');
  assert.deepEqual(holidayDates(HOLIDAY_BY_ID.diwali, 2031), [[11, 12], [11, 16]]);
  assert.equal(holidayDates(HOLIDAY_BY_ID.diwali, 2044), null, 'past the table: not shown');
  assert.equal(on('english_hedgerow', 2026, 11, 8), 'diwali');
  assert.equal(on('eastern_backyard', 2028, 10, 28), 'halloween');
  // 2027: Diwali (October 27 to 31) inside the Halloween week: Diwali wins its days, but October 31 is Halloween
  assert.equal(on('pacific_coast', 2027, 10, 26), 'halloween');
  assert.equal(on('pacific_coast', 2027, 10, 27), 'diwali');
  assert.equal(on('pacific_coast', 2027, 10, 30), 'diwali');
  assert.equal(on('pacific_coast', 2027, 10, 31), 'halloween');
  assert.equal(holidayOn('pacific_coast', local(2027, 10, 31), { halloween: false })?.id, 'diwali', 'Halloween switched off: Diwali');
  assert.equal(on('desert_canyon', 2032, 11, 1), 'day_of_the_dead', 'the Day of the Dead over Diwali at the canyon');
  assert.equal(on('eastern_backyard', 2032, 11, 1), 'diwali');
  assert.equal(on('outback_station', 2026, 11, 1), null);
  assert.deepEqual(hatsOn('english_hedgerow', local(2028, 10, 29), null), ['witch_hat']);
});

test('holidays: batch 3 dresses its porches cleanly, with its motion', async () => {
  const { holidayFxSVG, batsSVG, witchSVG, moonSpot } = await import('../js/art/scenery.js');
  const homes = { wattle_day: ['outback_station'], day_of_the_dead: ['desert_canyon'], diwali: SCENERY_REGIONS, halloween: SCENERY_REGIONS };
  for (const [holiday, regions] of Object.entries(homes)) for (const regionId of regions) for (const timeOfDay of TIMES_OF_DAY) {
    const what = `${holiday} ${regionId} ${timeOfDay}`, season = seasonsFor(regionId)[0];
    const plain = porchLayersSVG({ regionId, timeOfDay, season }), L = porchLayersSVG({ regionId, timeOfDay, season, holiday });
    assertClean(L.frame, what + ' frame'); assertClean(L.floor, what + ' floor');
    assert.ok(L.frame.length > plain.frame.length + 3000, `${what}: decorations on the beam`);
    assert.ok(norm(L.floor) === norm(plain.floor), `${what}: nothing on the floor or the railing`);
    if (timeOfDay === 'night') assert.ok(L.frame.includes('#ffe39a'), `${what}: the porch lights stay`);
    if (timeOfDay === 'night' && (holiday === 'diwali' || holiday === 'halloween')) assert.ok(L.frame.includes('hol-flicker'), `${what}: its lantern flickers after dark`);
  }
  const fx = holidayFxSVG('day_of_the_dead', { timeOfDay: 'day' });
  assertClean(fx, 'marigold petals'); assert.equal((fx.match(/class="sfx-fall"/g) || []).length, 10); assert.equal((fx.match(/class="hol-drift"/g) || []).length, 3, 'three monarchs by day');
  assert.equal((holidayFxSVG('day_of_the_dead', { timeOfDay: 'night' }).match(/class="hol-drift"/g) || []).length, 0, 'no butterflies at night');
  for (const flip of [false, true]) { assertClean(batsSVG({ flip, seed: 2 }), 'bats'); assertClean(witchSVG({ flip }), 'witch'); }
  const m = moonSpot('pacific_coast'); assert.ok(m.x > 0.4 && m.x < 0.8 && m.y > 0.05 && m.y < 0.3);
});

test('holidays: Bonfire Night, Thanksgiving and Hanukkah: dates worked out on the phone, who wins, Hanukkah off at first', async () => {
  const { hanukkahFirstCandle, hanukkahNight, thanksgiving, fireworksOn, holidayDates } = await import('../js/data/holidays.js');
  for (const [y, m, d] of [[2024, 12, 25], [2025, 12, 14], [2026, 12, 4], [2027, 12, 24], [2028, 12, 12], [2029, 12, 1], [2030, 12, 20], [2031, 12, 9]]) assert.deepEqual(hanukkahFirstCandle(y), [m, d], `Hanukkah ${y} (hebcal.com)`);
  for (const [y, d] of [[2026, 26], [2027, 25], [2028, 23], [2029, 22], [2030, 28]]) assert.deepEqual(thanksgiving(y), [11, d], `Thanksgiving ${y}`);
  assert.deepEqual(holidayDates(HOLIDAY_BY_ID.thanksgiving, 2026), [[11, 23], [11, 29]], 'the week round it');
  assert.equal(hanukkahNight(local(2026, 12, 4)), 1); assert.equal(hanukkahNight(local(2026, 12, 11)), 8); assert.equal(hanukkahNight(local(2026, 12, 12)), 0);
  assert.equal(hanukkahNight(local(2028, 1, 1)), 0); assert.equal(hanukkahNight(local(2027, 12, 31)), 8, 'the eighth night of 2027 falls on December 31');
  assert.equal(HOLIDAY_BY_ID.hanukkah.defaultOn, false, 'a switch that starts off (Monti: "Hanukkah could be a toggle option")');
  const on = (r, y, m, d, p = null) => holidayOn(r, local(y, m, d), p)?.id || null, hk = { hanukkah: true };
  assert.equal(on('eastern_backyard', 2026, 12, 5), null, 'off until turned on');
  assert.equal(on('eastern_backyard', 2026, 12, 5, hk), 'hanukkah');
  assert.equal(on('eastern_backyard', 2027, 12, 24), 'christmas');
  assert.equal(on('eastern_backyard', 2027, 12, 24, hk), 'hanukkah', 'turned on, Hanukkah wins its nights over Christmas');
  assert.equal(on('eastern_backyard', 2027, 12, 28, hk), 'hanukkah', 'and keeps all eight nights over New Year');
  assert.equal(on('eastern_backyard', 2028, 1, 1, hk), 'new_year');
  assert.equal(on('eastern_backyard', 2027, 12, 28), 'new_year', 'switched off, New Year as usual');
  assert.equal(fireworksOn('eastern_backyard', local(2027, 12, 31, 23), hk)?.holiday, 'new_year', "New Year's fireworks over a Hanukkah porch");
  assert.equal(fireworksOn('eastern_backyard', local(2027, 12, 30, 23), hk), null);
  assert.equal(on('english_hedgerow', 2029, 11, 3), 'diwali'); assert.equal(on('english_hedgerow', 2029, 11, 4), 'bonfire_night', 'Bonfire Night over Diwali');
  assert.equal(on('eastern_backyard', 2029, 11, 4), 'diwali');
  assert.equal(on('pacific_coast', 2026, 11, 26), 'thanksgiving'); assert.equal(on('english_hedgerow', 2026, 11, 26), null);
  assert.equal(fireworksOn('english_hedgerow', local(2026, 11, 5, 20), null)?.holiday, 'bonfire_night');
  assert.equal(fireworksOn('english_hedgerow', local(2026, 11, 5, 12), null), null);
});

test('holidays: batch 4 dresses its porches cleanly; the menorah lights one more candle each night', async () => {
  const { holidayFxSVG } = await import('../js/art/scenery.js');
  const homes = { bonfire_night: ['english_hedgerow'], thanksgiving: ['eastern_backyard', 'pacific_coast', 'desert_canyon'], hanukkah: SCENERY_REGIONS };
  for (const [holiday, regions] of Object.entries(homes)) for (const regionId of regions) for (const timeOfDay of TIMES_OF_DAY) {
    const what = `${holiday} ${regionId} ${timeOfDay}`, season = seasonsFor(regionId)[0];
    const plain = porchLayersSVG({ regionId, timeOfDay, season }), L = porchLayersSVG({ regionId, timeOfDay, season, holiday });
    assertClean(L.frame, what + ' frame'); assertClean(L.floor, what + ' floor');
    assert.ok(L.frame.length > plain.frame.length + 600, `${what}: decorations on the beam`);
    assert.ok(norm(L.floor) === norm(plain.floor), `${what}: nothing on the floor or the railing`);
    if (timeOfDay === 'night') assert.ok(L.frame.includes('#ffe39a'), `${what}: the porch lights stay`);
  }
  const flames = (night) => (porchLayersSVG({ regionId: 'eastern_backyard', holiday: 'hanukkah', night }).frame.match(/class="hol-flame"/g) || []).length;
  assert.equal(flames(1), 2, 'night one: one candle and the helper'); assert.equal(flames(5), 6); assert.equal(flames(8), 9); assert.equal(flames(undefined), 9, 'all eight by default (the preview)');
  for (const view of ['english_hedgerow', 'hedgerow_village', 'hedgerow_seaside']) { const b = holidayFxSVG('bonfire_night', { timeOfDay: 'night', view }); assertClean(b, 'bonfire ' + view); assert.ok(b.includes('bn-fire'), 'a bonfire out in the view after dark'); }
  assert.equal(holidayFxSVG('bonfire_night', { timeOfDay: 'day' }), '', 'not by day');
  assert.ok(porchLayersSVG({ regionId: 'english_hedgerow', timeOfDay: 'night', holiday: 'bonfire_night' }).frame.includes('hol-crackle'), 'a lit sparkler after dark');
  assert.ok(!porchLayersSVG({ regionId: 'english_hedgerow', timeOfDay: 'day', holiday: 'bonfire_night' }).frame.includes('hol-crackle'));
  const fx = holidayFxSVG('thanksgiving', { timeOfDay: 'dusk' }); assertClean(fx, 'leaves'); assert.equal((fx.match(/class="sfx-fall"/g) || []).length, 9);
});

// Hints on the Travel desk at holidays other homes keep (1.27.0; Monti: "Can we drop some hints if there are holidays
// going on in other places? Maybe in the travel tab it says something about active holidays or upcoming ones?").
test('holiday hints: other homes\' holidays on now or soon, never the home\'s own, each with a short "about"', async () => {
  const { holidayHints } = await import('../js/data/holidays.js');
  for (const h of HOLIDAYS) {
    assert.ok(typeof h.about === 'string' && h.about.length > 40 && h.about.length <= 190, `${h.id}: a short about`);
    assert.doesNotMatch(h.about, /undefined|TODO/);
  }
  const ids = (r, t, p) => holidayHints(r, t, p).map((x) => `${x.holiday.id}${x.now ? '*' : ''}`);
  // June at the hedgerow: Pride is on in the US homes, the Fourth of July is three weeks off
  assert.deepEqual(ids('english_hedgerow', local(2027, 6, 10)), ['pride*', 'fourth_of_july']);
  // the same day in the US: those are on the porch already, so nothing to hint at but the next of the rest
  assert.deepEqual(ids('eastern_backyard', local(2027, 6, 10)), ['wattle_day']);
  // late October in the outback: the Day of the Dead, Bonfire Night and Thanksgiving coming (Halloween and Diwali are everywhere)
  assert.deepEqual(ids('outback_station', local(2027, 10, 28)), ['day_of_the_dead', 'bonfire_night', 'thanksgiving']);
  const p = holidayHints('outback_station', local(2027, 10, 28))[0];
  assert.deepEqual(p.regions, ['desert_canyon']);
  assert.equal(p.inDays, 4);
  assert.equal(p.from, new Date(2027, 10, 1).getTime());
  assert.equal(p.to, new Date(2027, 10, 2).getTime());
  // Hanukkah starts off, so it is hinted at everywhere until the player chooses
  const hk = holidayHints('pacific_coast', local(2027, 12, 26)).find((x) => x.holiday.id === 'hanukkah');
  assert.ok(hk && hk.now && hk.regions === 'all');
  assert.ok(!holidayHints('pacific_coast', local(2027, 12, 26), { hanukkah: true }).some((x) => x.holiday.id === 'hanukkah'), 'switched on: on the porch already');
  assert.ok(!holidayHints('pacific_coast', local(2027, 12, 26), { hanukkah: false }).some((x) => x.holiday.id === 'hanukkah'), 'switched off: the player chose');
  // every holiday switched off: no hints at all
  assert.deepEqual(holidayHints('english_hedgerow', local(2027, 6, 10), { all: false }), []);
  // never empty while holidays are on: with nothing within the month, the next one is named
  for (const r of SCENERY_REGIONS) for (let m = 1; m <= 12; m++) assert.ok(holidayHints(r, local(2027, m, 15)).length >= 1, `${r} in month ${m}`);
});

test('holiday hints on the Travel desk: names, places, dates and the about line, nothing unfilled', async () => {
  const { holidaysHTML } = await import('../js/screens/travel.js');
  const s = E.createInitialState(local(2027, 6, 10), 7);
  s.homeRegion = 'english_hedgerow';
  const html = holidaysHTML(s, local(2027, 6, 10));
  assert.match(html, /Holidays elsewhere/);
  assert.match(html, /<b>Pride<\/b>.*On now/s);
  assert.match(html, /At Eastern Backyard, Pacific Coast and Desert Canyon &middot; till June 30/);
  assert.match(html, /<b>Fourth of July<\/b>.*in 23 days/s);
  assert.match(html, /July 3 to 5/);
  assert.match(html, /Stonewall/);
  assert.match(html, /Move house/);
  assert.doesNotMatch(html, /undefined|null|NaN/);
  s.holidays = { all: false };
  assert.equal(holidaysHTML(s, local(2027, 6, 10)), '', 'hidden while every holiday is off');
  s.holidays = null; s.homeRegion = 'pacific_coast';
  const hk = holidaysHTML(s, local(2027, 12, 26));
  assert.match(hk, /Everywhere, but off on your porch/);
  assert.match(hk, /Turn it on in Settings/);
});
