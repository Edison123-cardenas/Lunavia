import { LunarSite } from './lunar-models';

/**
 * Coordinates are the centers of the published PGDA ROI bounds. They are not
 * certified landing coordinates. The ROI shapefiles use a south-polar
 * stereographic projection, MOON_ME / DE421, with lunar radius 1,737,400 m.
 */
export const LUNAR_SITES: readonly LunarSite[] = [
  {
    id: 'site01',
    name: 'Connecting Ridge',
    region: 'PGDA Site 01',
    latitude: -89.46,
    longitude: 222.13,
    sourceLabel: 'NASA GSFC PGDA · LOLA Site 01',
    sourceUrl: 'https://pgda.gsfc.nasa.gov/products/78',
    roiBoundsMeters: { xMin: -11657.5, xMax: -10167.5, yMin: -12637.5, yMax: -11492.5 },
    summary:
      'Cresta próxima al polo sur con productos LOLA de elevación, pendiente e incertidumbre a 5 m/píxel.',
  },
  {
    id: 'site04',
    name: 'Shackleton Rim',
    region: 'PGDA Site 04',
    latitude: -89.77,
    longitude: 203.29,
    sourceLabel: 'NASA GSFC PGDA · LOLA Site 04',
    sourceUrl: 'https://pgda.gsfc.nasa.gov/products/78',
    roiBoundsMeters: { xMin: -2842.5, xMax: -2627.5, yMin: -6802.5, yMax: -5902.5 },
    summary:
      'Región de interés sobre el borde de Shackleton con topografía e incertidumbre publicadas por LOLA.',
  },
] as const;

export function getLunarSite(id: string): LunarSite {
  return LUNAR_SITES.find((site) => site.id === id) ?? LUNAR_SITES[0];
}
