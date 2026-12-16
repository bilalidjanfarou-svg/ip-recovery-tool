import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL;

function App() {
  const [ip, setIp] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchIp() {
      try {
        const response = await fetch(`${API_URL}/my-ip`);
        if (!response.ok) {
          throw new Error(`Erreur ${response.status}`);
        }
        const data = await response.json();
        setIp(data.your_ip);
      } catch (err) {
        setError("Impossible de contacter l'API. Réessaie dans un instant.");
      } finally {
        setLoading(false);
      }
    }

    fetchIp();
  }, []);

  return (
    <main>
      <h1>Quelle est mon adresse IP ?</h1>

      {loading && (
        <p>Chargement... (la première requête peut prendre 30 secondes)</p>
      )}
      {error && <p>{error}</p>}
      {ip && (
        <p>
          Votre adresse IP : <strong>{ip}</strong>
        </p>
      )}
    </main>
  );
}

export default App;