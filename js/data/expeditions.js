// Porchlight Birds — expeditions: travel-only places where you go looking for extremely rare birds.
// Monti, 2026-12-22: "destinations that aren't tied to regional start locations but you can try to find extremely rare birds".
//
// Expedition birds are NOT in BIRDS (js/data/birds.js). They never visit the porch or the livestream, never go on the
// home list or into state.journal, and no roster, region, stream, grant or reserve rule ever sees them. They live in
// this file and in their own state (state.expedition, state.expeditions, state.expeditionLog; see docs/ENGINE.md,
// "Expeditions"). Ids here are final once shipped: saves key off them.
//
// Expedition: { id, name, tagline, travelNote, palette {sky, ground, accent}, fare {coins, feathers}, durationMs,
//               guide {trinkets}, legend (species id), birds (species ids in display order, legend first) }
// Bird: { id, name, sci, expedition, size ('s'|'m'|'l'|'xl'), legend, find (base chance to be found on one
//         expedition), gear (camera item id whose ownership raises the chance, or null), blurb, funFact (true),
//         call, keepsake {id, name, note} (given on the first find), souvenir {id, name, note} (legend only:
//         a purely decorative porch keepsake), clues [text] (legend only: diary notes, one per clue in order, at least TUNING.expedition.pityClues) }

const HOUR = 60 * 60 * 1000;

export const EXPEDITIONS = [
  {
    id: 'hokkaido_marsh',
    name: 'Hokkaido Winter Marsh',
    tagline: 'Snow on the reeds, steam on the river, and cranes dancing in the cold.',
    travelNote: 'Two pairs of socks and a hand warmer in every pocket. The cranes dance at the sanctuary by day; the owls only come down to the stream after dark, so bring a flask.',
    palette: { sky: '#dce6ef', ground: '#f3f5f7', accent: '#c8323c' },
    fare: { coins: 500, feathers: 1 },
    durationMs: 8 * HOUR,
    guide: { trinkets: 60 },
    legend: 'blakistons_fish_owl',
    birds: ['blakistons_fish_owl', 'red_crowned_crane', 'whooper_swan', 'stellers_sea_eagle', 'crested_kingfisher', 'ural_owl'],
  },
];

