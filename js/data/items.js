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
  { id: 'owl_box', category: 'furniture', name: 'Owl Box',
    desc: 'A deep cedar box on a post, with a round door and a bed of wood shavings. Owls look it over at night; now and then one dozes in the doorway all day.',
    price: { trinkets: 70 }, comfort: 1.15 },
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
/** An item's name (its id for one the game does not know). */
export const itemName = id => (ITEM_BY_ID[id] && ITEM_BY_ID[id].name) || id;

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

// stream treats: one per nook, bought with coins, kept on a treat shelf (max STREAM_TREAT_MAX each).
// eats: the seed ids it counts as for a bird's diet. units: how much there is to eat.
export const STREAM_TREAT_MAX = 9;
export const STREAM_TREATS = [
  { id: 'seed_bell', name: 'Seed Bell', price: { coins: 30 }, eats: ['mixed_seed', 'sunflower', 'nyjer'], units: 36,
    show: { hype: 1.05, tips: 1.35, clip: 1.1, bite: 0.8, pay: 1.4, mood: 'calm' },
    desc: 'Millet and sunflower hearts pressed into a bell. It lasts and lasts; the chat gets dreamy.' },
  { id: 'peanut_wreath', name: 'Peanut Wreath', price: { coins: 38 }, eats: ['sunflower', 'suet_cake'], units: 36,
    show: { hype: 1.3, tips: 1.2, clip: 1.5, bite: 0.85, pay: 1.9, mood: 'cheery' },
    desc: 'Whole peanuts in their shells threaded on a willow ring. Jays carry them off one by one, very pleased with themselves.' },
  { id: 'fruit_wreath', name: 'Fruit Wreath', price: { coins: 45 }, eats: ['orange_halves', 'nectar'], units: 35,
    show: { hype: 1.4, tips: 1.1, clip: 2, bite: 1, pay: 2.3, mood: 'gasp' },
    desc: 'Orange rings and a sugar-water dish tied into a wreath. Bright birds, big moments.' },
  { id: 'grub_log', name: 'Grub Log', price: { coins: 55 }, eats: ['suet_cake', 'mealworms'], units: 40,
    show: { hype: 1.8, tips: 1, clip: 1.6, bite: 0.9, pay: 2.4, mood: 'hype' },
    desc: 'A birch log drilled full of holes and packed with suet and mealworms. Pure chaos, in a good way.' },
];
export const TREAT_BY_ID = Object.assign(Object.create(null), Object.fromEntries(STREAM_TREATS.map(t => [t.id, t])));

