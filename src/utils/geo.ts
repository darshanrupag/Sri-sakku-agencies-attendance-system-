import { GPSPosition } from '../types';

/**
 * Calculates the great-circle distance between two geographic coordinates
 * using the Haversine formula, returning the distance in meters.
 */
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Earth's radius in meters
  const toRad = (angle: number) => (angle * Math.PI) / 180;

  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const deltaPhi = toRad(lat2 - lat1);
  const deltaLambda = toRad(lon2 - lon1);

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

/**
 * Formats distance in meters into human-readable string.
 */
export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(2)} km`;
}

/**
 * Validates whether the user's GPS coordinates fall within the workplace geofence radius.
 */
export function isWithinGeofence(
  userLat: number,
  userLng: number,
  locationLat: number,
  locationLng: number,
  radiusMeters: number
): { isInside: boolean; distanceMeters: number } {
  const distance = calculateHaversineDistance(userLat, userLng, locationLat, locationLng);
  return {
    isInside: distance <= radiusMeters,
    distanceMeters: distance,
  };
}

/**
 * Formats GPS coordinates for display.
 */
export function formatCoordinates(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(5)}° ${latDir}, ${Math.abs(lng).toFixed(5)}° ${lngDir}`;
}

/**
 * Evaluates GPS accuracy quality.
 */
export function getAccuracyLevel(accuracy: number): {
  level: 'high' | 'medium' | 'low';
  label: string;
  color: string;
} {
  if (accuracy <= 30) {
    return {
      level: 'high',
      label: `High accuracy (±${Math.round(accuracy)}m)`,
      color: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    };
  } else if (accuracy <= 100) {
    return {
      level: 'medium',
      label: `Medium accuracy (±${Math.round(accuracy)}m)`,
      color: 'text-amber-700 bg-amber-50 border-amber-200',
    };
  } else {
    return {
      level: 'low',
      label: `Low accuracy (±${Math.round(accuracy)}m) - Please move outdoors or near a window`,
      color: 'text-rose-700 bg-rose-50 border-rose-200',
    };
  }
}

/**
 * Wraps navigator.geolocation.getCurrentPosition in a Promise with timeout.
 */
export function getCurrentGPSPosition(): Promise<GPSPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by your browser or device.'));
      return;
    }

    const options: PositionOptions = {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 10000,
    };

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp,
        });
      },
      (err) => {
        let message = 'Unable to determine GPS location.';
        switch (err.code) {
          case err.PERMISSION_DENIED:
            message = 'GPS location permission was denied. Please allow location access in your browser settings to punch attendance.';
            break;
          case err.POSITION_UNAVAILABLE:
            message = 'GPS signal is unavailable. Please check that Location/GPS is turned ON in your phone settings.';
            break;
          case err.TIMEOUT:
            message = 'GPS request timed out. Please try again with clear sky view.';
            break;
        }
        reject(new Error(message));
      },
      options
    );
  });
}
