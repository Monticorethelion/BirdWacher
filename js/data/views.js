// Porchlight Birds — porch views.
// Every home region has three views from the porch: the one it always had ("classic", whose id is the region id)
// and two more, so a player can pick the one most like where they really live. A view only changes the scenery:
// the birds, prices, seasons and luck all belong to the region. The art for each view lives in js/art/views/.
//
//   VIEWS            [{ id, region, name, blurb }]   in display order, the classic view first in each region
//   VIEWS_BY_REGION  { regionId: [view] }
//   VIEW_BY_ID       { viewId: view }
//   viewOf(regionId, viewId) -> the view id to draw: viewId when it belongs to that region, else the classic (regionId)
//   pickViewId(regionId, viewId) -> what a save keeps: a non-classic view of that region, or null (the classic view)

export const VIEWS = [
  { id: 'eastern_backyard', region: 'eastern_backyard', name: 'Farm garden', blurb: 'Vegetable beds, a washing line and a red barn over the lawn.' },
  { id: 'eastern_woods', region: 'eastern_backyard', name: 'Hardwood woods', blurb: 'Oaks, maples and a creek under the trees, an old stone wall.' },
  { id: 'eastern_shore', region: 'eastern_backyard', name: 'Salt marsh shore', blurb: 'Marsh grass, dunes and a shingled cottage by the bay.' },

  { id: 'pacific_coast', region: 'pacific_coast', name: 'Lighthouse point', blurb: 'Sea stacks, a lighthouse and a driftwood beach.' },
  { id: 'pacific_redwoods', region: 'pacific_coast', name: 'Redwood grove', blurb: 'Giant trunks, sword ferns and fog drifting through.' },
  { id: 'pacific_mountain', region: 'pacific_coast', name: 'Mountain lake', blurb: 'A snowy volcano over a still lake and dark firs.' },

  { id: 'desert_canyon', region: 'desert_canyon', name: 'Mesa and wash', blurb: 'Red cliffs, a long mesa and saguaros by a dry wash.' },
  { id: 'desert_town', region: 'desert_canyon', name: 'Adobe town', blurb: 'Flat-roofed neighbours, a mission bell tower and a palo verde.' },
  { id: 'desert_creek', region: 'desert_canyon', name: 'Cottonwood creek', blurb: 'A creek lined with cottonwoods under a sky-island range.' },

  { id: 'english_hedgerow', region: 'english_hedgerow', name: 'Farm fields', blurb: 'Patchwork fields, sheep and a thatched cottage.' },
  { id: 'hedgerow_village', region: 'english_hedgerow', name: 'Village green', blurb: 'A duck pond, a church spire and a row of cottages.' },
  { id: 'hedgerow_seaside', region: 'english_hedgerow', name: 'Seaside', blurb: 'White cliffs, a little harbour and beach huts.' },

  { id: 'rainforest_lodge', region: 'rainforest_lodge', name: 'Waterfall', blurb: 'A waterfall pool in the forest, palms and heliconias.' },
  { id: 'rainforest_river', region: 'rainforest_lodge', name: 'Jungle river', blurb: 'A wide brown river, a dugout canoe and buttress roots.' },
  { id: 'rainforest_volcano', region: 'rainforest_lodge', name: 'Volcano view', blurb: 'A cone volcano over a lake and forest-edge pasture.' },

  { id: 'outback_station', region: 'outback_station', name: 'Windmill paddock', blurb: 'Red dirt, a windmill and tank, termite mounds.' },
  { id: 'outback_creek', region: 'outback_station', name: 'Gum creek', blurb: 'River red gums along a sandy creek and a waterhole.' },
  { id: 'outback_coast', region: 'outback_station', name: 'Bush coast', blurb: 'A eucalypt headland, banksias and a long beach.' },
];

export const VIEW_BY_ID = Object.fromEntries(VIEWS.map(v => [v.id, v]));
export const VIEWS_BY_REGION = {};
for (const v of VIEWS) (VIEWS_BY_REGION[v.region] ||= []).push(v);

/** The view id to draw for a region: viewId when it is one of that region's views, else the region's classic view. */
export function viewOf(regionId, viewId) {
  const v = VIEW_BY_ID[viewId];
  return v && v.region === regionId ? v.id : regionId;
}
/** What a save keeps for a region's view: a non-classic view of that region, or null (the classic view). */
export function pickViewId(regionId, viewId) {
  const v = VIEW_BY_ID[viewId];
  return v && v.region === regionId && v.id !== regionId ? v.id : null;
}
