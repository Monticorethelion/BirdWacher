// Porch views for english_hedgerow (placeholder: to be drawn).
export default function views(h) {
  const stub = (col) => ({
    R: { hz: 220, sky: ['#8fbfe0', '#aed3ea', '#c9e3f0', '#e3f1f2'], skyMix: null, clouds: 2, sunX: 318, sunY: 80, dawnX: 120, duskX: 220 },
    scene(k, R) { k.torn((x) => R.hz + Math.sin(x / 60) * 6, col); },
    seasons: {},
    fx: {},
  });
  return { hedgerow_village: stub('#7fa874'), hedgerow_seaside: stub('#c9b98a') };
}
