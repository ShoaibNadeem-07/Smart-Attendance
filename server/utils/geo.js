/**
 * Haversine formula to calculate distance between two GPS coordinates
 * Returns distance in meters
 */
function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000; // Earth's radius in meters
  const toRad = (deg) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Check if a location is within the allowed radius of the college
 */
function isWithinRadius(lat, lng) {
  const collegeLat = parseFloat(process.env.COLLEGE_LAT);
  const collegeLng = parseFloat(process.env.COLLEGE_LNG);
  const allowedRadius = parseFloat(process.env.ALLOWED_RADIUS_METERS) || 100;

  const distance = getDistance(lat, lng, collegeLat, collegeLng);
  return { withinRadius: distance <= allowedRadius, distance: Math.round(distance) };
}

module.exports = { getDistance, isWithinRadius };
