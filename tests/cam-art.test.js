// The feeder cam's art contract: real bird sizes, every setup framed inside the cam, every place drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BIRDS } from '../js/data/birds.js';
import { STREAM_STAGES, STREAM_LOCATIONS, STREAM_VESSELS } from '../js/data/items.js';
import { camBirdW, camBirdCm, camBirdLen, camCritterW, camSlotBox, camSlotPos, camPerchPoints, vesselSVG, camLayerSVG, camMomentSVG } from '../js/art/items.js';
import { camPlaceSVG, camPlaceFrontSVG, camPlaceLight } from '../js/art/scenery.js';

test('cam art: every bird is drawn by its real size (a wren or goldfinch clearly smaller than a cardinal or jay, a dove bigger)', () => {
  for (const b of BIRDS) assert.ok(camBirdCm(b.id) >= 7 && camBirdCm(b.id) <= 60, `${b.id} has a real length`);
  const w = id => camBirdW(id, 1);
  assert.ok(w('american_goldfinch') < 0.8 * w('northern_cardinal'));
  assert.ok(w('carolina_wren') < 0.8 * w('blue_jay'));
  assert.ok(w('mourning_dove') > w('northern_cardinal'));
  assert.ok(w('ruby_throated_hummingbird') < w('black_capped_chickadee'));
  assert.ok(w('pileated_woodpecker') > w('blue_jay'));
  // the drawn bird itself (not its art box) is on a straight line with its real length: no squeezing toward the middle
  const L = id => camBirdLen(id, 1);
  assert.ok(L('american_goldfinch') < 0.6 * L('northern_cardinal'), 'a goldfinch is about half a cardinal');
  assert.ok(L('carolina_wren') <= 0.45 * L('mourning_dove') && L('american_goldfinch') <= 0.45 * L('mourning_dove'), 'a wren or goldfinch is under half a dove');
  assert.ok(L('ruby_throated_hummingbird') <= 0.3 * L('mourning_dove'), 'a hummingbird is about a quarter to a third of a dove');
  for (const b of BIRDS) for (const c of BIRDS) if (camBirdCm(b.id) < camBirdCm(c.id)) assert.ok(L(b.id) < L(c.id), `${b.id} is drawn smaller than ${c.id}`);
  // critters by their real size: a chipmunk about a dove's length, a squirrel about half as long again (art box fill 0.68)
  const crit = k => camCritterW(k, 1) * 0.68;
  assert.ok(crit('chipmunk') > 0.75 * L('mourning_dove') && crit('chipmunk') < 1.1 * L('mourning_dove'), 'a chipmunk is about a dove');
  assert.ok(crit('grey_squirrel') > 1.15 * L('mourning_dove') && crit('grey_squirrel') < 1.6 * L('mourning_dove'), 'a grey squirrel is longer than a dove');
  assert.ok(crit('red_squirrel') > crit('chipmunk') && crit('red_squirrel') < crit('grey_squirrel'));
  // against the first simple feeder: even the biggest guest is narrower than the bark canoe it sits on, a cardinal well under half of it
  const tray = STREAM_STAGES.find(s => s.id === 'tray'), front = tray.slots.findIndex(sl => sl.layer === 'front');
  const canoe = camSlotBox(tray, front).w, s = camSlotPos(tray, front).s;
  assert.ok(camBirdLen('northern_cardinal', s) < 0.6 * canoe, 'a cardinal is well under the canoe');
  for (const b of BIRDS) assert.ok(camBirdLen(b.id, s) < canoe, `${b.id} fits on the canoe`);
});

test('cam art: every setup is framed inside the cam, the back layer smaller than the front, few vessels', () => {
  for (const st of STREAM_STAGES) {
    assert.ok(st.slots.length <= 5, `${st.id}: at most five vessels, a composed picture`);
    const fronts = st.slots.map((sl, k) => k).filter(k => st.slots[k].layer === 'front');
    const backs = st.slots.map((sl, k) => k).filter(k => st.slots[k].layer === 'back');
    assert.ok(fronts.length <= 2 && backs.length <= 3);
    for (const k of st.slots.keys()) {
      const b = camSlotBox(st, k);
      assert.ok(b.x - b.w / 2 >= -12 && b.x + b.w / 2 <= 412, `${st.id} slot ${k} is in frame (${Math.round(b.x - b.w / 2)}..${Math.round(b.x + b.w / 2)})`);
    }
    if (backs.length) assert.ok(camSlotPos(st, backs[0]).s < camSlotPos(st, fronts[0]).s, `${st.id}: the back layer is further away`);
    // front vessels never overlap each other
    const fb = fronts.map(k => camSlotBox(st, k)).sort((a, b) => a.x - b.x);
    for (let i = 1; i < fb.length; i++) assert.ok(fb[i - 1].x + fb[i - 1].w / 2 <= fb[i].x - fb[i].w / 2 + 12, `${st.id}: front vessels side by side`);
    const svg = camLayerSVG({ stage: st, layer: 'front', vessels: st.slots.map(sl => sl.v) });
    assert.ok(svg.startsWith('<svg') && svg.includes('data-slot'));
  }
  for (const v of STREAM_VESSELS) assert.ok(vesselSVG(v.id).startsWith('<svg'));
});

test('cam art: each place dresses the stand its own way (front and back), and waiting perches are in frame', () => {
  for (const st of STREAM_STAGES) {
    const vessels = st.slots.map(sl => sl.v);
    for (const layer of ['front', 'back']) {
      const svgs = STREAM_LOCATIONS.map(l => camLayerSVG({ stage: st, layer, vessels, place: l.id }).replace(/\b(c|v)\d+/g, ''));
      assert.equal(new Set(svgs).size, STREAM_LOCATIONS.length, `${st.id} ${layer}: three places, three different stands`);
    }
    for (const p of camPerchPoints(st)) assert.ok(p.x >= 0 && p.x <= 400 && p.y > 60 && p.y < 300 && ['front', 'back'].includes(p.layer), `${st.id} perch in frame`);
  }
});

test('cam art: the Back Garden is the garden of home (each home region has its own)', () => {
  const regs = ['eastern_backyard', 'pacific_coast', 'desert_canyon', 'english_hedgerow', 'rainforest_lodge', 'outback_station'];
  const gs = regs.map(r => camPlaceSVG('backyard', { regionId: r, timeOfDay: 'day' }).replace(/\bcp\d+/g, ''));
  assert.equal(new Set(gs).size, regs.length);
});

test('cam art: each place has its own backdrop, lens frame and light', () => {
  const bgs = STREAM_LOCATIONS.map(l => camPlaceSVG(l.id, { regionId: 'eastern_backyard', timeOfDay: 'day' }));
  assert.equal(new Set(bgs).size, STREAM_LOCATIONS.length);
  for (const l of STREAM_LOCATIONS) {
    assert.ok(camPlaceFrontSVG(l.id).startsWith('<svg'));
    const li = camPlaceLight(l.id, 'day');
    assert.ok(typeof li.filter === 'string' && typeof li.overlay === 'string');
  }
  assert.notEqual(camPlaceLight('deep_forest').filter, camPlaceLight('woodland_edge').filter);
  for (const k of ['deer', 'butterfly', 'butterfly_blue']) assert.ok(camMomentSVG(k).startsWith('<svg'));
});
