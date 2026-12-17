from unittest.mock import MagicMock, patch

import pytest
import requests
from fastapi.testclient import TestClient
import socket

import api
from api import app

client = TestClient(app)


@pytest.fixture(autouse=True)
def vider_le_cache():
    """Vide le cache et les compteurs avant chaque test pour qu'ils restent indépendants."""
    api._cache.clear()
    api._hits.clear()


def fake_response(json_data):
    """Fabrique une fausse réponse de requests, sans appel réseau."""
    mock = MagicMock()
    mock.json.return_value = json_data
    mock.raise_for_status.return_value = None
    return mock


def test_root_liste_les_endpoints():
    response = client.get("/")
    assert response.status_code == 200
    assert "/my-ip" in response.json()["endpoints"]


def test_my_ip_sans_proxy():
    response = client.get("/my-ip")
    assert response.status_code == 200
    assert "your_ip" in response.json()


def test_my_ip_avec_x_forwarded_for():
    response = client.get(
        "/my-ip", headers={"X-Forwarded-For": "196.170.84.16, 10.0.0.1"}
    )
    assert response.json() == {"your_ip": "196.170.84.16"}


@patch("api.requests.get")
def test_server_ip_succes(mock_get):
    mock_get.return_value = fake_response({"ip": "41.207.1.1"})
    response = client.get("/server-ip")
    assert response.status_code == 200
    assert response.json() == {"server_public_ip": "41.207.1.1"}


@patch("api.requests.get")
def test_server_ip_service_indisponible(mock_get):
    mock_get.side_effect = requests.exceptions.ConnectionError()
    response = client.get("/server-ip")
    assert response.status_code == 502


@patch("api.requests.get")
def test_geo_ip_valide(mock_get):
    mock_get.return_value = fake_response({"city": "Lomé", "country": "TG"})
    response = client.get("/geo/8.8.8.8")
    assert response.status_code == 200
    assert response.json()["country"] == "TG"


@patch("api.requests.get")
def test_geo_ip_valide(mock_get):
    mock_get.return_value = fake_response(
        {
            "ip": "196.170.84.16",
            "success": True,
            "country": "Togo",
            "country_code": "TG",
            "region": "Maritime",
            "city": "Lomé",
            "latitude": 6.13,
            "longitude": 1.22,
            "connection": {"org": "TogoTelecom"},
        }
    )
    response = client.get("/geo/196.170.84.16")
    assert response.status_code == 200
    body = response.json()
    assert body["country"] == "TG"
    assert body["city"] == "Lomé"
    assert body["loc"] == "6.13,1.22"
    assert body["org"] == "TogoTelecom"


@patch("api.requests.get")
def test_geo_localisation_introuvable(mock_get):
    mock_get.return_value = fake_response(
        {"success": False, "message": "Reserved range"}
    )
    response = client.get("/geo/192.168.1.1")
    assert response.status_code == 404


@patch("api.requests.get")
def test_geo_service_indisponible(mock_get):
    mock_get.side_effect = requests.exceptions.Timeout()
    response = client.get("/geo/8.8.8.8")
    assert response.status_code == 502


@patch("api.requests.get")
def test_cache_evite_le_deuxieme_appel(mock_get):
    mock_get.return_value = fake_response({"city": "Lomé", "country": "TG"})
    client.get("/geo/8.8.8.8")
    client.get("/geo/8.8.8.8")
    assert mock_get.call_count == 1


@patch("api.requests.get")
def test_cache_expire_apres_le_ttl(mock_get):
    mock_get.return_value = fake_response({"ip": "41.207.1.1"})
    client.get("/server-ip")
    # On vieillit artificiellement l'entrée pour simuler 10 minutes écoulées
    for url, (heure, data) in list(api._cache.items()):
        api._cache[url] = (heure - 600, data)
    client.get("/server-ip")
    assert mock_get.call_count == 2

def test_cors_autorise_les_autres_origines():
    response = client.get("/", headers={"Origin": "http://localhost:5173"})
    assert response.headers["access-control-allow-origin"] in ("*", "http://localhost:5173")



@patch("api.requests.get")
def test_geo_expose_reseau_et_fuseau(mock_get):
    mock_get.return_value = fake_response(
        {
            "ip": "196.170.84.16",
            "success": True,
            "country_code": "TG",
            "continent": "Africa",
            "connection": {"asn": 24691, "org": "TogoTelecom"},
            "timezone": {"id": "Africa/Lome", "utc": "+00:00"},
        }
    )
    body = client.get("/geo/196.170.84.16").json()
    assert body["asn"] == 24691
    assert body["timezone"] == "Africa/Lome"
    assert body["continent"] == "Africa"

@patch("api.socket.getaddrinfo")
def test_resolve_domaine(mock_dns):
    mock_dns.return_value = [
        (socket.AF_INET6, socket.SOCK_STREAM, 6, "", ("2a00:1450:4007:80d::200e", 0, 0, 0)),
        (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("142.250.74.14", 0)),
        (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("142.250.74.14", 0)),
    ]
    response = client.get("/resolve/Google.com")
    assert response.status_code == 200
    body = response.json()
    assert body["domain"] == "google.com"
    # doublon retiré, IPv4 placée avant IPv6
    assert body["ips"] == [
        {"ip": "142.250.74.14", "version": 4},
        {"ip": "2a00:1450:4007:80d::200e", "version": 6},
    ]


@patch("api.socket.getaddrinfo")
def test_resolve_ignore_les_adresses_privees(mock_dns):
    mock_dns.return_value = [
        (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("192.168.1.10", 0)),
    ]
    response = client.get("/resolve/interne.example.com")
    assert response.status_code == 404


@patch("api.socket.getaddrinfo")
def test_resolve_domaine_introuvable(mock_dns):
    mock_dns.side_effect = socket.gaierror()
    response = client.get("/resolve/ce-domaine-nexiste-pas.com")
    assert response.status_code == 404


def test_resolve_refuse_une_adresse_ip():
    response = client.get("/resolve/8.8.8.8")
    assert response.status_code == 422


def test_resolve_refuse_un_nom_invalide():
    response = client.get("/resolve/nom_invalide")
    assert response.status_code == 422

def test_limite_de_requetes(monkeypatch):
    monkeypatch.setattr(api, "RATE_LIMIT", 3)
    for _ in range(3):
        assert client.get("/geo/abc").status_code == 422
    response = client.get("/geo/abc")
    assert response.status_code == 429
    assert "retry-after" in response.headers


def test_my_ip_n_est_pas_limite(monkeypatch):
    monkeypatch.setattr(api, "RATE_LIMIT", 1)
    for _ in range(5):
        assert client.get("/my-ip").status_code == 200