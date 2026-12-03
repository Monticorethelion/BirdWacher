// Porchlight Birds — item catalogue (owned by the engine part).
// Ids and categories are fixed by docs/ARCHITECTURE.md. Names, notes, prices and effects live here.
// Effect fields by category (see docs/ENGINE.md, "Items"):
//   feeder:    capacity (seed units it holds), perches (birds it seats), accepts (seed ids), draw (traffic multiplier)
//   seed:      bagUnits (units per purchase), giftMult (birds leave more after good food), free (never runs out),
//              show {hype, tips, clip, bite, pay, mood}: how it plays on the feeder livestream stage (see STREAM below);
//              pay = coins the viewers chip in for every scoop of it a guest eats on camera (the 'snack fund')
//   furniture: comfort (stay-time multiplier for a bird sitting on it), seats (birds it seats, default 1)
//   toy:       play (extra chance of a trinket from a bird that sat on it), seats (default 1)
//   camera:    photo {body, lens, steady} quality parts, autoPhoto (trail cam), stream (subscriber-gain bonus)
// Price keys: coins, trinkets, feathers. A missing key means 0. An empty price is free.

export const ITEMS = [
  // ───────────── feeders (coins) ─────────────
  { id: 'tray_feeder', category: 'feeder', name: 'Tray Feeder', starter: true,
    desc: 'A plain cedar tray on a chain. Nothing fancy, everybody welcome.',
    price: {}, capacity: 180, perches: 2, draw: 1, accepts: ['mixed_seed', 'sunflower', 'mealworms'] },
  { id: 'tube_feeder', category: 'feeder', name: 'Tube Feeder',
    desc: 'Six little ports and six little perches. The finches queue like it is a bakery.',
    price: { coins: 200 }, capacity: 240, perches: 3, draw: 1.1, accepts: ['mixed_seed', 'sunflower', 'nyjer'] },
  { id: 'suet_cage', category: 'feeder', name: 'Suet Cage',
    desc: 'A wire cage for the greasy good stuff. Woodpeckers hang off it upside down.',
    price: { coins: 380 }, capacity: 240, perches: 2, draw: 1.05, accepts: ['suet_cake'] },
  { id: 'fruit_spike', category: 'feeder', name: 'Fruit Spike',
    desc: 'Two pegs for orange halves and a dish underneath. Sticky, cheerful, worth it.',
    price: { coins: 450 }, capacity: 220, perches: 2, draw: 1.05, accepts: ['orange_halves', 'mealworms'] },
  { id: 'nectar_feeder', category: 'feeder', name: 'Nectar Feeder',
    desc: 'Red glass, four tiny flowers. I rinse it out more often than my own teacup.',
    price: { coins: 520 }, capacity: 240, perches: 3, draw: 1.05, accepts: ['nectar'] },
  { id: 'hopper_feeder', category: 'feeder', name: 'Hopper Feeder',
    desc: 'A little barn with a roof that lifts. Holds enough to last me through a long lie-in.',
    price: { coins: 820 }, capacity: 360, perches: 4, draw: 1.2, accepts: ['mixed_seed', 'sunflower', 'mealworms'] },

  // ───────────── seed (coins, consumable; one purchase = bagUnits) ─────────────
  { id: 'mixed_seed', category: 'seed', name: 'Mixed Seed', starter: true, free: true,
    desc: 'The big sack by the door. Millet, cracked corn, a bit of everything. It never seems to run out.',
    price: {}, bagUnits: 100, giftMult: 1,
    show: { hype: 0.7, tips: 0.7, clip: 0.7, bite: 1, pay: 0.05, mood: 'cozy' } },
  { id: 'sunflower', category: 'seed', name: 'Black Sunflower',
    desc: 'Oily black seeds. The posh birds will not get out of bed for less.',
    price: { coins: 24 }, bagUnits: 100, giftMult: 1.25,
    show: { hype: 1, tips: 1, clip: 1, bite: 1, pay: 0.65, mood: 'cheery' } },
  { id: 'nyjer', category: 'seed', name: 'Nyjer',
    desc: 'Seeds as fine as pencil shavings. Finch confetti. Needs the tube feeder or it blows away.',
    price: { coins: 30 }, bagUnits: 100, giftMult: 1.35,
    show: { hype: 0.75, tips: 1.4, clip: 0.8, bite: 0.7, pay: 0.8, mood: 'calm' } },
  { id: 'suet_cake', category: 'seed', name: 'Suet Cake',
    desc: 'A block of fat and seeds, wrapped in wax paper. Smells awful, works wonders.',
    price: { coins: 34 }, bagUnits: 100, giftMult: 1.35,
    show: { hype: 1.1, tips: 1.15, clip: 1.1, bite: 0.6, pay: 0.85, mood: 'steady' } },
  { id: 'nectar', category: 'seed', name: 'Nectar',
    desc: 'Four parts water, one part sugar, no red dye, thank you. Hummingbird fuel.',
    price: { coins: 38 }, bagUnits: 100, giftMult: 1.45,
    show: { hype: 1.15, tips: 1.1, clip: 2.2, bite: 0.7, pay: 1, mood: 'gasp' } },
  { id: 'orange_halves', category: 'seed', name: 'Orange Halves',
    desc: 'Cut side up. The bright birds find them from three gardens away.',
    price: { coins: 42 }, bagUnits: 100, giftMult: 1.45,
    show: { hype: 1.3, tips: 1.1, clip: 1.4, bite: 1, pay: 1.05, mood: 'bright' } },
  { id: 'mealworms', category: 'seed', name: 'Mealworms',
    desc: 'A tub of wrigglers. I do not look too closely, but the insect-eaters adore me for it.',
    price: { coins: 52 }, bagUnits: 100, giftMult: 1.6,
    show: { hype: 1.7, tips: 0.95, clip: 1.3, bite: 1.3, pay: 1.15, mood: 'hype' } },

  // ───────────── furniture (trinkets; one bird can sit on each) ─────────────
  { id: 'welcome_mat', category: 'furniture', name: 'Welcome Mat',
    desc: 'Bristly, a bit faded, says HELLO. The ground-feeders take it personally.',
    price: { trinkets: 8 }, comfort: 1.1, seats: 2 },
  { id: 'potted_fern', category: 'furniture', name: 'Potted Fern',
    desc: 'Big and floppy and good to hide under. I water it when I remember.',
    price: { trinkets: 20 }, comfort: 1.2 },
  { id: 'flower_box', category: 'furniture', name: 'Flower Box',
    desc: 'Petunias, mostly, and whatever seeded itself. Bright enough to see from the sky.',
    price: { trinkets: 32 }, comfort: 1.15 },
  { id: 'wind_chime', category: 'furniture', name: 'Wind Chime',
    desc: 'Five copper tubes and a wooden clapper. Somebody always answers it.',
    price: { trinkets: 40 }, comfort: 1.1 },
  { id: 'lantern', category: 'furniture', name: 'Porch Lantern',
    desc: 'A storm lantern on a hook. Moths come for the light, and things come for the moths.',
    price: { trinkets: 50 }, comfort: 1.15 },
  { id: 'rocking_chair', category: 'furniture', name: 'Rocking Chair',
    desc: 'Mine, officially. The arm rests say otherwise.',
    price: { trinkets: 62 }, comfort: 1.3 },
  { id: 'rain_barrel', category: 'furniture', name: 'Rain Barrel',
    desc: 'An old oak barrel under the downspout. Good for a drink and a look around from the rim.',
    price: { trinkets: 75 }, comfort: 1.2 },
  { id: 'trellis', category: 'furniture', name: 'Trellis',
    desc: 'White lattice with a climbing rose that is slowly winning. A hundred places to perch.',
    price: { trinkets: 90 }, comfort: 1.25, seats: 2 },
  { id: 'bird_bath', category: 'furniture', name: 'Bird Bath',
    desc: 'A stone dish on a pedestal. Bathers stay ages and leave the porch soaked.',
    price: { trinkets: 110 }, comfort: 1.45, seats: 2 },
  { id: 'porch_swing', category: 'furniture', name: 'Porch Swing',
    desc: 'Creaks on the back-swing. The big birds like the height and the view.',
    price: { trinkets: 140 }, comfort: 1.4, seats: 2 },

  // ───────────── toys (trinkets; one bird can play on each) ─────────────
  { id: 'pinwheel', category: 'toy', name: 'Pinwheel',
    desc: 'Red and yellow, stuck in a pot. Spins at the slightest gossip of a breeze.',
    price: { trinkets: 12 }, play: 0.12 },
  { id: 'wool_ball', category: 'toy', name: 'Wool Ball',
    desc: 'Odds and ends of yarn in a wire ball. They pull it to bits for their nests.',
    price: { trinkets: 24 }, play: 0.14 },
  { id: 'pinecone_puzzle', category: 'toy', name: 'Pinecone Puzzle',
    desc: 'A pinecone with treats pushed deep between the scales. Keeps the clever ones busy.',
    price: { trinkets: 30 }, play: 0.16 },
  { id: 'rope_perch', category: 'toy', name: 'Rope Perch',
    desc: 'A knotted length of sisal strung between two posts. Good for clinging and showing off.',
    price: { trinkets: 38 }, play: 0.16 },
  { id: 'mirror_bell', category: 'toy', name: 'Mirror & Bell',
    desc: 'A pocket mirror with a bell on a ribbon. Somebody is always arguing with their reflection.',
    price: { trinkets: 48 }, play: 0.2 },
  { id: 'mini_swing', category: 'toy', name: 'Mini Swing',
    desc: 'A twig on two strings. The small ones ride it like a fairground.',
    price: { trinkets: 60 }, play: 0.2 },
  { id: 'dust_bath', category: 'toy', name: 'Dust Bath',
    desc: 'A shallow tray of fine dry sand. Looks like nothing. Causes absolute joy.',
    price: { trinkets: 70 }, play: 0.22, seats: 2 },
  { id: 'nest_box', category: 'toy', name: 'Nest Box',
    desc: 'A little cedar house with a round door. Everybody pops in to inspect the property.',
    price: { trinkets: 95 }, play: 0.25 },

  // ───────────── camera gear (feathers; owned, never placed) ─────────────
  { id: 'phone_cam', category: 'camera', name: 'Phone Camera', starter: true,
    desc: 'Cracked corner, smudged lens. It is the camera I have with me, so it is the best one.',
    price: {}, photo: { body: 1.6 } },
  { id: 'point_shoot', category: 'camera', name: 'Point-and-Shoot',
    desc: 'A proper little camera with a wrist strap. Suddenly the feathers have edges.',
    price: { feathers: 2 }, photo: { body: 2.4 } },
  { id: 'tripod', category: 'camera', name: 'Tripod',
    desc: 'Three wobbly legs that somehow stop the wobble. No more blurry tails.',
    price: { feathers: 8 }, photo: { steady: 0.6 } },
  { id: 'trail_cam', category: 'camera', name: 'Trail Cam',
    desc: 'Strapped to the porch post. It snaps whoever turns up while I am not looking.',
    price: { feathers: 12 }, autoPhoto: 0.4, stream: 0.1 },
  { id: 'streaming_kit', category: 'camera', name: 'Streaming Kit',
    desc: 'A webcam, a clamp and a very long cable. The feeder cam finally stops buffering.',
    price: { feathers: 14, coins: 200 }, stream: 0.5 },
  { id: 'zoom_lens', category: 'camera', name: 'Zoom Lens',
    desc: 'Long as my forearm. I can stay in the doorway and the shy ones never know.',
    price: { feathers: 20 }, photo: { lens: 0.9 } },
  { id: 'parabolic_mic', category: 'camera', name: 'Parabolic Mic',
    desc: 'A clear dish that scoops up birdsong. The chat goes quiet whenever somebody sings.',
    price: { feathers: 26 }, stream: 0.4 },
];

