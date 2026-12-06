import { appConfig } from '../config/appConfig';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

const EARTH_RADIUS_M = 6_371_000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Haversine distance between two WGS84 coordinates in metres.
 */
export function haversineMeters(a: Coordinates, b: Coordinates): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);

  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function isRecurrenceMatch(
  newPoint: Coordinates & { roadId: string },
  priorPoint: Coordinates & { roadId: string },
  radiusMeters: number = appConfig.recurrenceRadiusMeters
): { matched: boolean; distanceMeters: number } {
  const distanceMeters = Math.round(haversineMeters(newPoint, priorPoint) * 10) / 10;
  if (newPoint.roadId !== priorPoint.roadId) {
    return { matched: false, distanceMeters };
  }
  return {
    matched: distanceMeters <= radiusMeters,
    distanceMeters,
  };
}