// ───────────── the feeder cam setup (v8): vessels on two depth layers, a location, aesthetic decor ─────────────
// How a bird feeds decides which vessels and which layer suit it: 'ground' (doves, quail, juncos, robins: they like a
// low, flat dish close to the ground), 'cling' (woodpeckers, tits, hummingbirds: they hang off things, high up) or
// 'perch' (everyone else: finches, jays, cardinals, tanagers sit on a rim). Species not listed are 'perch'.
export const STREAM_STYLES = ['ground', 'perch', 'cling'];
export const STREAM_STYLE_OF = Object.assign(Object.create(null), {
  mourning_dove: 'ground', dark_eyed_junco: 'ground', gambels_quail: 'ground', white_winged_dove: 'ground', european_robin: 'ground',
  common_chaffinch: 'ground', rufous_collared_sparrow: 'ground', clay_colored_thrush: 'ground', varied_thrush: 'ground', crested_pigeon: 'ground',
  galah: 'ground', zebra_finch: 'ground', greater_roadrunner: 'ground', australian_magpie: 'ground', carolina_wren: 'ground', cactus_wren: 'ground',
  spotted_towhee: 'ground', curve_billed_thrasher: 'ground', eurasian_blackbird: 'ground', common_starling: 'ground', eurasian_wren: 'ground',
  diamond_dove: 'ground', willie_wagtail: 'ground', apostlebird: 'ground',
  american_robin: 'ground', northern_flicker: 'ground', inca_dove: 'ground', gilded_flicker: 'ground', song_thrush: 'ground',
  cockatiel: 'ground', spinifex_pigeon: 'ground', crimson_chat: 'ground',
  white_throated_sparrow: 'ground', red_winged_blackbird: 'ground', golden_crowned_sparrow: 'ground',
  black_throated_sparrow: 'ground', aberts_towhee: 'ground', dunnock: 'ground',
  mulga_parrot: 'ground',
  black_capped_chickadee: 'cling', chestnut_backed_chickadee: 'cling', blue_tit: 'cling', long_tailed_tit: 'cling',
  pileated_woodpecker: 'cling', acorn_woodpecker: 'cling', gila_woodpecker: 'cling', great_spotted_woodpecker: 'cling',
  ruby_throated_hummingbird: 'cling', annas_hummingbird: 'cling', costas_hummingbird: 'cling', white_necked_jacobin: 'cling', green_honeycreeper: 'cling',
  tufted_titmouse: 'cling', downy_woodpecker: 'cling', white_breasted_nuthatch: 'cling', bushtit: 'cling', red_breasted_nuthatch: 'cling',
  verdin: 'cling', great_tit: 'cling', red_legged_honeycreeper: 'cling',
  red_bellied_woodpecker: 'cling', rufous_hummingbird: 'cling',
  rufous_tailed_hummingbird: 'cling', bananaquit: 'cling',
  townsends_warbler: 'cling',
  coal_tit: 'cling', eurasian_nuthatch: 'cling',
  hoffmanns_woodpecker: 'cling',
});
export const STYLE_WORD = { ground: 'ground-feeder', perch: 'percher', cling: 'clinger' };
// The two editable layers: FRONT is low and close to the lens (the ground-feeders' favourite), BACK is a shelf or
// branch higher up behind it (perchers and clingers feel safer up there). x = how well each style takes to the layer.
export const STREAM_LAYERS = {
  front: { name: 'Front', note: 'low and close to the lens', ground: 1.15, perch: 1, cling: 0.9 },
  back: { name: 'Back', note: 'up on the shelf behind', ground: 0.85, perch: 1.1, cling: 1.15 },
};
// Vessels: what each slot holds. size 'big' (a long, low vessel with 3-4 nooks of food side by side) or 'small'
// (one nook). suits = how much each feeding style likes it (multiplies its draw and where it lands); charm adds
// viewer appeal (cute things pull viewers; at most TUNING.stream.charmMax in total). roof: a little hopper whose roof
// is a carved bird of a species from the journal (that species drops in a bit more often: TUNING.stream.roofDraw).
// Natural materials only: wood, bark, stone, clay, willow, shells, gourds, pinecones. subs = fans needed to buy one.
// Up to VESSEL_MAX copies of each; a stage comes with the vessels its slots start with.
export const VESSEL_MAX = 4;
export const STREAM_VESSELS = [
  // big: long and low, food laid in stripes
  { id: 'bark_canoe', size: 'big', name: 'Bark Canoe', material: 'birch log', starter: true, price: {}, subs: 0,
    suits: { ground: 1.25, perch: 0.95, cling: 0.8 }, charm: 0.03,
    desc: 'A little canoe hollowed out of a fallen birch log. Low sides, so the ground-feeders just step in.' },
  { id: 'river_dish', size: 'big', name: 'River-Stone Dish', material: 'river stone', price: { coins: 60 }, subs: 10,
    suits: { ground: 1.35, perch: 0.85, cling: 0.75 }, charm: 0.02,
    desc: 'A flat grey stone with a long dip the river wore into it. Doves sit in it like a bath.' },
  { id: 'fox_trough', size: 'big', name: 'Sleeping Fox', material: 'carved cedar', price: { coins: 220, trinkets: 10 }, subs: 40,
    suits: { ground: 1.1, perch: 1.15, cling: 0.9 }, charm: 0.1,
    desc: 'A cedar fox curled up asleep, its back carved into a trough. The perchers sit on its ears.' },
  { id: 'walnut_row', size: 'big', name: 'Walnut-Shell Row', material: 'walnut shells, hazel', price: { coins: 380 }, subs: 120,
    suits: { ground: 0.9, perch: 1.3, cling: 1 }, charm: 0.06,
    desc: 'Giant walnut halves pegged along a hazel twig. Each one a tiny bowl, each bowl a tiny argument.' },
  { id: 'hedgehog_log', size: 'big', name: 'Pinecone Hedgehog', material: 'bark, pinecones', price: { coins: 650, trinkets: 20 }, subs: 300,
    suits: { ground: 0.8, perch: 1.05, cling: 1.35 }, charm: 0.12,
    desc: 'A bark hedgehog with pinecone spines. Food tucked between the scales; the clingers hang off its back.' },
  { id: 'turtle_basin', size: 'big', name: 'Stone Turtle', material: 'carved stone', price: { coins: 1200, feathers: 2 }, subs: 700,
    suits: { ground: 1.2, perch: 1.05, cling: 0.85 }, charm: 0.1,
    desc: 'A sleepy stone turtle whose shell is a shallow basin. Very patient. Very popular.' },
  // small: one nook, up on a shelf or at the end of a row
  { id: 'clay_pot', size: 'small', name: 'Tipped Clay Pot', material: 'terracotta', starter: true, price: {}, subs: 0,
    suits: { ground: 1.1, perch: 1.05, cling: 0.85 }, charm: 0.02,
    desc: 'An old terracotta pot lying on its side. Seed spills out of the mouth like a cornucopia.' },
  { id: 'roof_hopper', size: 'small', name: 'Carved-Bird Hopper', material: 'pine planks, bark shingles', price: { coins: 45 }, subs: 8, roof: true,
    suits: { ground: 0.75, perch: 1.3, cling: 1.05 }, charm: 0.07,
    desc: 'A little plank hopper with a bark-shingle roof and a seed window. On the ridge sits a small carved, hand-painted bird on a peg: I pick which one from my journal.' },
  { id: 'coconut_cup', size: 'small', name: 'Coconut Cup', material: 'coconut shell, twine', price: { coins: 70 }, subs: 25,
    suits: { ground: 0.65, perch: 1, cling: 1.35 }, charm: 0.03,
    desc: 'Half a coconut on a twine sling. It swings when they land, and they love it for that.' },
  { id: 'seashell_dish', size: 'small', name: 'Big Scallop Shell', material: 'shell', price: { coins: 120, trinkets: 5 }, subs: 60,
    suits: { ground: 1.15, perch: 1.1, cling: 0.8 }, charm: 0.05,
    desc: 'A scallop shell the size of my hand, from a beach a long way from here. Seeds sit in the ridges.' },
  { id: 'owl_basket', size: 'small', name: 'Willow Owl', material: 'woven willow', price: { coins: 400, trinkets: 15 }, subs: 200,
    suits: { ground: 0.7, perch: 1.2, cling: 1.2 }, charm: 0.1,
    desc: 'A woven willow owl with a seed window in its belly. Nobody is scared of it. Everybody sits on its head.' },
  { id: 'frog_bowl', size: 'small', name: 'Stone Frog', material: 'mossy stone', price: { coins: 700, trinkets: 20 }, subs: 500,
    suits: { ground: 1.3, perch: 0.95, cling: 0.8 }, charm: 0.1,
    desc: 'A mossy stone frog with its mouth wide open and full of seed. Looks surprised about it.' },
  { id: 'gourd_lantern', size: 'small', name: 'Gourd House', material: 'dried gourd', price: { coins: 1600, feathers: 2 }, subs: 1500,
    suits: { ground: 0.6, perch: 1.15, cling: 1.3 }, charm: 0.09,
    desc: 'A dried bottle gourd with a round window and a twig porch. A cottage with a snack bar.' },
];
export const VESSEL_BY_ID = Object.assign(Object.create(null), Object.fromEntries(STREAM_VESSELS.map(v => [v.id, v])));

