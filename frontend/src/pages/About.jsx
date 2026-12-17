import { API_URL } from "../api";
import { Panel, Row } from "../components";

const REPO_URL = "https://github.com/bilalidjanfarou-svg/ip-recovery-tool";

const STEPS = [
  {
    icon: "🖥️",
    title: "La page",
    text: "Votre navigateur charge le tableau de bord (React, hébergé sur Vercel).",
  },
  {
    icon: "⚙️",
    title: "L'API",
    text: "La page interroge l'API FastAPI (hébergée sur Render) : /my-ip, /geo/{ip} ou /resolve/{domaine}.",
  },
  {
    icon: "🌍",
    title: "Les services externes",
    text: "L'API demande la localisation à ipwho.is et interroge le DNS pour les noms de domaine. Les réponses sont gardées 5 minutes en cache.",
  },
  {
    icon: "📍",
    title: "L'affichage",
    text: "La page affiche le résultat : chiffres clés, carte OpenStreetMap, heure locale du fuseau horaire.",
  },
];

export default function About() {
  return (
    <div className="about">
      <Panel title="Le trajet d'une recherche">
        <p className="prose">
          Chaque recherche, que ce soit votre propre adresse, une IP ou un nom
          de domaine, suit le même chemin en quatre étapes :
        </p>
        <ol className="flow">
          {STEPS.map((step) => (
            <li key={step.title}>
              <span className="flow-icon">{step.icon}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </Panel>

      <Panel title="Comment l'API connaît votre adresse">
        <p className="prose">
          Quand votre navigateur contacte l'API, la connexion porte votre
          adresse IP publique. Comme l'API est derrière un serveur
          intermédiaire (un reverse proxy), elle la lit dans l'en-tête{" "}
          <code>X-Forwarded-For</code> plutôt que dans la connexion directe, qui
          appartiendrait au proxy.
        </p>
      </Panel>

      <Panel title="Pourquoi la localisation est approximative">
        <p className="prose">
          Une adresse IP identifie une connexion, pas un endroit. Les bases de
          données de géolocalisation estiment sa position à partir des
          registres d'attribution des adresses, de mesures réseau et de données
          d'opérateurs : le résultat est une estimation, jamais un GPS.
        </p>
        <p className="prose">
          Les opérateurs font souvent transiter le trafic de leurs abonnés par
          quelques points centraux. Un abonné situé à plusieurs centaines de
          kilomètres de la capitale peut donc apparaître dans la ville où se
          trouve l'infrastructure de son opérateur.
        </p>
        <ul className="bullets">
          <li>Un VPN ou un proxy affiche l'adresse du service, pas la vôtre.</li>
          <li>
            Plusieurs abonnés peuvent partager la même adresse publique (c'est
            fréquent sur les réseaux mobiles).
          </li>
          <li>
            Une adresse change de propriétaire avec le temps : les bases de
            données n'ont pas toujours été mises à jour.
          </li>
        </ul>
        <p className="prose">
          Pour mesurer cet écart, le bouton « Utiliser ma position précise » de
          la page Accueil compare la position donnée par l'IP avec celle que le
          navigateur obtient (GPS, Wi-Fi), avec votre autorisation.
        </p>
      </Panel>

      <Panel title="Technologies">
        <dl className="details">
          <Row label="Frontend" value="React, Vite, React Router" />
          <Row label="API" value="Python, FastAPI, Uvicorn" />
          <Row label="Services externes" value="ipify, ipwho.is, OpenStreetMap" />
          <Row label="Tests" value="pytest, GitHub Actions" />
          <Row label="Hébergement" value="Vercel (page), Render (API)" />
        </dl>
      </Panel>

      <Panel title="Code source et API">
        <p className="prose">
          <a
            className="inline-link"
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            Code source sur GitHub
          </a>
          {" · "}
          <a
            className="inline-link"
            href={`${API_URL}/docs`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Documentation de l'API (Swagger)
          </a>
        </p>
        <p className="device-text">
          L'historique de vos recherches reste dans votre navigateur. Votre
          position précise n'est jamais envoyée à un serveur.
        </p>
      </Panel>
    </div>
  );
}