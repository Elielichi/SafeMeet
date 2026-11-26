const NOMINATIM_URL = process.env.NOMINATIM_URL ?? "https://nominatim.openstreetmap.org";
const USER_AGENT = process.env.NOMINATIM_USER_AGENT ?? "SafeMeet/0.1 (development@localhost)";

export async function searchPlaces(query, limit = 5) {
  const url = new URL("/search", NOMINATIM_URL);
  url.search = new URLSearchParams({ q: query, format: "jsonv2", addressdetails: "1", limit: String(limit), countrycodes: "pe", bounded: "0" }).toString();
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" } });
  if (!response.ok) throw new Error(`Nominatim respondió ${response.status}`);
  const data = await response.json();
  return data.map((place) => ({
    id: `${place.osm_type}-${place.osm_id}`,
    label: place.display_name,
    lat: Number(place.lat),
    lng: Number(place.lon),
    boundingBox: place.boundingbox.map(Number),
    category: place.category,
    type: place.type,
  }));
}
