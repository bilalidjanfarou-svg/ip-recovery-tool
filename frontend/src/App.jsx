import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL;
const HISTORY_KEY = "ip-history";
const HISTORY_MAX = 8;
const THEME_KEY = "ip-theme";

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

// Thème : "light", "dark", ou null pour suivre le réglage du système
function systemTheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function loadTheme() {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return stored === "light" || stored === "dark" ? stored : null;
  } catch {
    return null;
  }
}

// Distance en km entre deux points GPS (formule de haversine)
function distanceKm(lat1, lon1, lat2, lon2) {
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
function buildMap(lat, lon, span, zoom) {
  return {
    src: `https://www.openstreetmap.org/export/embed.html?bbox=${lon - span},${lat - span},${lon + span},${lat + span}&layer=mapnik&marker=${lat},${lon}`,
    url: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=${zoom}/${lat}/${lon}`,
  };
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

function Stat({ label, value, sub, action, mono = false, loading = false }) {
  return (
    <section className="panel">
      <div className="stat-label">{label}</div>
      <div className={mono ? "stat-value mono" : "stat-value"}>
        {loading ? <Skeleton /> : (value ?? "Inconnu")}
      </div>
      {sub && !loading && <div className="stat-sub">{sub}</div>}
      {action && !loading && <div>{action}</div>}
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
  const [theme, setTheme] = useState(loadTheme);
  const [copied, setCopied] = useState(false);

  // Position réelle de l'appareil (demandée au navigateur, jamais envoyée à l'API)
  const [devicePos, setDevicePos] = useState(null);
  const [deviceStatus, setDeviceStatus] = useState("idle"); // idle | asking | denied | unavailable
  const [mapView, setMapView] = useState("ip"); // ip | device

  const clock = useClock(geo?.timezone);

  // Sauvegarde l'historique dans le navigateur à chaque modification
  useEffect(() => {
    saveHistory(history);
  }, [history]);

  // Applique et mémorise le thème choisi (null = on suit le système)
  useEffect(() => {
    const root = document.documentElement;
    if (theme) {
      root.dataset.theme = theme;
      try {
        localStorage.setItem(THEME_KEY, theme);
      } catch {
        // stockage indisponible : le choix vaudra pour cette visite seulement
      }
    } else {
      delete root.dataset.theme;
    }
  }, [theme]);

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

  function toggleTheme() {
    setTheme((current) =>
      (current ?? systemTheme()) === "dark" ? "light" : "dark"
    );
  }

  async function copyIp() {
    if (!currentIp) return;
    try {
      await navigator.clipboard.writeText(currentIp);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  function locateDevice() {
    if (!("geolocation" in navigator)) {
      setDeviceStatus("unavailable");
      return;
    }
    setDeviceStatus("asking");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDevicePos({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
        setDeviceStatus("idle");
        setMapView("device");
      },
      (err) => {
        // code 1 : refus de l'utilisateur ; autres : position indisponible ou délai dépassé
        setDeviceStatus(err.code === 1 ? "denied" : "unavailable");
      },
      { timeout: 10000, maximumAge: 60000 }
    );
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

  const effectiveTheme = theme ?? systemTheme();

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

  // Point de l'IP sur la carte
  let ipPoint = null;
  if (geo?.loc) {
    const [lat, lon] = geo.loc.split(",").map(Number);
    if (!Number.isNaN(lat) && !Number.isNaN(lon)) {
      ipPoint = { lat, lon };
    }
  }

  // La comparaison n'a de sens que pour l'IP du visiteur lui-même
  const showDevice = isOwn && devicePos !== null;
  const activeView = showDevice ? mapView : "ip";
  let map = null;
  if (activeView === "device") {
    map = buildMap(devicePos.lat, devicePos.lon, 0.02, 15);
  } else if (ipPoint) {
    map = buildMap(ipPoint.lat, ipPoint.lon, 0.15, 10);
  }
  const gapKm =
    showDevice && ipPoint
      ? distanceKm(devicePos.lat, devicePos.lon, ipPoint.lat, ipPoint.lon)
      : null;

  const deviceMessage = {
    asking: "En attente de l'autorisation de votre navigateur...",
    denied:
      "Autorisation refusée. Vous pouvez la réactiver dans les réglages du site (icône à gauche de l'adresse).",
    unavailable:
      "Position indisponible (pas de signal, ou fonction non supportée).",
  }[deviceStatus];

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
        <div className="topbar-actions">
          <span className={`pill ${status}`}>
            <span className="dot" />
            {statusLabel}
          </span>
          <button
            className="icon-btn"
            type="button"
            onClick={toggleTheme}
            aria-label={
              effectiveTheme === "dark"
                ? "Passer en mode clair"
                : "Passer en mode sombre"
            }
            title={
              effectiveTheme === "dark"
                ? "Passer en mode clair"
                : "Passer en mode sombre"
            }
          >
            {effectiveTheme === "dark" ? "☀️" : "🌙"}
          </button>
        </div>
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
          action={
            currentIp && (
              <button className="copy-btn" type="button" onClick={copyIp}>
                {copied ? "Copié ✓" : "Copier"}
              </button>
            )
          }
          mono
          loading={waitingIp}
        />
        <Stat
          label="Pays"
          value={countryValue}
          sub={geo?.continent}
          loading={busy}
        />
        <Stat
          label="Ville (selon l'IP)"
          value={geo?.city}
          sub={place}
          loading={busy}
        />
        <Stat
          label="Fournisseur d'accès"
          value={geo?.org}
          sub={asn}
          loading={busy}
        />
      </div>

      <div className="main-grid">
        <Panel title="Localisation">
          {busy ? (
            <div className="map-placeholder">Chargement de la carte...</div>
          ) : map ? (
            <>
              {showDevice && (
                <div className="map-tabs">
                  <button
                    type="button"
                    className={activeView === "ip" ? "tab active" : "tab"}
                    onClick={() => setMapView("ip")}
                  >
                    Position selon l'IP
                  </button>
                  <button
                    type="button"
                    className={activeView === "device" ? "tab active" : "tab"}
                    onClick={() => setMapView("device")}
                  >
                    Ma position précise
                  </button>
                </div>
              )}
              <iframe
                key={map.src}
                className="map-frame"
                title="Carte de la localisation"
                src={map.src}
                loading="lazy"
              />
              <div className="map-actions">
                <a
                  className="map-link"
                  href={map.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Ouvrir dans OpenStreetMap
                </a>
              </div>
            </>
          ) : (
            <div className="map-placeholder">Carte indisponible</div>
          )}
        </Panel>

        <div className="side">
          {isOwn && (
            <Panel title="Position de l'appareil">
              {!devicePos && (
                <p className="device-text">
                  La position par IP est celle de votre fournisseur d'accès. Le
                  navigateur peut donner la position réelle de votre appareil,
                  si vous l'autorisez. Elle reste dans votre navigateur et
                  n'est envoyée à aucun serveur.
                </p>
              )}
              {deviceMessage && (
                <p
                  className={
                    deviceStatus === "asking"
                      ? "device-text"
                      : "device-text error"
                  }
                >
                  {deviceMessage}
                </p>
              )}
              {devicePos && (
                <dl className="details">
                  <Row label="Latitude" value={devicePos.lat.toFixed(5)} />
                  <Row label="Longitude" value={devicePos.lon.toFixed(5)} />
                  <Row
                    label="Précision"
                    value={
                      devicePos.accuracy >= 1000
                        ? `± ${(devicePos.accuracy / 1000).toFixed(1)} km`
                        : `± ${Math.round(devicePos.accuracy)} m`
                    }
                  />
                </dl>
              )}
              {gapKm !== null && (
                <p className="gap">
                  Écart avec la position donnée par l'IP :{" "}
                  <strong>{Math.round(gapKm)} km</strong>
                </p>
              )}
              <button
                className="btn"
                type="button"
                onClick={locateDevice}
                disabled={deviceStatus === "asking"}
                style={{ marginTop: "1rem" }}
              >
                {devicePos
                  ? "Actualiser ma position"
                  : "Utiliser ma position précise"}
              </button>
            </Panel>
          )}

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
        La localisation par IP est approximative : elle correspond souvent à la
        position de votre fournisseur d'accès, pas à votre adresse exacte.
      </p>
    </div>
  );
}

export default App;