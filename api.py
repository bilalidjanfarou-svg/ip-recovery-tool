from fastapi import FastAPI, Request

app = FastAPI(title="IP Recovery API", version="1.0.0")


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
        "endpoints": ["/my-ip"],
    }


@app.get("/my-ip")
def my_ip(request: Request):
    """Retourne l'adresse IP du visiteur qui appelle l'API."""
    return {"your_ip": extract_client_ip(request)}
