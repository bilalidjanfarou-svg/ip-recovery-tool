# IP Recovery Tool

Petit projet Python pour récupérer une adresse IP, sous deux formes :

- **Script CLI** (`script.py`) : affiche l'IP publique de la machine locale et sa géolocalisation approximative.
- **API FastAPI** (`api.py`) : expose des endpoints pour récupérer l'IP d'un visiteur, l'IP publique du serveur, ou la géolocalisation d'une IP.

## Technologies

- Python 3
- FastAPI + Uvicorn
- Requests
- Services externes : ipify (IP publique), ipinfo.io (géolocalisation)

## Installation

```bash
git clone https://github.com/<bilalidjanfarou-svg>/ip-recovery-tool.git
cd ip-recovery-tool
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # Linux / Mac
pip install -r requirements.txt
```

## Utilisation

## Démo en ligne

- Page web : https://frontend1-ashen-one.vercel.app
- API (documentation Swagger) : https://ip-recovery-tool.onrender.com/docs

> L'API est hébergée sur une offre gratuite : après une période d'inactivité, la première requête peut prendre environ 30 secondes (démarrage à froid).

### Script CLI

```bash
python script.py
```

### API

```bash
uvicorn api:app --reload
```

Documentation interactive : http://127.0.0.1:8000/docs

| Endpoint         | Description                                   |
|------------------|-----------------------------------------------|
| `GET /my-ip`     | IP du visiteur qui appelle l'API              |
| `GET /server-ip` | IP publique du serveur                        |
| `GET /geo/{ip}`  | Géolocalisation approximative d'une IP        |

## Tests

```bash
python -m pytest -v
```

Les appels aux services externes sont simulés avec `unittest.mock`, les tests fonctionnent donc sans connexion internet.
## Limites

Les services gratuits (ipify, ipinfo.io) limitent le nombre de requêtes par jour sans clé API.

## Idées d'amélioration

- Ajouter un cache pour limiter les appels externes
- Gérer les erreurs réseau côté API (réponses 502/504 propres)
- Ajouter des tests avec pytest
- Dockeriser l'application

## Détails techniques

- Les réponses des services externes sont mises en cache en mémoire pendant 5 minutes pour limiter les appels.