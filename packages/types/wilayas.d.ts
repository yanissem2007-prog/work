export interface Wilaya {
  code: string;
  fr: string;
  ar: string;
  lat: number;
  lon: number;
}

/** A member's personal plate. */
export interface MemberPlate {
  serial: number;
  /** "1" (private car) followed by the two-digit year, as on real plates. */
  series: string;
  wilaya: string;
}

export const WILAYAS: readonly Wilaya[];
export function fold(text: string): string;
export function isWilayaCode(code: string): boolean;
export function getWilaya(code: string): Wilaya | undefined;
export function wilayaName(code: string, locale?: string): string;
export function wilayaFromLocation(location?: string | null): string | null;
export function distanceKm(a: string, b: string): number | null;
export function wilayasWithin(code: string, radiusKm: number): string[];
export function formatPlate(plate: MemberPlate): string;
