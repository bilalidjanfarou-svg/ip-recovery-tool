import { Link } from "react-router-dom";
import { Panel } from "../components";

export default function History({ history, onClear }) {
  return (
    <Panel title="Historique des recherches">
      {history.length === 0 ? (
        <p className="empty">
          Aucune recherche pour le moment. Rendez-vous dans la page{" "}
          <Link className="inline-link" to="/search">
            Recherche
          </Link>
          .
        </p>
      ) : (
        <>
          <ul className="history">
            {history.map((item) => {
              // Les anciennes entrées n'ont pas de "query" : on retombe sur l'IP
              const key = item.query ?? item.ip;
              return (
                <li key={key}>
                  <Link
                    className="history-item"
                    to={`/search?q=${encodeURIComponent(key)}`}
                  >
                    <span className="mono">{key}</span>
                    <span className="history-label">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <button className="link-button" type="button" onClick={onClear}>
            Effacer l'historique
          </button>
        </>
      )}
    </Panel>
  );
}