// null-prototype lookups: ids like '__proto__' or 'constructor' are simply unknown
export const ITEM_BY_ID = Object.assign(Object.create(null), Object.fromEntries(ITEMS.map(it => [it.id, it])));
export const ITEMS_BY_CATEGORY = ITEMS.reduce((m, it) => { (m[it.category] ||= []).push(it); return m; }, {});

// ───────────── the pantry, bulk seed and the feeder livestream (see docs/ENGINE.md, "Feeder livestream") ─────────────
// Paid seed lives in the pantry (state.pantry, in units). Buying is limited by the pantry's capacity; bigger
// sacks are cheaper per unit. The porch feeder and the stream stage both draw from it.
export const SEED_SIZES = [
  { id: 'bag', name: 'Paper bag', units: 100, discount: 0, note: 'One scoop at a time.' },
  { id: 'sack', name: 'Burlap sack', units: 500, discount: 0.15, note: 'Five bags in one, a bit cheaper.' },
  { id: 'crate', name: 'Bulk crate', units: 2000, discount: 0.3, pantryLevel: 2, note: 'Wholesale. Needs the potting shed to store it.' },
];
export const SIZE_BY_ID = Object.assign(Object.create(null), Object.fromEntries(SEED_SIZES.map(s => [s.id, s])));

