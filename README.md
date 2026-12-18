# IP Recovery Tool

Outil pour récupérer et comprendre une adresse IP, en trois parties :

![CI](https://github.com/bilalidjanfarou-svg/ip-recovery-tool/actions/workflows/ci.yml/badge.svg)

## Architecture

```mermaid
flowchart LR
    B["Navigateur<br/>React · Vercel"] -->|"/my-ip · /geo · /resolve"| A["API FastAPI<br/>Render"]
    A -->|"géolocalisation"| G["ipwho.is"]
    A -->|"IP publique du serveur"| P["ipify"]
    A -->|"noms de domaine"| D["DNS"]
```

- **Script CLI** (`script.py`) : affiche l'IP publique de la machine et sa géolocalisation approximative.
- **API FastAPI** (`api.py`) : IP du visiteur, IP publique du serveur, géolocalisation d'une IP.
- **Tableau de bord React** (`frontend/`) : affiche l'IP du visiteur, permet de rechercher n'importe quelle adresse et de comparer la localisation par IP avec la position réelle de l'appareil.

## Démo en ligne

- Tableau de bord : https://frontend1-ashen-one.vercel.app
- API (documentation Swagger) : https://ip-recovery-tool.onrender.com/docs

> L'API est hébergée sur une offre gratuite : après une période d'inactivité, la première requête peut prendre environ 30 secondes (démarrage à froid).

## Fonctionnalités du tableau de bord

- **Accueil** : IP du visiteur, pays (avec drapeau), ville, fournisseur d'accès, ASN, carte intégrée (OpenStreetMap), heure locale en direct, et comparaison avec la position réelle de l'appareil (API Geolocation du navigateur)
- **Recherche** : n'importe quelle adresse IP ou nom de domaine, avec un lien partageable (#/search?q=google.com)
- **Historique** : les 8 dernières recherches, un clic relance la recherche
- Menu latéral, indicateur d'état de l'API, chargements animés, gestion des erreurs
- Bouton pour copier l'IP, mode clair et sombre (automatique, avec interrupteur manuel)

## Technologies

- **Backend** : Python 3, FastAPI, Uvicorn, Requests
- **Frontend** : React, Vite
- **Services externes** : [ipify](https://www.ipify.org) (IP publique), [ipwho.is](https://ipwho.is) (géolocalisation), OpenStreetMap (carte), flagcdn (drapeaux)
- **Hébergement** : Render (API), Vercel (frontend)

## Structure du projet

```
ip-recovery-tool/
├── api.py              # API FastAPI
├── script.py           # script en ligne de commande
├── test_api.py         # tests pytest
├── requirements.txt
└── frontend/           # tableau de bord React (Vite)
    ├── src/
    │   ├── App.jsx
    │   └── index.css
    └── .env            # URL de l'API
```

## Aperçu

| Mode clair | Mode sombre |
|------------|-------------|
| ![Recherche, mode clair](docs/screenshots/recherche-clair.png) | ![Recherche, mode sombre](docs/screenshots/recherche-sombre.png) |

![Page « Comment ça marche »](docs/screenshots/comment-ca-marche.png)

<p align="center">
  <img src="docs/screenshots/mobile.png" width="280" alt="Version mobile du tableau de bord">
</p>

## Installation

```bash
git clone https://github.com/bilalidjanfarou-svg/ip-recovery-tool.git
cd ip-recovery-tool
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # Linux / Mac
python -m pip install -r requirements.txt        # pour utiliser l'API
python -m pip install -r requirements-dev.txt    # pour lancer aussi les tests
```

## Utilisation

### Script CLI

```bash
python script.py
```

### API

```bash
python -m uvicorn api:app --reload
```

Documentation interactive (Swagger) : http://127.0.0.1:8000/docs

| Endpoint         | Description                                    |
|------------------|------------------------------------------------|
| `GET /my-ip`     | IP du visiteur qui appelle l'API               |
| `GET /server-ip` | IP publique du serveur qui héberge l'API       |
| `GET /geo/{ip}`  | Géolocalisation approximative d'une adresse IP |
| `GET /resolve/{domain}` | Adresses IP publiques d'un nom de domaine (résolution DNS) |

`/geo/{ip}` renvoie : `ip`, `city`, `region`, `postal`, `country` (code), `country_name`, `continent`, `loc` (latitude,longitude), `org`, `asn`, `timezone`, `utc_offset`.

Codes d'erreur : `422` (adresse invalide), `404` (localisation introuvable, par exemple une IP privée), `502` (service externe injoignable), `429` (trop de requêtes, voir l'en-tête Retry-After).

### Tableau de bord

```bash
cd frontend
npm install
npm run dev
```

L'URL de l'API se règle dans `frontend/.env` :

```
VITE_API_URL=https://ip-recovery-tool.onrender.com
```

Pour utiliser l'API en local, remplace-la par `http://127.0.0.1:8000`.

## Tests

```bash
python -m pytest -v
```

Les appels aux services externes sont simulés avec `unittest.mock` : les tests fonctionnent sans connexion internet.

## Détails techniques

- `/my-ip` lit l'en-tête `X-Forwarded-For` pour fonctionner derrière un reverse proxy. Cet en-tête peut être falsifié par un client : ne pas s'en servir pour une décision de sécurité.
- `/geo/{ip}` valide l'adresse avec le module `ipaddress` avant d'appeler le service externe, puis traduit la réponse vers un format stable (`normalize_geo`) : changer de fournisseur ne demande de modifier qu'une seule fonction.
- Les réponses des services externes sont mises en cache en mémoire pendant 5 minutes. Le cache est vidé à chaque redémarrage du serveur.
- Le CORS est ouvert à tous les sites (`*`) : l'API est publique, en lecture seule, sans cookies ni authentification.
- Les erreurs des services externes sont écrites dans les logs du serveur et renvoyées au client sous forme de messages clairs.
-Les endpoints qui appellent un service externe sont limités à 30 requêtes par minute et par visiteur (fenêtre glissante, en mémoire). Le compteur est remis à zéro au redémarrage du serveur.

## Déploiement

- **API (Render)** : commande de build `pip install -r requirements.txt`, commande de démarrage `uvicorn api:app --host 0.0.0.0 --port $PORT`.
- **Frontend (Vercel)** : dossier racine `frontend`, preset Vite, variable d'environnement `VITE_API_URL`.

Chaque `git push` sur `main` redéploie automatiquement les deux.

## Docker

```bash
docker build -t ip-recovery-api .
docker run --rm -p 8000:8000 ip-recovery-api
```

L'API est alors disponible sur http://localhost:8000/docs. L'image utilise Python 3.12 (variante `slim`) et exécute l'application avec un utilisateur non administrateur. Le port se règle avec la variable d'environnement `PORT`.

## Confidentialité

- L'historique des recherches est stocké uniquement dans le navigateur (`localStorage`), jamais envoyé à l'API.
- La position précise de l'appareil n'est demandée qu'après un clic, avec l'autorisation du navigateur, et n'est envoyée à aucun serveur.
- Chaque IP recherchée est transmise au service de géolocalisation (ipwho.is) pour obtenir sa localisation.
- Un nom de domaine recherché est envoyé à l'API, qui interroge le DNS depuis le serveur : l'adresse affichée peut différer de celle que votre propre connexion obtiendrait (les grands sites répondent selon la région).

## Pourquoi la localisation par IP est approximative

Une adresse IP n'indique pas où se trouve un appareil : les bases de données savent seulement où l'adresse est enregistrée ou routée. Un abonné d'un opérateur peut donc apparaître dans la ville où se trouve l'infrastructure de l'opérateur, parfois à plusieurs centaines de kilomètres de sa position réelle. Le tableau de bord permet de mesurer cet écart grâce à la position de l'appareil.

## Limites

- Le service de géolocalisation gratuit est limité à 1 000 requêtes par jour et par adresse (celle du serveur), d'où le cache.
- L'hébergement gratuit de l'API se met en veille après une période d'inactivité.

## Idées d'amélioration

- Bouton « Copier l'IP » et interrupteur manuel clair/sombre
- Plusieurs pages avec un menu latéral (Accueil, Recherche, Historique)

- Tests automatiques à chaque push (GitHub Actions)
- Conteneurisation avec Docker