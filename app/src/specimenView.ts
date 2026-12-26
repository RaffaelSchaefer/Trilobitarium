import type { Place } from "./api.ts";
import type { Match } from "./locationMatch.ts";
import type { SpecimenTab } from "./navigation.ts";

// A parenthesized subgenus belongs to the name. Only separate an
// unambiguous trailing author citation and preserve its original text.
export function splitAuthority(label: string) {
  const match = /^(.+?)\s+(\([^()]*\b\d{4}[a-z]?\))$/iu.exec(label);
  return match ? { name: match[1], authority: match[2] } : { name: label };
}

export function specimenTabs(requested: SpecimenTab, biology: boolean) {
  const tabs: SpecimenTab[] = ["overview"];
  if (biology) tabs.push("biology");
  return { tabs, active: tabs.includes(requested) ? requested : "overview" };
}

// A match is just the center for the regional relief, never a specimen coordinate.
export function terrainCenter(place: Place, region?: Match) {
  if (place.lat != null && place.lon != null) {
    return { lat: place.lat, lon: place.lon };
  }
  if (
    place.lat != null ||
    place.lon != null ||
    !region ||
    region.kind === "review"
  )
    return;
  const { lat, lon, name } = region.point;
  return { lat, lon, near: name };
}
