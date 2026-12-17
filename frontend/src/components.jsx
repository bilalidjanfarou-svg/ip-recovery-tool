import { useEffect, useState } from "react";
import { useClock } from "./hooks";
import {
  asnLabel,
  buildMap,
  countryName,
  distanceKm,
  parseLoc,
} from "./lib";

export function Skeleton() {
  return <span className="skeleton" />;
}

export function Stat({
  label,
  value,
  sub,
  action,
  mono = false,
  loading = false,
}) {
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

export function Panel({ title, children }) {
  return (
    <section className="panel">
      <h2 className="panel-title">{title}</h2>
      {children}
    </section>
  );
}

export function Row({ label, value, loading = false }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{loading ? <Skeleton /> : (value ?? "Inconnu")}</dd>
    </div>
  );
}

// Affiche tout ce qu'on sait d'une IP : chiffres clés, carte, réseau, heure locale.
// `side` permet d'ajouter un panneau en haut de la colonne de droite.
export function GeoView({
  ip,
  geo,
  loading,
  isOwn,
  devicePos = null,
  side = null,
}) {
  const [mapView, setMapView] = useState("ip"); // ip | device
  const [copied, setCopied] = useState(false);
  const clock = useClock(geo?.timezone);

  // Dès qu'une position précise arrive, on l'affiche sur la carte
  useEffect(() => {
    if (devicePos) setMapView("device");
  }, [devicePos]);

  async function copyIp() {
    if (!ip) return;
    try {
      await navigator.clipboard.writeText(ip);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  const waitingIp = loading && !ip;
  const ipVersion = ip ? (ip.includes(":") ? "IPv6" : "IPv4") : null;
  const place = geo
    ? [geo.region, geo.postal].filter(Boolean).join(" · ")
    : null;
  const asn = asnLabel(geo);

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

  const ipPoint = parseLoc(geo);
  // La comparaison n'a de sens que pour l'IP du visiteur lui-même
  const showDevice = isOwn && devicePos !== null;
  const activeView = showDevice ? mapView : "ip";
  let map = null;
  if (activeView === "device") {
    map = buildMap(devicePos.lat, devicePos.lon, 0.02, 15);
  } else if (ipPoint) {
    map = buildMap(ipPoint.lat, ipPoint.lon, 0.15, 10);
  }

  return (
    <>
      <div className="stats">
        <Stat
          label={isOwn ? "Votre adresse IP" : "Adresse IP recherchée"}
          value={ip}
          sub={ipVersion}
          action={
            ip && (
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
          loading={loading}
        />
        <Stat
          label="Ville (selon l'IP)"
          value={geo?.city}
          sub={place}
          loading={loading}
        />
        <Stat
          label="Fournisseur d'accès"
          value={geo?.org}
          sub={asn}
          loading={loading}
        />
      </div>

      <div className="main-grid">
        <Panel title="Localisation">
          {loading ? (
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
          {side}

          <Panel title="Réseau">
            <dl className="details">
              <Row label="Organisation" value={geo?.org} loading={loading} />
              <Row label="Numéro ASN" value={asn} loading={loading} />
              <Row label="Version" value={ipVersion} loading={waitingIp} />
              <Row
                label="Continent"
                value={geo?.continent}
                loading={loading}
              />
            </dl>
          </Panel>

          <Panel title="Heure locale">
            {loading ? (
              <Skeleton />
            ) : (
              <div className="clock">{clock ?? "--:--:--"}</div>
            )}
            <dl className="details">
              <Row
                label="Fuseau horaire"
                value={geo?.timezone}
                loading={loading}
              />
              <Row
                label="Décalage UTC"
                value={geo?.utc_offset}
                loading={loading}
              />
            </dl>
          </Panel>
        </div>
      </div>
    </>
  );
}

// Utilisé par la page Accueil pour calculer l'écart IP / position réelle
export function gapBetween(devicePos, geo) {
  const ipPoint = parseLoc(geo);
  if (!devicePos || !ipPoint) return null;
  return distanceKm(devicePos.lat, devicePos.lon, ipPoint.lat, ipPoint.lon);
}