// Decor: purely for looks. It never changes who comes, the forecast or the takings. Bought once (trinkets), placed
// on either layer as often as I like. The carved sign shows a line I write myself (channel.sign).
export const STREAM_DECOR = [
  { id: 'moss_tuft', name: 'Moss Tuft', price: {}, starter: true, desc: 'A soft green cushion of moss.' },
  { id: 'pinecones', name: 'Pinecones', price: {}, starter: true, desc: 'Three pinecones from the path.' },
  { id: 'acorns', name: 'Acorns', price: { trinkets: 4 }, desc: 'A little heap of acorns with their caps on.' },
  { id: 'pebble_stack', name: 'Pebble Stack', price: { trinkets: 6 }, desc: 'Five river pebbles, balanced with great care.' },
  { id: 'birch_curl', name: 'Birch Curl', price: { trinkets: 6 }, desc: 'A papery curl of birch bark.' },
  { id: 'wildflowers', name: 'Wildflowers', price: { trinkets: 8 }, desc: 'Daisies and clover in a twist of twine.' },
  { id: 'mushrooms', name: 'Toadstools', price: { trinkets: 10 }, desc: 'A cluster of little spotted toadstools (carved, not picked).' },
  { id: 'wood_sign', name: 'Carved Sign', price: { trinkets: 12 }, desc: 'A little wooden sign. I get to write on it.' },
  { id: 'water_dip', name: 'Stone Water Dip', price: { trinkets: 14 }, desc: 'A hollow stone with rainwater in it. Lovely reflections.' },
  { id: 'jay_feather', name: 'Blue Feather', price: { trinkets: 16 }, desc: 'A striped blue feather, found, stuck upright in the moss.' },
];
export const DECOR_BY_ID = Object.assign(Object.create(null), Object.fromEntries(STREAM_DECOR.map(d => [d.id, d])));

