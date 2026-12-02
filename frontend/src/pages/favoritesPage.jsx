import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PawIcon } from "../components/iconsComponent";
import FavoriteButton from "../components/favoriteButtonComponent";
import { fetchFavorites, removeFavorite } from "../services/favoriteService";
import { photoUrl } from "../services/apiService";

const PUBLIC_STATUSES = ["Available", "Pending"];

const UNAVAILABLE_MESSAGES = {
  Adopted: "This animal has been adopted and is no longer available for adoption.",
  Unavailable: "This animal is no longer available for adoption.",
};

export default function Favorites() {
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [removingIds, setRemovingIds] = useState([]);

  const loadFavorites = useCallback(async () => {
    setLoading(true);

    try {
      const data = await fetchFavorites();
      setFavorites(data.favorites);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  const handleRemove = async (animalId) => {
    if (removingIds.includes(animalId)) return;

    setActionError("");
    setRemovingIds((prev) => [...prev, animalId]);

    try {
      await removeFavorite(animalId);
      setFavorites((prev) => prev.filter((favorite) => favorite.id !== animalId));
    } catch (err) {
      if (/not in your favorites/i.test(err.message)) {
        setFavorites((prev) => prev.filter((favorite) => favorite.id !== animalId));
      } else {
        setActionError(err.message);
      }
    } finally {
      setRemovingIds((prev) => prev.filter((id) => id !== animalId));
    }
  };

  return (
    <section className="page-section">
      <h1 className="page-title">My Favorites</h1>
      <p className="page-subtitle">
        Animals you've saved so you can come back to them later.
      </p>

      {loading && <p className="status-text">Loading your favorites...</p>}

      {!loading && error && (
        <div className="notice notice--error" role="alert">
          {error}{" "}
          <button type="button" className="link-button" onClick={loadFavorites}>
            Try again
          </button>
        </div>
      )}

      {!loading && !error && actionError && (
        <div className="notice notice--error flash" role="alert">
          {actionError}
        </div>
      )}

      {!loading && !error && favorites.length === 0 && (
        <div className="empty-state">
          <PawIcon className="empty-state__icon" />
          <h2 className="empty-state__title">No favorites yet</h2>
          <p className="empty-state__text">
            Tap the heart on any animal to save it here.
          </p>
          <Link to="/animals" className="btn btn--primary">
            Meet our animals
          </Link>
        </div>
      )}

      {!loading && !error && favorites.length > 0 && (
        <ul className="animal-grid">
          {favorites.map((animal) => {
            const viewable = PUBLIC_STATUSES.includes(animal.adoptionStatus);

            return (
              <li
                key={animal.id}
                className={`animal-card favorite-card ${viewable ? "" : "is-unavailable"}`}
              >
                <div className="animal-card__media">
                  {animal.primaryPhoto ? (
                    <img src={photoUrl(animal.primaryPhoto)} alt={`Photo of ${animal.name}`} />
                  ) : (
                    <PawIcon className="animal-card__placeholder" />
                  )}
                  <span className={`badge badge--${animal.adoptionStatus.toLowerCase()}`}>
                    {animal.adoptionStatus}
                  </span>
                </div>

                <div className="animal-card__body">
                  <h2 className="animal-card__name">{animal.name}</h2>
                  <p className="animal-card__meta">
                    {[animal.species, animal.breed].filter(Boolean).join(" · ")}
                  </p>
                  <p className="animal-card__meta">
                    {[animal.gender, animal.age].filter(Boolean).join(" · ")}
                  </p>

                  {!viewable && (
                    <p className="favorite-card__notice">
                      {UNAVAILABLE_MESSAGES[animal.adoptionStatus] ||
                        "This animal is no longer available for adoption."}
                    </p>
                  )}

                  {viewable && (
                    <div className="animal-card__actions">
                      <Link to={`/animals/${animal.id}`} className="btn btn--dark btn--small">
                        View details
                      </Link>
                    </div>
                  )}
                </div>

                <FavoriteButton
                  className="animal-card__favorite"
                  name={animal.name}
                  active
                  busy={removingIds.includes(animal.id)}
                  onClick={() => handleRemove(animal.id)}
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}