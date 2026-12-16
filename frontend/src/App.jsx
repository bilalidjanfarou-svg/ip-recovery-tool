import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL;
const HISTORY_KEY = "ip-history";
const HISTORY_MAX = 8;

async function getJson(path) {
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

function fetchGeo(ip) {
  return getJson(`/geo/${encodeURIComponent(ip)}`);
}

function geoErrorMessage(err) {
  // 404 (introuvable) et 422 (IP invalide) : le message de l'API est lisible
  if (err.status === 404 || err.status === 422) {
    return err.message;
  }
  return "La localisation est indisponible pour le moment.";
}

function countryName(code) {
  try {
    return new Intl.DisplayNames(["fr"], { type: "region" }).of(code);
  } catch {
    return code;
  }
}

function placeLabel(geo) {
  const country =
    geo.country_name ?? (geo.country ? countryName(geo.country) : null);
  return (
    [geo.city, country].filter(Boolean).join(", ") || "Localisation inconnue"
  );
}

function loadHistory() {
  try {
    const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistory(items) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  } catch {
    // stockage indisponible (navigation privée, par exemple) : on ignore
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
  const [myIp, setMyIp] = useState(null); // l'IP du visiteur
  const [currentIp, setCurrentIp] = useState(null); // l'IP actuellement affichée
  const [geo, setGeo] = useState(null);
  const [error, setError] = useState(null);
  const [geoError, setGeoError] = useState(null);
  const [loading, setLoading] = useState(true); // chargement initial
  const [geoLoading, setGeoLoading] = useState(false); // recherche en cours
  const [query, setQuery] = useState("");
  const [history, setHistory] = useState(loadHistory);

  const clock = useClock(geo?.timezone);

  // Sauvegarde l'historique dans le navigateur à chaque modification
  useEffect(() => {
    saveHistory(history);
  }, [history]);

  // Chargement initial : l'IP du visiteur, puis sa localisation
  useEffect(() => {
    async function load() {
      try {
        const data = await getJson("/my-ip");
        setMyIp(data.your_ip);
        setCurrentIp(data.your_ip);

        try {
          setGeo(await fetchGeo(data.your_ip));
        } catch (err) {
          console.error("Erreur géolocalisation :", err);
          setGeoError(geoErrorMessage(err));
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

  async function runSearch(rawIp, remember = true) {
    const target = rawIp.trim();
    if (!target) return;

    setGeoLoading(true);
    setGeoError(null);
    try {
      const data = await fetchGeo(target);
      const resolvedIp = data.ip ?? target;
      setGeo(data);
      setCurrentIp(resolvedIp);

      if (remember) {
        const entry = { ip: resolvedIp, label: placeLabel(data) };
        setHistory((prev) =>
          [entry, ...prev.filter((item) => item.ip !== entry.ip)].slice(
            0,
            HISTORY_MAX
          )
        );
      }
    } catch (err) {
      console.error("Erreur recherche :", err);
      setGeoError(geoErrorMessage(err));
    } finally {
      setGeoLoading(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    runSearch(query);
  }

  function handleHistoryClick(ip) {
    setQuery(ip);
    runSearch(ip);
  }

  function backToMine() {
    if (myIp) {
      setQuery("");
      runSearch(myIp, false);
    }
  }

  const busy = loading || geoLoading;
  const waitingIp = loading && !currentIp;
  const isOwn = currentIp !== null && currentIp === myIp;
  const ipVersion = currentIp
    ? currentIp.includes(":")
      ? "IPv6"
      : "IPv4"
    : null;
  const place = geo
    ? [geo.region, geo.postal].filter(Boolean).join(" · ")
    : null;
  const asn = geo?.asn
    ? String(geo.asn).startsWith("AS")
      ? String(geo.asn)
      : `AS${geo.asn}`
    : null;

  const status = error ? "error" : myIp ? "ok" : "loading";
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

      <form className="search" onSubmit={handleSubmit}>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher une adresse IP (ex. 8.8.8.8)"
          aria-label="Adresse IP à rechercher"
          autoComplete="off"
          spellCheck={false}
        />
        <button className="btn" type="submit" disabled={busy || !query.trim()}>
          Rechercher
        </button>
        {myIp && !isOwn && (
          <button
            className="btn secondary"
            type="button"
            onClick={backToMine}
            disabled={busy}
          >
            Revenir à mon IP
          </button>
        )}
      </form>

      <div className="stats">
        <Stat
          label={isOwn ? "Votre adresse IP" : "Adresse IP recherchée"}
          value={currentIp}
          sub={ipVersion}
          mono
          loading={waitingIp}
        />
        <Stat
          label="Pays"
          value={countryValue}
          sub={geo?.continent}
          loading={busy}
        />
        <Stat label="Ville" value={geo?.city} sub={place} loading={busy} />
        <Stat
          label="Fournisseur d'accès"
          value={geo?.org}
          sub={asn}
          loading={busy}
        />
      </div>

      <div className="main-grid">
        <Panel title="Localisation approximative">
          {busy ? (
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
              <Row label="Organisation" value={geo?.org} loading={busy} />
              <Row label="Numéro ASN" value={asn} loading={busy} />
              <Row label="Version" value={ipVersion} loading={waitingIp} />
              <Row label="Continent" value={geo?.continent} loading={busy} />
            </dl>
          </Panel>

          <Panel title="Heure locale">
            {busy ? (
              <Skeleton />
            ) : (
              <div className="clock">{clock ?? "--:--:--"}</div>
            )}
            <dl className="details">
              <Row label="Fuseau horaire" value={geo?.timezone} loading={busy} />
              <Row label="Décalage UTC" value={geo?.utc_offset} loading={busy} />
            </dl>
          </Panel>
        </div>
      </div>

      <div className="history-panel">
        <Panel title="Historique des recherches">
          {history.length === 0 ? (
            <p className="empty">Aucune recherche pour le moment.</p>
          ) : (
            <>
              <ul className="history">
                {history.map((item) => (
                  <li key={item.ip}>
                    <button
                      className="history-item"
                      type="button"
                      onClick={() => handleHistoryClick(item.ip)}
                      disabled={busy}
                    >
                      <span className="mono">{item.ip}</span>
                      <span className="history-label">{item.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <button
                className="link-button"
                type="button"
                onClick={() => setHistory([])}
              >
                Effacer l'historique
              </button>
            </>
          )}
        </Panel>
      </div>

      <p className="note">
        La localisation est approximative : elle correspond souvent à la
        position de votre fournisseur d'accès, pas à votre adresse exacte.
      </p>
    </div>
  );
}

export default App;