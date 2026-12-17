export const HISTORY_KEY = "ip-history";
export const HISTORY_MAX = 8;
export const THEME_KEY = "ip-theme";

export function countryName(code) {
  try {
    return new Intl.DisplayNames(["fr"], { type: "region" }).of(code);
  } catch {
    return code;
  }
}

export function placeLabel(geo) {
  const country =
    geo.country_name ?? (geo.country ? countryName(geo.country) : null);
  return (
    [geo.city, country].filter(Boolean).join(", ") || "Localisation inconnue"
  );
}

export function asnLabel(geo) {
  if (!geo?.asn) return null;
  const value = String(geo.asn);
  return value.startsWith("AS") ? value : `AS${value}`;
}

// Extrait {lat, lon} du champ "loc" ("latitude,longitude"), ou null
export function parseLoc(geo) {
  if (!geo?.loc) return null;
  const [lat, lon] = geo.loc.split(",").map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { lat, lon };
}

// Distance en km entre deux points GPS (formule de haversine)
export function distanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Adresses de la carte intégrée et du lien OpenStreetMap pour un point donné
export function buildMap(lat, lon, span, zoom) {
  return {
    src: `https://www.openstreetmap.org/export/embed.html?bbox=${lon - span},${lat - span},${lon + span},${lat + span}&layer=mapnik&marker=${lat},${lon}`,
    url: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=${zoom}/${lat}/${lon}`,
  };
}

export function loadHistory() {
  try {
    const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistory(items) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  } catch {
    // stockage indisponible (navigation privée, par exemple) : on ignore
  }
}

// Thème : "light", "dark", ou null pour suivre le réglage du système
export function systemTheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function loadTheme() {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return stored === "light" || stored === "dark" ? stored : null;
  } catch {
    return null;
  }
}

// Nettoie une saisie : retire "https://", le chemin et le port ("https://google.com/page" -> "google.com")
export function cleanQuery(raw) {
  let value = raw.trim();

  if (value.includes("://")) {
    try {
      value = new URL(value).hostname;
    } catch {
      // saisie inexploitable : on la garde telle quelle, l'API dira si elle est valide
    }
  } else {
    const hostAndPort = value.match(/^([^:/\s]+):\d+(\/.*)?$/);
    if (hostAndPort) {
      value = hostAndPort[1];
    } else if (!value.includes(":")) {
      value = value.split("/")[0];
    }
  }

  return value.replace(/^\[|\]$/g, "").replace(/\.$/, "");
}

// Vrai si la saisie ressemble à une adresse IP (IPv4 ou IPv6) plutôt qu'à un domaine
export function isIpAddress(value) {
  return (
    /^\d{1,3}(\.\d{1,3}){3}$/.test(value) ||
    (value.includes(":") && /^[0-9a-fA-F:.]+$/.test(value))
  );
}