import { useCallback, useEffect, useState } from "react";
import {
  HashRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { useMyIp } from "./hooks";
import {
  HISTORY_MAX,
  THEME_KEY,
  loadHistory,
  loadTheme,
  saveHistory,
  systemTheme,
} from "./lib";
import Home from "./pages/Home";
import Search from "./pages/Search";
import History from "./pages/History";
import About from "./pages/About";

const TITLES = {
  "/": "Tableau de bord",
  "/search": "Recherche",
  "/history": "Historique",
  "/about": "Comment ça marche",
};

function navClass({ isActive }) {
  return isActive ? "nav-link active" : "nav-link";
}

function Layout() {
  const me = useMyIp();
  const location = useLocation();
  const [history, setHistory] = useState(loadHistory);
  const [theme, setTheme] = useState(loadTheme);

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

  // useCallback garde la même fonction entre deux affichages : la page
  // Recherche l'utilise dans un effet et ne doit pas se relancer pour rien
  const addToHistory = useCallback((entry) => {
    setHistory((prev) =>
      [
        entry,
        ...prev.filter(
          (item) => (item.query ?? item.ip) !== (entry.query ?? entry.ip)
        ),
      ].slice(0, HISTORY_MAX)
    );
  }, []);

  function toggleTheme() {
    setTheme((current) =>
      (current ?? systemTheme()) === "dark" ? "light" : "dark"
    );
  }

  const effectiveTheme = theme ?? systemTheme();
  const themeLabel =
    effectiveTheme === "dark" ? "Passer en mode clair" : "Passer en mode sombre";

  const status = me.error ? "error" : me.ip ? "ok" : "loading";
  const statusLabel = {
    ok: "API en ligne",
    error: "API injoignable",
    loading: "Connexion...",
  }[status];

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">🌐</div>
          <div>
            <h1>IP Recovery</h1>
            <p>Tableau de bord</p>
          </div>
        </div>

        <nav className="nav">
          <NavLink to="/" end className={navClass}>
            🏠 Accueil
          </NavLink>
          <NavLink to="/search" className={navClass}>
            🔍 Recherche
          </NavLink>
          <NavLink to="/history" className={navClass}>
            🕘 Historique
            {history.length > 0 && (
              <span className="badge">{history.length}</span>
            )}
          </NavLink>
          <NavLink to="/about" className={navClass}>
            💡 Comment ça marche
          </NavLink>
        </nav>

        <p className="sidebar-foot">
          Localisation approximative, d'après l'adresse IP.
        </p>
      </aside>

      <div className="content">
        <header className="topbar">
          <h2 className="page-title">
            {TITLES[location.pathname] ?? "Page introuvable"}
          </h2>
          <div className="topbar-actions">
            <span className={`pill ${status}`}>
              <span className="dot" />
              {statusLabel}
            </span>
            <button
              className="icon-btn"
              type="button"
              onClick={toggleTheme}
              aria-label={themeLabel}
              title={themeLabel}
            >
              {effectiveTheme === "dark" ? "☀️" : "🌙"}
            </button>
          </div>
        </header>

        <Routes>
          <Route path="/" element={<Home me={me} />} />
          <Route
            path="/search"
            element={<Search myIp={me.ip} onResult={addToHistory} />}
          />
          <Route
            path="/history"
            element={
              <History history={history} onClear={() => setHistory([])} />
            }
          />
          <Route path="/about" element={<About />} />
          <Route
            path="*"
            element={
              <p className="banner">
                Page introuvable.{" "}
                <Link className="inline-link" to="/">
                  Retour à l'accueil
                </Link>
              </p>
            }
          />
        </Routes>

        <p className="note">
          La localisation par IP est approximative : elle correspond souvent à
          la position de votre fournisseur d'accès, pas à votre adresse exacte.
        </p>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <Layout />
    </HashRouter>
  );
}