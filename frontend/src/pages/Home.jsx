import { useState } from "react";
import { GeoView, Panel, Row, gapBetween } from "../components";

export default function Home({ me }) {
  const { ip, geo, loading, error, geoError } = me;

  // Position réelle de l'appareil (demandée au navigateur, jamais envoyée à l'API)
  const [devicePos, setDevicePos] = useState(null);
  const [deviceStatus, setDeviceStatus] = useState("idle"); // idle | asking | denied | unavailable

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
      },
      (err) => {
        // code 1 : refus de l'utilisateur ; autres : position indisponible ou délai dépassé
        setDeviceStatus(err.code === 1 ? "denied" : "unavailable");
      },
      { timeout: 10000, maximumAge: 60000 }
    );
  }

  const gapKm = gapBetween(devicePos, geo);

  const deviceMessage = {
    asking: "En attente de l'autorisation de votre navigateur...",
    denied:
      "Autorisation refusée. Vous pouvez la réactiver dans les réglages du site (icône à gauche de l'adresse).",
    unavailable:
      "Position indisponible (pas de signal, ou fonction non supportée).",
  }[deviceStatus];

  const devicePanel = (
    <Panel title="Position de l'appareil">
      {!devicePos && (
        <p className="device-text">
          La position par IP est celle de votre fournisseur d'accès. Le
          navigateur peut donner la position réelle de votre appareil, si vous
          l'autorisez. Elle reste dans votre navigateur et n'est envoyée à
          aucun serveur.
        </p>
      )}
      {deviceMessage && (
        <p
          className={
            deviceStatus === "asking" ? "device-text" : "device-text error"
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
        {devicePos ? "Actualiser ma position" : "Utiliser ma position précise"}
      </button>
    </Panel>
  );

  return (
    <>
      {loading && !ip && (
        <p className="banner">
          {me.retrying
            ? "L'API se réveille (hébergement gratuit en veille)... nouvelle tentative en cours, cela peut prendre une minute."
            : "Connexion à l'API... (la première requête peut prendre 30 secondes)"}
        </p>
      )}
      {error && <p className="banner error">{error}</p>}
      {geoError && <p className="banner error">{geoError}</p>}

      <GeoView
        ip={ip}
        geo={geo}
        loading={loading}
        isOwn
        devicePos={devicePos}
        side={devicePanel}
      />
    </>
  );
}