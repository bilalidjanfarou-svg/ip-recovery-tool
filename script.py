import requests

IPIFY_URL = "https://api.ipify.org?format=json"
IPINFO_URL = "https://ipinfo.io/{ip}/json"


def get_public_ip() -> str:
    """Récupère l'adresse IP publique de la machine via ipify."""
    response = requests.get(IPIFY_URL, timeout=5)
    response.raise_for_status()
    return response.json()["ip"]


def get_ip_info(ip: str) -> dict:
    """Récupère la géolocalisation approximative d'une IP via ipinfo.io."""
    response = requests.get(IPINFO_URL.format(ip=ip), timeout=5)
    response.raise_for_status()
    return response.json()


if __name__ == "__main__":
    ip = get_public_ip()
    print(ip)
    print(get_ip_info(ip))