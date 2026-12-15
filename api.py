import requests
from fastapi import FastAPI, HTTPException, Request

app = FastAPI(title="IP Recovery API", version="1.0.0")

IPIFY_URL = "https://api.ipify.org?format=json"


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
        "endpoints": ["/my-ip", "/server-ip"],
    }


@app.get("/my-ip")
def my_ip(request: Request):
    """Retourne l'adresse IP du visiteur qui appelle l'API."""
    return {"your_ip": extract_client_ip(request)}


@app.get("/server-ip")
def server_ip():
    """Retourne l'adresse IP publique du serveur qui héberge l'API."""
    try:
        response = requests.get(IPIFY_URL, timeout=5)
        response.raise_for_status()
    except requests.exceptions.RequestException:
        raise HTTPException(
            status_code=502,
            detail="Impossible de joindre le service ipify",
        )
    return {"server_public_ip": response.json()["ip"]}