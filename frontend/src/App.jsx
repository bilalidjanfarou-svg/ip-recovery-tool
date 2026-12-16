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

// Horloge qui se met à jour chaque seconde, dans le fuseau horaire donné
function useClock(timeZone) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!timeZone) return null;
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(now);
  } catch {
    return null;
  }
}

function Skeleton() {
  return <span className="skeleton" />;
}

function Stat({ label, value, sub, mono = false, loading = false }) {
  return (
    <section className="panel">
      <div className="stat-label">{label}</div>
      <div className={mono ? "stat-value mono" : "stat-value"}>
        {loading ? <Skeleton /> : (value ?? "Inconnu")}
      </div>
      {sub && !loading && <div className="stat-sub">{sub}</div>}
    </section>
  );
}

function Panel({ title, children }) {
  return (
    <section className="panel">
      <h2 className="panel-title">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, value, loading = false }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{loading ? <Skeleton /> : (value ?? "Inconnu")}</dd>
    </div>
  );
}

function App() {
  const [ip, setIp] = useState(null);
  const [geo, setGeo] = useState(null);
  const [error, setError] = useState(null);
  const [geoError, setGeoError] = useState(null);
  const [loading, setLoading] = useState(true);

  const clock = useClock(geo?.timezone);

  useEffect(() => {
    async function load() {
      try {
        const data = await getJson("/my-ip");
        setIp(data.your_ip);

        try {
          setGeo(await getJson(`/geo/${data.your_ip}`));
        } catch (err) {
          console.error("Erreur géolocalisation :", err);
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

  const waitingIp = loading && !ip;
  const ipVersion = ip ? (ip.includes(":") ? "IPv6" : "IPv4") : null;
  const place = geo
    ? [geo.region, geo.postal].filter(Boolean).join(" · ")
    : null;
  const asn = geo?.asn
    ? String(geo.asn).startsWith("AS")
      ? String(geo.asn)
      : `AS${geo.asn}`
    : null;

  const status = error ? "error" : ip ? "ok" : "loading";
  const statusLabel = {
    ok: "API en ligne",
    error: "API injoignable",
    loading: "Connexion...",
  }[status];

  const countryValue = geo?.country ? (
    <>
      <img
        className="flag"
        src={`https://flagcdn.com/w40/${geo.country.toLowerCase()}.png`}
        alt=""
        onError={(e) => {
          e.currentTarget.style.display = "none";
        }}
      />
      {countryName(geo.country)}
    </>
  ) : null;

  let mapSrc = null;
  let mapUrl = null;
  if (geo?.loc) {
    const [lat, lon] = geo.loc.split(",").map(Number);
    if (!Number.isNaN(lat) && !Number.isNaN(lon)) {
      const d = 0.15;
      mapSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${lon - d},${lat - d},${lon + d},${lat + d}&layer=mapnik&marker=${lat},${lon}`;
      mapUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=10/${lat}/${lon}`;
    }
  }

  return (
    <div className="dashboard">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">🌐</div>
          <div>
            <h1>Tableau de bord IP</h1>
            <p>Votre adresse IP et sa localisation approximative</p>
          </div>
        </div>
        <span className={`pill ${status}`}>
          <span className="dot" />
          {statusLabel}
        </span>
      </header>

      {waitingIp && (
        <p className="banner">
          Connexion à l'API... (la première requête peut prendre 30 secondes)
        </p>
      )}
      {error && <p className="banner error">{error}</p>}
      {geoError && <p className="banner error">{geoError}</p>}

      <div className="stats">
        <Stat
          label="Adresse IP"
          value={ip}
          sub={ipVersion}
          mono
          loading={waitingIp}
        />
        <Stat
          label="Pays"
          value={countryValue}
          sub={geo?.continent}
          loading={loading}
        />
        <Stat label="Ville" value={geo?.city} sub={place} loading={loading} />
        <Stat
          label="Fournisseur d'accès"
          value={geo?.org}
          sub={asn}
          loading={loading}
        />
      </div>

      <div className="main-grid">
        <Panel title="Localisation approximative">
          {loading ? (
            <div className="map-placeholder">Chargement de la carte...</div>
          ) : mapSrc ? (
            <>
              <iframe
                className="map-frame"
                title="Carte de la localisation approximative"
                src={mapSrc}
                loading="lazy"
              />
              <a
                className="map-link"
                href={mapUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Ouvrir dans OpenStreetMap
              </a>
            </>
          ) : (
            <div className="map-placeholder">Carte indisponible</div>
          )}
        </Panel>

        <div className="side">
          <Panel title="Réseau">
            <dl className="details">
              <Row label="Organisation" value={geo?.org} loading={loading} />
              <Row label="Numéro ASN" value={asn} loading={loading} />
              <Row label="Version" value={ipVersion} loading={waitingIp} />
              <Row label="Continent" value={geo?.continent} loading={loading} />
            </dl>
          </Panel>

          <Panel title="Heure locale">
            {loading ? (
              <Skeleton />
            ) : (
              <div className="clock">{clock ?? "--:--:--"}</div>
            )}
            <dl className="details">
              <Row label="Fuseau horaire" value={geo?.timezone} loading={loading} />
              <Row label="Décalage UTC" value={geo?.utc_offset} loading={loading} />
            </dl>
          </Panel>
        </div>
      </div>

      <p className="note">
        La localisation est approximative : elle correspond souvent à la
        position de votre fournisseur d'accès, pas à votre adresse exacte.
      </p>
    </div>
  );
}

export default App;