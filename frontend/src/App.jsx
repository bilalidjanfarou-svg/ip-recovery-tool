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
      } catch (err) {
        console.error("Erreur API :", err, "URL utilisée :", API_URL);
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
    <main className="card">
      <h1>Quelle est mon adresse IP ?</h1>

      {loading && !ip && (
        <p className="status">
          Chargement... (la première requête peut prendre 30 secondes)
        </p>
      )}
      {error && <p className="status error">{error}</p>}

      {ip && (
        <div className="ip-box">
          <span className="label">Votre adresse IP</span>
          <strong className="ip">{ip}</strong>
        </div>
      )}

      {ip && loading && <p className="status">Recherche de la localisation...</p>}
      {geoError && <p className="status error">{geoError}</p>}

      {geo && (
        <>
          <dl className="details">
            <div>
              <dt>Ville</dt>
              <dd>{geo.city ?? "Inconnue"}</dd>
            </div>
            <div>
              <dt>Région</dt>
              <dd>{geo.region ?? "Inconnue"}</dd>
            </div>
            <div>
              <dt>Pays</dt>
              <dd>{geo.country ? countryName(geo.country) : "Inconnu"}</dd>
            </div>
            <div>
              <dt>Fournisseur d'accès</dt>
              <dd>{geo.org ?? "Inconnu"}</dd>
            </div>
          </dl>

          {mapUrl && (
            <a
              className="map-link"
              href={mapUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Voir sur la carte
            </a>
          )}

          <p className="note">
            La localisation est approximative : elle correspond souvent à la
            position de votre fournisseur d'accès, pas à votre adresse exacte.
          </p>
        </>
      )}
    </main>
  );
}

export default App;