// pantry upgrades: level index = state.pantryLevel
export const PANTRY_LEVELS = [
  { level: 0, name: 'Kitchen shelf', capacity: 600, price: {}, desc: 'Two jars and a biscuit tin by the back door.' },
  { level: 1, name: 'Seed bins', capacity: 1500, price: { coins: 300 }, desc: 'Galvanised bins with tight lids. The mice are furious.' },
  { level: 2, name: 'Potting shed', capacity: 4000, price: { coins: 1200, trinkets: 30 }, desc: 'Shelves to the ceiling and room for a bulk crate or two.' },
  { level: 3, name: 'Seed barn', capacity: 10000, price: { coins: 4000, feathers: 4 }, desc: 'A proper little barn. It smells of sunflower hearts and summer.' },
];

// stream treats: one per stage spot, bought with coins, kept on a treat shelf (max STREAM_TREAT_MAX each).
// eats: the seed ids it counts as for a bird's diet. units: how much there is to eat.
export const STREAM_TREAT_MAX = 9;
export const STREAM_TREATS = [
  { id: 'seed_bell', name: 'Seed Bell', price: { coins: 30 }, eats: ['mixed_seed', 'sunflower', 'nyjer'], units: 36,
    show: { hype: 1.05, tips: 1.35, clip: 1.1, bite: 0.8, pay: 1.4, mood: 'calm' },
    desc: 'Millet and sunflower hearts pressed into a bell. It lasts and lasts; the chat gets dreamy.' },
  { id: 'fruit_wreath', name: 'Fruit Wreath', price: { coins: 45 }, eats: ['orange_halves', 'nectar'], units: 35,
    show: { hype: 1.4, tips: 1.1, clip: 2, bite: 1, pay: 2.3, mood: 'gasp' },
    desc: 'Orange rings and a sugar-water dish tied into a wreath. Bright birds, big moments.' },
  { id: 'grub_log', name: 'Grub Log', price: { coins: 55 }, eats: ['suet_cake', 'mealworms'], units: 40,
    show: { hype: 1.8, tips: 1, clip: 1.6, bite: 0.9, pay: 2.4, mood: 'hype' },
    desc: 'A birch log drilled full of holes and packed with suet and mealworms. Pure chaos, in a good way.' },
];
export const TREAT_BY_ID = Object.assign(Object.create(null), Object.fromEntries(STREAM_TREATS.map(t => [t.id, t])));

