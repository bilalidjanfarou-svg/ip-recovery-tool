import ipaddress
import logging
import math
import re
import socket
import time
from collections import defaultdict, deque

import requests
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

logger = logging.getLogger("uvicorn.error")

app = FastAPI(title="IP Recovery API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET"],
    allow_headers=["*"],
)

IPIFY_URL = "https://api.ipify.org?format=json"
GEO_URL = "https://ipwho.is/{ip}"

CACHE_TTL = 300  # durée de vie du cache en secondes (5 minutes)
_cache: dict = {}

RATE_LIMIT = 30  # requêtes autorisées...
RATE_WINDOW = 60  # ...par fenêtre de 60 secondes et par visiteur
_hits: dict = defaultdict(deque)
_last_cleanup = 0.0

# Un nom de domaine : des étiquettes séparées par des points, TLD commençant par une lettre
DOMAIN_RE = re.compile(
    r"^(?=.{1,253}$)"
    r"([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+"
    r"[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$"
)
MAX_RESOLVED_IPS = 10


def rate_limit(request: Request) -> None:
    """
    Refuse la requête (429) si ce visiteur a déjà fait RATE_LIMIT requêtes
    pendant les RATE_WINDOW dernières secondes (fenêtre glissante).
    """
    global _last_cleanup
    now = time.time()
    client = request.client.host if request.client else "inconnu"

    # Nettoyage périodique des visiteurs inactifs, pour que la mémoire ne grossisse pas
    if now - _last_cleanup > RATE_WINDOW:
        _last_cleanup = now
        inactifs = [k for k, v in _hits.items() if not v or now - v[-1] > RATE_WINDOW]
        for key in inactifs:
            del _hits[key]

    hits = _hits[client]
    while hits and now - hits[0] > RATE_WINDOW:
        hits.popleft()

    if len(hits) >= RATE_LIMIT:
        retry_after = max(1, math.ceil(RATE_WINDOW - (now - hits[0])))
        raise HTTPException(
            status_code=429,
            detail=f"Trop de requêtes : réessayez dans {retry_after} secondes",
            headers={"Retry-After": str(retry_after)},
        )

    hits.append(now)


def cached_get_json(url: str, ttl: int = CACHE_TTL) -> dict:
    """
    Appelle une URL et retourne sa réponse JSON.
    Si la même URL a déjà été appelée il y a moins de `ttl` secondes,
    retourne la réponse mémorisée sans refaire d'appel réseau.
    """
    now = time.time()
    entry = _cache.get(url)
    if entry and now - entry[0] < ttl:
        return entry[1]

    response = requests.get(url, timeout=5)
    response.raise_for_status()
    data = response.json()
    _cache[url] = (now, data)
    return data


def normalize_geo(data: dict) -> dict:
    """Traduit la réponse du service de géolocalisation vers le format de notre API."""
    connection = data.get("connection") or {}
    timezone = data.get("timezone") or {}
    lat = data.get("latitude")
    lon = data.get("longitude")
    return {
        "ip": data.get("ip"),
        "city": data.get("city"),
        "region": data.get("region"),
        "postal": data.get("postal"),
        "country": data.get("country_code"),
        "country_name": data.get("country"),
        "continent": data.get("continent"),
        "loc": f"{lat},{lon}" if lat is not None and lon is not None else None,
        "org": connection.get("org") or connection.get("isp"),
        "asn": connection.get("asn"),
        "timezone": timezone.get("id"),
        "utc_offset": timezone.get("utc"),
    }


def normalize_domain(raw: str) -> str:
    """Nettoie et valide un nom de domaine (accents gérés via la forme IDNA)."""
    domain = raw.strip().lower().rstrip(".")

    try:
        ipaddress.ip_address(domain)
    except ValueError:
        pass
    else:
        raise HTTPException(
            status_code=422,
            detail="C'est une adresse IP : utilisez la recherche par adresse",
        )

    try:
        domain = domain.encode("idna").decode("ascii")
    except UnicodeError:
        raise HTTPException(
            status_code=422,
            detail=f"'{raw}' n'est pas un nom de domaine valide",
        )

    if not DOMAIN_RE.match(domain):
        raise HTTPException(
            status_code=422,
            detail=f"'{raw}' n'est pas un nom de domaine valide",
        )
    return domain


def extract_client_ip(request: Request) -> str:
    """
    Extrait l'IP du client, en tenant compte d'un éventuel reverse proxy
    (nginx, load balancer...) via le header X-Forwarded-For.
    """
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host


@app.get("/")
def root():
    return {
        "message": "Bienvenue sur l'API IP Recovery",
        "endpoints": ["/my-ip", "/server-ip", "/geo/{ip}", "/resolve/{domain}"],
    }


@app.get("/my-ip")
def my_ip(request: Request):
    """Retourne l'adresse IP du visiteur qui appelle l'API."""
    return {"your_ip": extract_client_ip(request)}


@app.get("/server-ip", dependencies=[Depends(rate_limit)])
def server_ip():
    """Retourne l'adresse IP publique du serveur qui héberge l'API."""
    try:
        data = cached_get_json(IPIFY_URL)
    except requests.exceptions.RequestException as exc:
        logger.error("Échec de l'appel à ipify : %s", exc)
        raise HTTPException(
            status_code=502,
            detail="Impossible de joindre le service ipify",
        )
    return {"server_public_ip": data["ip"]}


@app.get("/geo/{ip}", dependencies=[Depends(rate_limit)])
def geo(ip: str):
    """Retourne la géolocalisation approximative d'une adresse IP."""
    try:
        ipaddress.ip_address(ip)
    except ValueError:
        raise HTTPException(
            status_code=422,
            detail=f"'{ip}' n'est pas une adresse IP valide",
        )

    try:
        data = cached_get_json(GEO_URL.format(ip=ip))
    except requests.exceptions.RequestException as exc:
        logger.error("Échec de l'appel au service de géolocalisation : %s", exc)
        raise HTTPException(
            status_code=502,
            detail="Impossible de joindre le service de géolocalisation",
        )

    if data.get("success") is False:
        raise HTTPException(
            status_code=404,
            detail=f"Localisation introuvable : {data.get('message', 'raison inconnue')}",
        )

    return normalize_geo(data)


@app.get("/resolve/{domain}", dependencies=[Depends(rate_limit)])
def resolve(domain: str):
    """Retourne les adresses IP publiques associées à un nom de domaine."""
    name = normalize_domain(domain)

    try:
        infos = socket.getaddrinfo(name, None, proto=socket.IPPROTO_TCP)
    except socket.gaierror:
        raise HTTPException(
            status_code=404,
            detail=f"Le domaine '{name}' est introuvable",
        )

    found: dict = {}
    for info in infos:
        address = info[4][0]
        try:
            parsed = ipaddress.ip_address(address)
        except ValueError:
            continue
        # On ne garde que les adresses publiques : une adresse privée n'a pas
        # de localisation, et ne doit pas révéler le réseau interne de l'hébergeur
        if parsed.is_global:
            found.setdefault(str(parsed), parsed.version)

    if not found:
        raise HTTPException(
            status_code=404,
            detail=f"Aucune adresse publique trouvée pour '{name}'",
        )

    ips = [{"ip": ip, "version": version} for ip, version in found.items()]
    ips.sort(key=lambda item: item["version"])  # IPv4 d'abord, l'ordre est conservé sinon
    return {"domain": name, "ips": ips[:MAX_RESOLVED_IPS]}