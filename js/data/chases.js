// Porchlight Birds — rare bird chases (1.31.0). Monti 2026-12-27: "Chasing a rarity", with "the right explanation and
// reward ... especially for birds they already have", and a way to turn gold into feathers late in the game.
//
// A chase is a real wanderer: a bird from one of our regions that really does turn up, now and then, in another. Real
// birders keep a list for each place, so a bird you know from home is a big find somewhere it doesn't belong.
// Each entry: id, speciesId, regionId (where it turned up), viewId (the porch view of the report), months (0 = January,
// in the place's own calendar), feathers (the first find there: more the farther it is from home), form (a look of its
// own there, e.g. the junco: the grey eastern "Slate-colored" kind reaches Britain, not our hooded western one), where
// (the report's spot), why (one line on how it got there) and homeText (where it really belongs, when that is not
// simply its region in the game, e.g. the grey junco and the circumpolar waxwing). The British counts are from "North American landbirds in
// Britain" (Wikipedia, records to 2022); the rest is general birding knowledge.
//
// Any wanderer can be news to any player whose home is not its place (Monti 2026-12-27: "Shouldn't the news come
// from anywhere?"). Outback birds hardly ever leave Australia, so none of them is a wanderer here.
//
// Every entry must be a bird of ANOTHER region than regionId. Summer is quiet for wanderers in real life too; the
// summer entries are the few real ones (indigo buntings and grosbeaks that overshoot west in May and June).

