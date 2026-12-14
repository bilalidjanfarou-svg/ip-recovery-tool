import requests

IPIFY_URL = "https://api.ipify.org?format=json"


def get_public_ip() -> str:
    """Récupère l'adresse IP publique de la machine via ipify."""
    response = requests.get(IPIFY_URL, timeout=5)
    response.raise_for_status()
    return response.json()["ip"]


if __name__ == "__main__":
    print(get_public_ip())