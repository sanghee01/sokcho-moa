export function formatNearbyDistance(distanceKm: number) {
  if (distanceKm >= 1) return `${distanceKm.toFixed(1)}km`;
  const meters = Math.round(distanceKm * 100) * 10;
  return meters >= 1000 ? "1.0km" : `${meters}m`;
}
