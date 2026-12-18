import { useEffect, useState } from "react";
import {
  API_URL,
  fetchGeo,
  geoErrorMessage,
  getJsonWithRetry,
} from "./api";

// Horloge qui se met à jour chaque seconde, dans le fuseau horaire donné
export function useClock(timeZone) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!timeZone) return null;
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(now);
  } catch {
    return null;
  }
}

// Charge l'IP du visiteur puis sa localisation (une seule fois, au démarrage)
export function useMyIp() {
  const [state, setState] = useState({
    ip: null,
    geo: null,
    loading: true,
    retrying: false,
    error: null,
    geoError: null,
  });

  useEffect(() => {
    let cancelled = false;
    const update = (changes) => {
      if (!cancelled) setState((prev) => ({ ...prev, ...changes }));
    };

    async function load() {
      try {
        const data = await getJsonWithRetry("/my-ip", {
          onRetry: () => update({ retrying: true }),
        });
        update({ ip: data.your_ip, retrying: false });

        try {
          update({ geo: await fetchGeo(data.your_ip) });
        } catch (err) {
          console.error("Erreur géolocalisation :", err);
          update({ geoError: geoErrorMessage(err) });
        }
      } catch (err) {
        console.error("Erreur API :", err, "URL utilisée :", API_URL);
        update({
          retrying: false,
          error: "Impossible de contacter l'API. Réessaie dans un instant.",
        });
      } finally {
        update({ loading: false });
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}