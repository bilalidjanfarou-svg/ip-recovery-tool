import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { fetchGeo, geoErrorMessage, resolveDomain } from "../api";
import { GeoView, Panel } from "../components";
import { cleanQuery, isIpAddress, placeLabel } from "../lib";

// Cherche une adresse IP ou un nom de domaine, et renvoie tout ce qu'il faut afficher
async function lookup(raw) {
  const target = cleanQuery(raw);

  if (isIpAddress(target)) {
    const geo = await fetchGeo(target);
    return {
      query: target,
      domain: null,
      ips: null,
      ip: geo.ip ?? target,
      geo,
    };
  }

  const dns = await resolveDomain(target.toLowerCase());
  const first = dns.ips[0].ip;
  const geo = await fetchGeo(first);
  return {
    query: dns.domain,
    domain: dns.domain,
    ips: dns.ips,
    ip: geo.ip ?? first,
    geo,
  };
}

export default function Search({ myIp, onResult }) {
  // La saisie vit dans l'URL (?q=...) : on peut partager le lien.
  // "ip" est conservé pour que les anciens liens continuent de fonctionner.
  const [params, setParams] = useSearchParams();
  const qParam = params.get("q") ?? params.get("ip") ?? "";

  const [query, setQuery] = useState(qParam);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [refresh, setRefresh] = useState(0);

  // Remplit le champ quand on arrive depuis l'historique ou un lien
  useEffect(() => {
    setQuery(qParam);
  }, [qParam]);

  // Lance la recherche à chaque changement de la saisie dans l'URL
  useEffect(() => {
    if (!qParam) {
      setResult(null);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    lookup(qParam)
      .then((found) => {
        if (cancelled) return;
        setResult(found);
        const place = placeLabel(found.geo);
        onResult({
          ip: found.ip,
          query: found.query,
          label: found.domain ? `${found.ip} · ${place}` : place,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Erreur recherche :", err);
        setError(geoErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [qParam, refresh, onResult]);

  function handleSubmit(event) {
    event.preventDefault();
    const value = query.trim();
    if (!value) return;
    if (value === qParam) {
      setRefresh((k) => k + 1); // même saisie : on relance la recherche
    } else {
      setParams({ q: value });
    }
  }

  // Un domaine peut avoir plusieurs adresses : on affiche celle qu'on choisit
  async function pickIp(ip) {
    if (!result || ip === result.ip) return;
    setLoading(true);
    setError(null);
    try {
      const geo = await fetchGeo(ip);
      setResult((prev) => ({ ...prev, ip: geo.ip ?? ip, geo }));
    } catch (err) {
      console.error("Erreur recherche :", err);
      setError(geoErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  const shownIp = result?.ip ?? null;

  return (
    <>
      <form className="search" onSubmit={handleSubmit}>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Adresse IP ou nom de domaine (ex. 8.8.8.8, google.com)"
          aria-label="Adresse IP ou nom de domaine à rechercher"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        <button className="btn" type="submit" disabled={loading || !query.trim()}>
          Rechercher
        </button>
      </form>

      {error && <p className="banner error">{error}</p>}

      {result?.ips && (
        <div className="domain-panel">
          <Panel title={`Adresses de ${result.domain}`}>
            <div className="chips">
              {result.ips.map((item) => (
                <button
                  key={item.ip}
                  type="button"
                  className={item.ip === result.ip ? "chip active" : "chip"}
                  onClick={() => pickIp(item.ip)}
                  disabled={loading}
                >
                  {item.ip}
                  <span className="chip-tag">IPv{item.version}</span>
                </button>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {result || loading ? (
        <GeoView
          ip={shownIp}
          geo={result?.geo ?? null}
          loading={loading}
          isOwn={shownIp !== null && shownIp === myIp}
        />
      ) : (
        !error && (
          <Panel title="Rechercher une adresse">
            <p className="empty">
              Saisissez une adresse IP (IPv4 ou IPv6) ou un nom de domaine pour
              voir sa localisation approximative, son fournisseur d'accès et son
              fuseau horaire.
            </p>
            <p className="device-text" style={{ marginTop: "1rem" }}>
              Essayez :{" "}
              <Link className="inline-link" to="/search?q=8.8.8.8">
                8.8.8.8
              </Link>{" "}
              ·{" "}
              <Link className="inline-link" to="/search?q=google.com">
                google.com
              </Link>{" "}
              ·{" "}
              <Link className="inline-link" to="/search?q=github.com">
                github.com
              </Link>
            </p>
          </Panel>
        )
      )}
    </>
  );
}