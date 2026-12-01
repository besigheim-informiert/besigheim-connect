/**
 * Towns the portal covers: Besigheim (with its districts such as Ottmarsheim)
 * and the surrounding municipalities. Events carry one of these names in
 * `gemeinde`, which drives the "in / um Besigheim" filter.
 *
 * Coordinates are the approximate town centres; distances are straight-line
 * ("Luftlinie") and only meant for coarse 5 / 10 / 20 km buckets.
 *
 * Framework-free like `content-schema.ts`, so the Lambda bundle can import it.
 */

export const HEIMATGEMEINDE = "Besigheim";

const koordinaten = {
  Besigheim: [48.9986, 9.1414],
  Löchgau: [49.0039, 9.1069],
  Walheim: [49.0161, 9.1517],
  Gemmrigheim: [49.0278, 9.1556],
  Hessigheim: [48.9944, 9.1872],
  Freudental: [49.0097, 9.0597],
  Erligheim: [49.0233, 9.0939],
  Mundelsheim: [48.9997, 9.2081],
  "Bietigheim-Bissingen": [48.9667, 9.1333],
  Ingersheim: [48.9692, 9.1806],
  "Kirchheim am Neckar": [49.0453, 9.1442],
  Bönnigheim: [49.0397, 9.0947],
  Sachsenheim: [48.9600, 9.0650],
  Tamm: [48.9197, 9.1158],
  "Freiberg am Neckar": [48.9333, 9.2000],
  "Lauffen am Neckar": [49.0733, 9.1475],
  Ludwigsburg: [48.8975, 9.1919],
} as const satisfies Record<string, readonly [number, number]>;

export type Gemeinde = keyof typeof koordinaten;

export const gemeindeValues = Object.keys(koordinaten) as Gemeinde[];

export function isGemeinde(value: unknown): value is Gemeinde {
  return typeof value === "string" && value in koordinaten;
}

/** Straight-line distance from Besigheim in km, rounded to whole kilometres. */
export function entfernungKm(gemeinde: Gemeinde): number {
  const [lat1, lon1] = koordinaten[HEIMATGEMEINDE];
  const [lat2, lon2] = koordinaten[gemeinde];
  const rad = (grad: number) => (grad * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(6371 * 2 * Math.asin(Math.sqrt(a)));
}