export const EXPEDITION_BIRDS = [
  {
    id: 'blakistons_fish_owl',
    name: "Blakiston's Fish Owl",
    sci: 'Ketupa blakistoni',
    expedition: 'hokkaido_marsh',
    size: 'xl',
    legend: true,
    find: 0.04,
    gear: 'trail_cam',
    blurb: 'Late at night in the hide beside the stream, tea long gone cold. Then something as big as a fire hydrant, with ear tufts, dropped onto the bank, stared at me with yellow eyes, and waded in for its supper like it owned the river. It does.',
    funFact: 'A pair sings a duet: the male hoots twice and the female answers once, so close together that it can sound like a single owl.',
    call: 'boo-boo... boo',
    keepsake: {
      id: 'fish_owl_down',
      name: 'Fish owl down',
      note: 'A soft brown tuft caught on a snowy branch above the stream. I wrapped it in my scarf for the whole trip home.',
    },
    // clue notes, one per clue in order (the nth clue gets clues[n - 1]); at least TUNING.expedition.pityClues of them
    clues: [
      'Fish scales scattered on the snowy bank, each one tiny and glinting in the torchlight. Trout, the guesthouse owner said. Something ate well here last night.',
      'Huge prints in the snow at the stream edge, two toes pointing forward and two back. I put my glove beside one for scale and laughed out loud.',
      'A pellet under the big elm, longer than my finger and packed with fish bones. In spring, the guesthouse owner said, there is a frog\'s leg or two in them as well.',
      'A char as long as my forearm, dropped on the ice by the open water, with four deep talon holes across its back. Whatever dropped it is strong enough to fly off with a fish that size.',
      'A huge brown feather with dark bars, caught on the hide window. It is stiffer than an owl feather should be: the fish can\'t hear it coming, the guesthouse owner said, so it never needed to fly quietly. Far too big for the Ural owl.',
      'The recorder caught a deep double hoot at 2 a.m., then a single answer, so close together they sounded like one bird. Two of them. Close.',
      'The guesthouse owner showed me the hollow in an old riverside tree where a pair raised a chick last spring. There are fewer than a hundred pairs in all of Japan. One more night, she said.',
    ],
    souvenir: {
      id: 'carved_fish_owl',
      name: 'Carved fish owl',
      note: 'A little wooden owl carved in Hokkaido, ear tufts and all. The Ainu call the fish owl Kotan kor kamuy, the god who protects the village, and now it sits on the porch rail and keeps an eye on the feeder for me.',
    },
  },
  {
    id: 'red_crowned_crane',
    name: 'Red-crowned Crane',
    sci: 'Grus japonensis',
    expedition: 'hokkaido_marsh',
    size: 'xl',
    legend: false,
    find: 0.9,
    gear: null,
    blurb: 'Two of them bowed, leapt and flung snow at each other while a whole row of photographers forgot to breathe. Then they went back to eating corn as if nothing had happened. I clapped. One of them looked at me.',
    funFact: 'The red cap on its head is bare skin, not feathers.',
    call: 'kerr-OOO! kerr-OOO!',
    keepsake: {
      id: 'crane_plume',
      name: "Crane's black-tipped feather",
      note: 'Drifted across the snow in the middle of the dance and landed on my boot. I am choosing to believe it was on purpose.',
    },
  },
  {
    id: 'whooper_swan',
    name: 'Whooper Swan',
    sci: 'Cygnus cygnus',
    expedition: 'hokkaido_marsh',
    size: 'xl',
    legend: false,
    find: 0.8,
    gear: null,
    blurb: 'A whole flotilla of them dozing on the one stretch of lake that steams instead of freezing. Every so often one wakes up, says something loud and brassy, and they all have to discuss it.',
    funFact: 'Its bugling call is helped by a windpipe that loops inside its breastbone before it reaches the lungs.',
    call: 'whoop-a, whoop-a!',
    keepsake: {
      id: 'swan_quill',
      name: 'White swan quill',
      note: 'Picked up at the edge of the warm water, where the swans sleep with their beaks tucked under a wing.',
    },
  },
  {
    id: 'stellers_sea_eagle',
    name: "Steller's Sea Eagle",
    sci: 'Haliaeetus pelagicus',
    expedition: 'hokkaido_marsh',
    size: 'xl',
    legend: false,
    find: 0.6,
    gear: 'zoom_lens',
    blurb: 'Out on the drift ice before dawn, an eagle with a huge yellow-orange beak sat on a floe and glared at the sunrise. It did not care about me in the slightest. I have never felt so small or so happy.',
    funFact: 'It breeds in the Russian Far East, and many spend the winter on the drift ice off the Shiretoko Peninsula in Hokkaido.',
    call: 'kyow-kyow-kyow',
    keepsake: {
      id: 'drift_ice_postcard',
      name: 'Drift-ice postcard',
      note: 'From the harbour shop: an eagle on a floe, colours faded by years in the window. Exactly what I saw, minus the cold toes.',
    },
  },
  {
    id: 'crested_kingfisher',
    name: 'Crested Kingfisher',
    sci: 'Megaceryle lugubris',
    expedition: 'hokkaido_marsh',
    size: 'l',
    legend: false,
    find: 0.3,
    gear: 'tripod',
    blurb: 'A speckled black-and-white bird with a crest like a bad haircut, sitting dead still over a fast grey river. I waited an hour for it to dive. It dove the moment I reached for my tea.',
    funFact: 'It is the largest kingfisher in Japan, and it hunts fish in fast mountain rivers.',
    call: 'kyara-kyara!',
    keepsake: {
      id: 'speckled_crest_feather',
      name: 'Speckled crest feather',
      note: 'Black, with neat white spots like snow on a dark coat. Found on a rock in the middle of the river. My boot is still wet.',
    },
  },
  {
    id: 'ural_owl',
    name: 'Ural Owl',
    sci: 'Strix uralensis',
    expedition: 'hokkaido_marsh',
    size: 'l',
    legend: false,
    find: 0.25,
    gear: 'parabolic_mic',
    blurb: 'A pale round face in a hollow tree, the colour of old snow, eyes shut as though I were too dull to wake up for. I heard it long before I saw it: a deep hoot from the dark birches.',
    funFact: 'Ural owls defend their nests fiercely and will strike at people who come too close.',
    call: 'WHOO-hu... hu-WHOO-hu',
    keepsake: {
      id: 'owl_pellet',
      name: 'Tidy owl pellet',
      note: 'Grey, neat, and wrapped in a tissue. I am keeping it. Nobody can stop me.',
    },
  },
];

export const EXPEDITION_BY_ID = Object.assign(Object.create(null), Object.fromEntries(EXPEDITIONS.map((x) => [x.id, x])));
export const EXPEDITION_BIRD_BY_ID = Object.assign(Object.create(null), Object.fromEntries(EXPEDITION_BIRDS.map((b) => [b.id, b])));
