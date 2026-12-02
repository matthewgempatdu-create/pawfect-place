import { useCallback, useEffect, useState } from "react";
import { getSession } from "../services/sessionService";
import {
  fetchFavoriteIds,
  addFavorite,
  removeFavorite,
} from "../services/favoriteService";

export function useFavorites() {
  const [isAdopter] = useState(() => getSession()?.user.role === "adopter");
  const [ids, setIds] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [busyIds, setBusyIds] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAdopter) return undefined;

    let active = true;

    fetchFavoriteIds()
      .then((data) => {
        if (active) setIds(data.animalIds);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [isAdopter]);

  const isFavorite = useCallback((animalId) => ids.includes(animalId), [ids]);

  const isBusy = useCallback(
    (animalId) => !loaded || busyIds.includes(animalId),
    [loaded, busyIds]
  );

  const toggleFavorite = useCallback(
    async (animalId) => {
      if (!loaded || busyIds.includes(animalId)) return;

      const wasFavorite = ids.includes(animalId);

      setError("");
      setBusyIds((prev) => [...prev, animalId]);
      setIds((prev) =>
        wasFavorite ? prev.filter((id) => id !== animalId) : [...prev, animalId]
      );

      try {
        if (wasFavorite) {
          await removeFavorite(animalId);
        } else {
          await addFavorite(animalId);
        }
      } catch (err) {
        const alreadySaved = !wasFavorite && /already/i.test(err.message);
        const alreadyRemoved = wasFavorite && /not in your favorites/i.test(err.message);

        if (!alreadySaved && !alreadyRemoved) {
          setIds((prev) =>
            wasFavorite
              ? prev.includes(animalId)
                ? prev
                : [...prev, animalId]
              : prev.filter((id) => id !== animalId)
          );
          setError(err.message);
        }
      } finally {
        setBusyIds((prev) => prev.filter((id) => id !== animalId));
      }
    },
    [ids, loaded, busyIds]
  );

  return { isAdopter, isFavorite, isBusy, toggleFavorite, error };
}

export default function FavoriteButton({
  active,
  busy = false,
  onClick,
  name,
  className = "",
}) {
  const label = active
    ? `Remove ${name} from favorites`
    : `Add ${name} to favorites`;

  return (
    <button
      type="button"
      className={`favorite-btn ${active ? "is-active" : ""} ${className}`}
      onClick={onClick}
      disabled={busy}
      aria-pressed={active}
      aria-label={label}
      title={label}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
      </svg>
    </button>
  );
}