// Locations: where the feeder cam is set up (like a sled pulled to a new clearing). Each has its own backdrop and its
// own guest mix: style = draw by feeding style, rare = draw of rarity 3+ guests, critters = who might crash the
// buffet (critterPerHour, more with treats out), viewers = audience multiplier, known = the birds this place is known
// for (they come TUNING.stream.specialistDraw x more often here), shun = birds that keep away from it (TUNING.stream.shunDraw).
// Unlocked with fans and a price.
export const STREAM_LOCATIONS = [
  { id: 'backyard', name: 'Back Garden', subs: 0, price: {}, style: { ground: 1.15, perch: 1, cling: 0.9 }, rare: 1, viewers: 1,
    critterPerHour: 0.3, critters: ['chipmunk', 'grey_squirrel'],
    shun: ['pileated_woodpecker', 'varied_thrush', 'greater_roadrunner', 'resplendent_quetzal', 'keel_billed_toucan', 'laughing_kookaburra'],
    desc: 'By the porch steps: the lawn, the fence, the shed and the flower border. The regulars know the way.' },
  { id: 'woodland_edge', name: 'Woodland Edge', subs: 60, price: { coins: 300 }, style: { ground: 0.85, perch: 1.25, cling: 1 }, rare: 1.3, viewers: 1.1,
    critterPerHour: 0.4, critters: ['chipmunk', 'red_squirrel'],
    known: ['northern_cardinal', 'baltimore_oriole', 'ruby_throated_hummingbird', 'annas_hummingbird', 'western_tanager', 'lesser_goldfinch', 'costas_hummingbird',
      'vermilion_flycatcher', 'european_goldfinch', 'eurasian_bullfinch', 'bohemian_waxwing', 'blue_gray_tanager', 'green_honeycreeper', 'white_necked_jacobin',
      'budgerigar', 'splendid_fairywren', 'zebra_finch', 'eastern_bluebird', 'spotted_towhee', 'black_headed_grosbeak',
      'pyrrhuloxia', 'phainopepla', 'eurasian_blackbird', 'passerinis_tanager', 'great_kiskadee', 'red_legged_honeycreeper', 'willie_wagtail',
      'indigo_bunting', 'rufous_hummingbird', 'northern_flicker', 'hooded_oriole', 'song_thrush', 'rufous_tailed_hummingbird', 'bananaquit', 'crimson_chat',
      'white_throated_sparrow', 'red_winged_blackbird', 'rose_breasted_grosbeak', 'black_throated_sparrow', 'aberts_towhee', 'dunnock',
      'buff_throated_saltator', 'golden_hooded_tanager', 'yellow_throated_miner', 'spiny_cheeked_honeyeater', 'mulga_parrot'],
    shun: ['pileated_woodpecker', 'varied_thrush', 'resplendent_quetzal'],
    desc: 'A sunny meadow where the garden gives up: tall grass, a hedge full of berries and the trees beyond. Bright birds and flowers.' },
  { id: 'deep_forest', name: 'Deep Forest', subs: 600, price: { coins: 1400, trinkets: 20 }, style: { ground: 0.85, perch: 1.1, cling: 1.4 }, rare: 1.7, viewers: 1.25,
    critterPerHour: 0.5, critters: ['red_squirrel', 'grey_squirrel'],
    known: ['pileated_woodpecker', 'blue_jay', 'carolina_wren', 'black_capped_chickadee', 'stellers_jay', 'acorn_woodpecker', 'varied_thrush', 'chestnut_backed_chickadee',
      'gila_woodpecker', 'cactus_wren', 'greater_roadrunner', 'great_spotted_woodpecker', 'long_tailed_tit', 'blue_tit', 'lessons_motmot', 'keel_billed_toucan',
      'resplendent_quetzal', 'laughing_kookaburra', 'australian_magpie', 'pink_cockatoo', 'white_breasted_nuthatch', 'red_breasted_nuthatch',
      'great_tit', 'eurasian_wren', 'montezuma_oropendola', 'apostlebird', 'australian_ringneck', 'eurasian_jay', 'gilded_flicker', 'collared_aracari',
      'band_tailed_pigeon', 'townsends_warbler', 'coal_tit', 'eurasian_nuthatch', 'hoffmanns_woodpecker'],
    shun: ['mourning_dove', 'american_goldfinch', 'house_finch', 'gambels_quail', 'white_winged_dove', 'lesser_goldfinch', 'budgerigar', 'zebra_finch', 'galah',
      'crested_pigeon', 'rufous_collared_sparrow', 'ruby_throated_hummingbird', 'annas_hummingbird', 'costas_hummingbird', 'eastern_bluebird', 'bushtit',
      'curve_billed_thrasher', 'verdin', 'common_starling', 'diamond_dove', 'willie_wagtail', 'american_robin', 'indigo_bunting', 'rufous_hummingbird',
      'california_scrub_jay', 'inca_dove', 'house_sparrow', 'cockatiel', 'spinifex_pigeon', 'crimson_chat',
      'red_winged_blackbird', 'golden_crowned_sparrow', 'black_throated_sparrow', 'yellow_throated_miner', 'mulga_parrot'],
    desc: 'A dim, mossy clearing a long walk in. Tall trunks, ferns, shafts of light; woodpeckers, jays and the shy ones.' },
];
export const LOCATION_BY_ID = Object.assign(Object.create(null), Object.fromEntries(STREAM_LOCATIONS.map(l => [l.id, l])));
// Buffet crashers: not birds. They scare the guests off, help themselves and make the chat explode.
export const STREAM_CRITTERS = [
  { id: 'grey_squirrel', name: 'Grey Squirrel' },
  { id: 'red_squirrel', name: 'Red Squirrel' },
  { id: 'chipmunk', name: 'Chipmunk' },
];
export const CRITTER_BY_ID = Object.assign(Object.create(null), Object.fromEntries(STREAM_CRITTERS.map(c => [c.id, c])));

