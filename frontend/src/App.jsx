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