// stream stages: what sits in front of the camera. cols x rows spots; a scoop on this stage is `scoop` units;
// centre = spots where a treat counts as a centrepiece; viewers = audience multiplier (a wider, prettier shot).
// Unlocked with subscribers AND a price (unlockStage).
export const STREAM_STAGES = [
  { id: 'tray', name: 'Seed Tray', cols: 2, rows: 2, scoop: 10, centre: [], subs: 0, price: {}, viewers: 1,
    desc: 'An old baking tray on the porch rail, right under the lens.' },
  { id: 'log_table', name: 'Log Table', cols: 3, rows: 2, scoop: 12, centre: [1, 4], subs: 40, price: { coins: 180 }, viewers: 1.1,
    desc: 'A split log on two bricks. Room for a centrepiece in the middle.' },
  { id: 'stump_spread', name: 'Stump Spread', cols: 3, rows: 3, scoop: 15, centre: [4], subs: 250, price: { coins: 700, trinkets: 20 }, viewers: 1.25,
    desc: 'A wide old stump with moss on the edges and a dip in the middle for something special.' },
  { id: 'garden_buffet', name: 'Garden Buffet', cols: 4, rows: 3, scoop: 18, centre: [5, 6], subs: 1200, price: { coins: 2200, feathers: 3 }, viewers: 1.45,
    desc: 'A trestle table in the flower bed and a second camera on the fence post.' },
  { id: 'grand_banquet', name: 'Woodland Banquet', cols: 4, rows: 4, scoop: 20, centre: [5, 6, 9, 10], subs: 5000, price: { coins: 6000, feathers: 6 }, viewers: 1.7,
    desc: 'Three cameras, a long table of dishes and a crowd that tunes in from everywhere.' },
];
export const STAGE_BY_ID = Object.assign(Object.create(null), Object.fromEntries(STREAM_STAGES.map(s => [s.id, s])));
