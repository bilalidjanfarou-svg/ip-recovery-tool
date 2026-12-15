import sys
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


def main():
    try:
        ip = get_public_ip()
        print(f"Adresse IP publique : {ip}")

        info = get_ip_info(ip)
        print("\nInformations de localisation :")
        print(f"  Ville       : {info.get('city', 'N/A')}")
        print(f"  Région      : {info.get('region', 'N/A')}")
        print(f"  Pays        : {info.get('country', 'N/A')}")
        print(f"  Coordonnées : {info.get('loc', 'N/A')}")
        print(f"  FAI / Org   : {info.get('org', 'N/A')}")

    except requests.exceptions.RequestException as e:
        print(f"Erreur réseau : {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()