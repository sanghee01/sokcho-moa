import type { Coordinates } from "@/features/events/model/venue";
import { isInMapRegion } from "@/features/map/model/map-pins";

const DECIMAL_COORDINATE_PATTERN = /^-?\d+(?:\.\d+)?$/;

export function nearbyPlacesMapHref({ latitude, longitude }: Coordinates) {
  return `/map?layer=places&center=${latitude.toFixed(5)},${longitude.toFixed(5)}`;
}

export function readNearbyMapCenter(params: URLSearchParams): Coordinates | null {
  if (params.get("layer") !== "places" || params.has("place")) return null;
  const parts = params.get("center")?.split(",");
  if (parts?.length !== 2 || !parts.every((part) => DECIMAL_COORDINATE_PATTERN.test(part))) return null;

  const [latitude, longitude] = parts.map(Number);
  return isInMapRegion(latitude, longitude) ? { latitude, longitude } : null;
}
