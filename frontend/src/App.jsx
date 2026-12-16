import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL;

async function getJson(path) {
  const response = await fetch(`${API_URL}${path}`);
  if (!response.ok) {
    throw new Error(`Erreur ${response.status}`);
  }
  return response.json();
}

function countryName(code) {
  try {
    return new Intl.DisplayNames(["fr"], { type: "region" }).of(code);
  } catch {
    return code;
  }
}

function App() {
  const [ip, setIp] = useState(null);
  const [geo, setGeo] = useState(null);
  const [error, setError] = useState(null);
  const [geoError, setGeoError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const data = await getJson("/my-ip");
        setIp(data.your_ip);

        try {
          setGeo(await getJson(`/geo/${data.your_ip}`));
        } catch {
          setGeoError("La localisation est indisponible pour le moment.");
        }
      } catch {
        setError("Impossible de contacter l'API. Réessaie dans un instant.");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  let mapUrl = null;
  if (geo?.loc) {
    const [lat, lon] = geo.loc.split(",");
    mapUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=10/${lat}/${lon}`;
  }

  return (
    <main>
      <h1>Quelle est mon adresse IP ?</h1>

      {loading && !ip && (
        <p>Chargement... (la première requête peut prendre 30 secondes)</p>
      )}
      {error && <p>{error}</p>}

      {ip && (
        <p>
          Votre adresse IP : <strong>{ip}</strong>
        </p>
      )}

      {ip && loading && <p>Recherche de la localisation...</p>}
      {geoError && <p>{geoError}</p>}

      {geo && (
        <>
          <ul>
            <li>Ville : {geo.city ?? "Inconnue"}</li>
            <li>Région : {geo.region ?? "Inconnue"}</li>
            <li>Pays : {geo.country ? countryName(geo.country) : "Inconnu"}</li>
            <li>Fournisseur d'accès : {geo.org ?? "Inconnu"}</li>
          </ul>
          {mapUrl && (
            <p>
              <a href={mapUrl} target="_blank" rel="noopener noreferrer">
                Voir sur la carte
              </a>
            </p>
          )}
          <p>
            <small>
              La localisation est approximative : elle correspond souvent à la
              position de votre fournisseur d'accès, pas à votre adresse exacte.
            </small>
          </p>
        </>
      )}
    </main>
  );
}

export default App;