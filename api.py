import ipaddress
import logging
import time

import requests
from fastapi import FastAPI, HTTPException, Request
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
        "endpoints": ["/my-ip", "/server-ip", "/geo/{ip}"],
    }


@app.get("/my-ip")
def my_ip(request: Request):
    """Retourne l'adresse IP du visiteur qui appelle l'API."""
    return {"your_ip": extract_client_ip(request)}


@app.get("/server-ip")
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


@app.get("/geo/{ip}")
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