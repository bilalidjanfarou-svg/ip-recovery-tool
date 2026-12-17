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