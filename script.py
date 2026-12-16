import sys

import requests

IPIFY_URL = "https://api.ipify.org?format=json"
GEO_URL = "https://ipwho.is/{ip}"


def get_public_ip() -> str:
    """Récupère l'adresse IP publique de la machine via ipify."""
    response = requests.get(IPIFY_URL, timeout=5)
    response.raise_for_status()
    return response.json()["ip"]


def get_ip_info(ip: str) -> dict:
    """Récupère la géolocalisation approximative d'une IP via ipwho.is."""
    response = requests.get(GEO_URL.format(ip=ip), timeout=5)
    response.raise_for_status()
    data = response.json()
    if data.get("success") is False:
        raise ValueError(data.get("message", "localisation introuvable"))
    return data


def main():
    try:
        ip = get_public_ip()
        print(f"Adresse IP publique : {ip}")

        info = get_ip_info(ip)
        connection = info.get("connection") or {}
        lat, lon = info.get("latitude"), info.get("longitude")
        coordonnees = f"{lat},{lon}" if lat is not None and lon is not None else "N/A"

        print("\nInformations de localisation :")
        print(f"  Ville       : {info.get('city', 'N/A')}")
        print(f"  Région      : {info.get('region', 'N/A')}")
        print(f"  Pays        : {info.get('country', 'N/A')}")
        print(f"  Coordonnées : {coordonnees}")
        print(f"  FAI / Org   : {connection.get('org') or connection.get('isp') or 'N/A'}")

    except requests.exceptions.RequestException as e:
        print(f"Erreur réseau : {e}", file=sys.stderr)
        sys.exit(1)
    except ValueError as e:
        print(f"Erreur : {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()