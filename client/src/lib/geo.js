function isValidCoord(v) {
  return v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
}

/**
 * Haversine distance between two coordinates in kilometers.
 */
export function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  if (!isValidCoord(lat1) || !isValidCoord(lng1) || !isValidCoord(lat2) || !isValidCoord(lng2)) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLng = toRad(Number(lng2) - Number(lng1));
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(Number(lat1))) *
      Math.cos(toRad(Number(lat2))) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

/**
 * Reverse geocode coordinates via OpenStreetMap Nominatim free web API.
 */
export async function reverseGeocode(lat, lng) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=en&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'Accept-Language': 'en',
      },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const addr = data.address || {};
    const streetParts = [
      addr.house_number,
      addr.road || addr.neighbourhood || addr.suburb,
      addr.suburb && addr.suburb !== addr.road ? addr.suburb : '',
    ].filter(Boolean);
    const street =
      streetParts.join(', ') ||
      (data.display_name ? data.display_name.split(',').slice(0, 2).join(', ').trim() : '');
    const city = addr.city || addr.town || addr.state_district || addr.state || 'Dhaka';
    return { street, city, displayName: data.display_name || '' };
  } catch {
    return null;
  }
}

export function buildGoogleMapsDirectionsUrl(origin, destination) {
  if (!destination) return 'https://www.google.com/maps';

  const hasDestCoords =
    destination.lat !== null &&
    destination.lat !== undefined &&
    destination.lng !== null &&
    destination.lng !== undefined &&
    Number.isFinite(Number(destination.lat)) &&
    Number.isFinite(Number(destination.lng));

  const destQuery = hasDestCoords
    ? `${destination.lat},${destination.lng}`
    : encodeURIComponent(
        [destination.name, destination.street || destination.address, destination.city]
          .filter(Boolean)
          .join(', ') || 'Dhaka, Bangladesh'
      );

  const hasOriginCoords =
    origin &&
    origin.lat !== null &&
    origin.lat !== undefined &&
    origin.lng !== null &&
    origin.lng !== undefined &&
    Number.isFinite(Number(origin.lat)) &&
    Number.isFinite(Number(origin.lng));

  if (hasOriginCoords) {
    return `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${destQuery}&travelmode=driving`;
  }

  return `https://www.google.com/maps/dir/?api=1&destination=${destQuery}&travelmode=driving`;
}