export const CHASES = [
  // ── eastern birds across the Atlantic ──
  { id: 'wtsp_hedgerow', speciesId: 'white_throated_sparrow', regionId: 'english_hedgerow', viewId: 'hedgerow_village', months: [9, 10, 11, 0, 1, 2, 3, 4], feathers: 5,
    where: 'under a bird table in a village garden', why: 'About fifty have ever reached Britain. Some may have ridden part of the way on a ship.' },
  { id: 'rbgr_hedgerow', speciesId: 'rose_breasted_grosbeak', regionId: 'english_hedgerow', viewId: 'hedgerow_seaside', months: [9, 10], feathers: 6,
    where: 'in the bushes above the harbour', why: 'A young bird swept over the Atlantic by an October gale. Britain has had fewer than thirty.' },
  { id: 'amro_hedgerow', speciesId: 'american_robin', regionId: 'english_hedgerow', viewId: 'hedgerow_village', months: [9, 10, 11, 0, 1, 2], feathers: 5,
    where: 'on a front lawn by the green', why: "A big thrush, several times the weight of the robins here and no close relation. Fewer than thirty have reached Britain." },
  { id: 'baor_hedgerow', speciesId: 'baltimore_oriole', regionId: 'english_hedgerow', viewId: 'english_hedgerow', months: [8, 9, 10, 11, 0, 1], feathers: 5,
    where: 'in an old apple tree behind the farm', why: 'Blown across in an autumn storm. Britain has had only about two dozen.' },
  // ── a western bird across the Atlantic ──
  { id: 'deju_hedgerow', speciesId: 'dark_eyed_junco', regionId: 'english_hedgerow', viewId: 'hedgerow_village', months: [10, 11, 0, 1, 2, 3, 4], feathers: 6, form: 's', homeText: 'eastern North America',
    where: 'under a garden bird table', why: 'The grey eastern kind, not the hooded one you know. A few have stayed all winter at English bird tables.' },
  // ── eastern birds out west ──
  { id: 'wtsp_pacific', speciesId: 'white_throated_sparrow', regionId: 'pacific_coast', viewId: 'pacific_coast', months: [9, 10, 11, 0, 1, 2, 3], feathers: 3,
    where: 'under a feeder in a coastal garden', why: 'A few stray west each winter and tag along with the flocks of Golden-crowned Sparrows.' },
  { id: 'rbgr_pacific', speciesId: 'rose_breasted_grosbeak', regionId: 'pacific_coast', viewId: 'pacific_redwoods', months: [4, 5, 8, 9, 10], feathers: 3,
    where: 'at a feeder by the redwoods', why: 'A few eastern grosbeaks drift west every spring and autumn, and birders here watch for them.' },
  { id: 'baor_pacific', speciesId: 'baltimore_oriole', regionId: 'pacific_coast', viewId: 'pacific_coast', months: [8, 9, 10, 11, 0, 1, 2], feathers: 3,
    where: 'at a hummingbird feeder in a lighthouse garden', why: 'An eastern oriole among the western birds. A few spend the winter in coastal gardens.' },
  { id: 'inbu_pacific', speciesId: 'indigo_bunting', regionId: 'pacific_coast', viewId: 'pacific_mountain', months: [4, 5, 6], feathers: 3,
    where: 'singing in a weedy meadow by the lake', why: 'A few overshoot west in spring, and now and then one stays to sing all summer.' },
  { id: 'rbgr_desert', speciesId: 'rose_breasted_grosbeak', regionId: 'desert_canyon', viewId: 'desert_creek', months: [4, 5, 8, 9], feathers: 3,
    where: 'in the cottonwoods along the creek', why: 'Rare out here, where its western cousin, the Black-headed Grosbeak, is the one that nests.' },
  { id: 'inbu_desert', speciesId: 'indigo_bunting', regionId: 'desert_canyon', viewId: 'desert_creek', months: [4, 5, 6, 7], feathers: 3,
    where: 'in the willows by the creek', why: 'A few eastern buntings reach the canyons most summers, and birders still drive out for them.' },
  // ── western birds back east ──
  { id: 'ruhu_eastern', speciesId: 'rufous_hummingbird', regionId: 'eastern_backyard', viewId: 'eastern_backyard', months: [9, 10, 11, 0, 1], feathers: 3,
    where: 'at a nectar feeder someone left up for the winter', why: 'Most are young birds that flew east instead of south. They are tougher than they look and ride out frosty mornings.' },
  { id: 'vath_eastern', speciesId: 'varied_thrush', regionId: 'eastern_backyard', viewId: 'eastern_woods', months: [10, 11, 0, 1, 2, 3], feathers: 4,
    where: 'under a feeder at the edge of the woods', why: 'A thrush of the Pacific rain forest, alone in the snow two thousand miles from home.' },
  { id: 'towa_eastern', speciesId: 'townsends_warbler', regionId: 'eastern_backyard', viewId: 'eastern_woods', months: [10, 11, 0, 1], feathers: 4,
    where: 'at a suet cake in a garden by the woods', why: 'Its kind winters on the Pacific coast and in Mexico. This one is getting through an eastern winter on suet.' },
  { id: 'bhgr_eastern', speciesId: 'black_headed_grosbeak', regionId: 'eastern_backyard', viewId: 'eastern_backyard', months: [10, 11, 0, 1, 2, 3], feathers: 4,
    where: 'at a sunflower feeder with the cardinals', why: 'A western grosbeak that went the wrong way. Kept fed, some stay the whole winter.' },
  { id: 'weta_eastern', speciesId: 'western_tanager', regionId: 'eastern_backyard', viewId: 'eastern_shore', months: [9, 10, 11, 0], feathers: 4,
    where: 'in the bayberry bushes by the shore', why: 'Most go south to Mexico for the winter. This one went east instead.' },
  // ── a desert bird far from its mesquite ──
  { id: 'vefl_eastern', speciesId: 'vermilion_flycatcher', regionId: 'eastern_backyard', viewId: 'eastern_shore', months: [9, 10, 11, 0, 1, 2], feathers: 4,
    where: 'on a fence by the marsh', why: 'A desert flycatcher a very long way east. Birders drive for hours to see one here.' },
  { id: 'vefl_pacific', speciesId: 'vermilion_flycatcher', regionId: 'pacific_coast', viewId: 'pacific_coast', months: [9, 10, 11, 0, 1, 2], feathers: 3,
    where: 'on a fence post by the beach', why: 'Rare on this coast, far north-west of its desert home.' },
  // ── wanderers from the other homes, so more homes have news of their own ──
  { id: 'bowa_eastern', speciesId: 'bohemian_waxwing', regionId: 'eastern_backyard', viewId: 'eastern_woods', months: [11, 0, 1, 2], feathers: 4, homeText: 'the far north',
    where: 'stripping the berries off a crabapple by the woods', why: 'The same bird breeds across the far north of the world. In a winter when the berries fail, flocks sweep south out of Canada, and a few reach eastern gardens.' },
  { id: 'bowa_pacific', speciesId: 'bohemian_waxwing', regionId: 'pacific_coast', viewId: 'pacific_mountain', months: [11, 0, 1, 2], feathers: 3, homeText: 'the far north',
    where: 'in a mountain-ash by the lake', why: 'The same bird breeds across the far north of the world. In a big irruption winter a few come down out of Canada this far.' },
  { id: 'grki_desert', speciesId: 'great_kiskadee', regionId: 'desert_canyon', viewId: 'desert_creek', months: [9, 10, 11, 0, 1, 2, 3], feathers: 5,
    where: 'calling from a cottonwood over the creek', why: 'A loud tropical flycatcher that reaches south Texas. Only a handful have ever turned up this far west.' },
  { id: 'coha_pacific', speciesId: 'costas_hummingbird', regionId: 'pacific_coast', viewId: 'pacific_coast', months: [10, 11, 0, 1, 2], feathers: 3,
    where: 'at a nectar feeder in a lighthouse garden', why: 'A desert hummingbird. A few wander far up the coast in winter and settle at one faithful feeder.' },
];

export const CHASE_BY_ID = Object.assign(Object.create(null), Object.fromEntries(CHASES.map(c => [c.id, c])));

// The Bird Observatory (sponsored with golden feathers and some coins). Real observatories, such as Cape May in New
// Jersey or Fair Isle in Scotland, count migrants, ring birds and put out the news when a rarity turns up.
export const OBSERVATORY_LEVELS = [
  { level: 1, name: 'A notice board', note: 'Pinned up by the door: sightings from all over, in pencil.' },
  { level: 2, name: 'A rare bird line', note: 'Local birders phone in what they find, the day they find it.' },
  { level: 3, name: 'A ringing hut', note: 'Volunteers ring passing birds, and catch wanderers early.' },
  { level: 4, name: 'A seawatch hide', note: 'A plank hide on the point, staffed from first light.' },
  { level: 5, name: 'A warden', note: 'Someone out on the patch every day, all year.' },
  { level: 6, name: 'Its own bird report', note: 'A yearly book of every record, yours among them.' },
];
