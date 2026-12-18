export const API_URL = import.meta.env.VITE_API_URL;

export async function getJson(path) {
  const response = await fetch(`${API_URL}${path}`);
  if (!response.ok) {
    let detail = null;
    try {
      detail = (await response.json()).detail;
    } catch {
      // réponse sans JSON : on garde le message générique
    }
    const error = new Error(
      typeof detail === "string" ? detail : `Erreur ${response.status}`
    );
    error.status = response.status;
    throw error;
  }
  return response.json();
}

export function fetchGeo(ip) {
  return getJson(`/geo/${encodeURIComponent(ip)}`);
}
export function geoErrorMessage(err) {
  // 404 (introuvable), 422 (saisie invalide) et 429 (trop de requêtes) :
  // le message de l'API est lisible tel quel
  if (err.status === 404 || err.status === 422 || err.status === 429) {
    return err.message;
  }
  return "La localisation est indisponible pour le moment.";
}
export function resolveDomain(domain) {
  return getJson(`/resolve/${encodeURIComponent(domain)}`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Réessaie quand l'API est en train de se réveiller (hébergement gratuit en veille) :
// erreur réseau, ou réponse 502 / 503 / 504 du proxy
export async function getJsonWithRetry(
  path,
  { tries = 8, delayMs = 5000, onRetry } = {}
) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await getJson(path);
    } catch (err) {
      const waking =
        err.status === undefined || [502, 503, 504].includes(err.status);
      if (!waking || attempt >= tries) throw err;
      onRetry?.(attempt);
      await sleep(delayMs);
    }
  }
}