// Setups (stream stages): what stands in front of the camera. Each has SLOTS on two layers; a slot takes one vessel of
// its size, and each vessel holds `nooks` piles (a big vessel's nooks are its food stripes). The stage's spots are
// every nook of every slot, back layer first (left to right), then the front layer. x is the slot's centre in the
// 400-wide cam scene. A treat in a nook of a `feature` slot is a centrepiece. decor = spots for decor (layer, x).
// scoop = units in one heap on this stage. viewers = audience multiplier. Unlocked with fans AND a price (unlockStage);
// unlocking a stage hands over the vessels its slots start with (`v`).
const slot = (layer, size, nooks, x, v, feature = false) => ({ layer, size, nooks, x, v, feature });
export const STREAM_STAGES = [
  { id: 'tray', name: 'Porch Step', scoop: 10, subs: 0, price: {}, viewers: 1,
    slots: [slot('back', 'small', 1, 300, 'clay_pot'), slot('front', 'big', 3, 175, 'bark_canoe')],
    decor: [['front', 80], ['front', 300], ['back', 140]],
    desc: 'One vessel on the porch step and a little shelf behind it. Simple, and everybody comes.' },
  { id: 'log_table', name: 'Mossy Log', scoop: 12, subs: 40, price: { coins: 180 }, viewers: 1.1,
    slots: [slot('back', 'small', 1, 120, 'clay_pot', true), slot('back', 'small', 1, 300, 'roof_hopper'), slot('front', 'big', 4, 200, 'bark_canoe')],
    decor: [['front', 66], ['front', 336], ['back', 210]],
    desc: 'A bark canoe set on a fallen mossy log, and a branch behind with two little vessels. The left one is a pedestal for something special.' },
  { id: 'stump_spread', name: 'Stump Spread', scoop: 15, subs: 250, price: { coins: 700, trinkets: 20 }, viewers: 1.25,
    slots: [slot('back', 'small', 1, 200, 'coconut_cup', true), slot('front', 'big', 4, 110, 'bark_canoe'), slot('front', 'big', 4, 290, 'fox_trough')],
    decor: [['front', 200], ['back', 90], ['back', 320]],
    desc: 'Two wide stumps side by side with a bark canoe and a sleeping cedar fox on them, and one swinging cup on the branch behind.' },
  { id: 'garden_buffet', name: 'Woodland Buffet', scoop: 18, subs: 1200, price: { coins: 2200, feathers: 3 }, viewers: 1.45,
    slots: [slot('back', 'big', 3, 150, 'walnut_row'), slot('back', 'small', 1, 320, 'seashell_dish', true),
      slot('front', 'big', 4, 105, 'hedgehog_log'), slot('front', 'big', 4, 295, 'bark_canoe')],
    decor: [['front', 200], ['front', 18], ['back', 380]],
    desc: 'A thick plank on two stumps with a pinecone hedgehog and a bark canoe, and a shelf behind with a walnut-shell row and a scallop shell.' },
  { id: 'grand_banquet', name: 'Forest Banquet', scoop: 22, subs: 5000, price: { coins: 6000, feathers: 6 }, viewers: 1.7,
    slots: [slot('back', 'small', 1, 60, 'owl_basket'), slot('back', 'big', 4, 200, 'hedgehog_log', true), slot('back', 'small', 1, 340, 'gourd_lantern'),
      slot('front', 'big', 4, 112, 'turtle_basin'), slot('front', 'big', 4, 288, 'fox_trough')],
    decor: [['front', 200], ['front', 384], ['back', 130], ['back', 272]],
    desc: 'The full forest buffet on a giant mossy log: a stone turtle and the sleeping fox heaped high, a pinecone hedgehog on the shelf above between a willow owl and a gourd house.' },
];
// derived geometry: n (spots), spotSlot / spotNook (spot -> slot and its nook), slotSpots (slot -> spots), centre (centrepiece spots)
for (const st of STREAM_STAGES) {
  st.spotSlot = []; st.spotNook = []; st.slotSpots = st.slots.map(() => []);
  for (const layer of ['back', 'front']) st.slots.forEach((sl, k) => {
    if (sl.layer !== layer) return;
    for (let j = 0; j < sl.nooks; j++) { st.slotSpots[k].push(st.spotSlot.length); st.spotSlot.push(k); st.spotNook.push(j); }
  });
  st.n = st.spotSlot.length;
  st.centre = st.slots.flatMap((sl, k) => (sl.feature ? st.slotSpots[k] : []));
  st.decor = st.decor.map(([layer, x]) => ({ layer, x }));
}
export const STAGE_BY_ID = Object.assign(Object.create(null), Object.fromEntries(STREAM_STAGES.map(s => [s.id, s])));
