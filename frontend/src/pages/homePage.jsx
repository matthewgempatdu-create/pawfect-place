import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import HeroBanner from "../components/heroBannerComponent";
import { PawIcon } from "../components/iconsComponent";
import { AnimalCard } from "./adopterPage";
import { fetchPublicAnimals } from "../services/publicAnimalService";
import { getSession } from "../services/sessionService";

export default function Home() {
  const session = getSession();
  const [animals, setAnimals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;

    fetchPublicAnimals()
      .then((data) => {
        if (active) setAnimals(data.animals);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <div className="home-hero">
        <div className="home-hero__card">
          <HeroBanner />

          <section className="hero">
            <PawIcon className="hero__paw hero__paw--one" />
            <PawIcon className="hero__paw hero__paw--two" />

            <div className="hero__inner">
              <h1 className="hero__title">Every tail deserves a pawfect place.</h1>
              <p className="hero__text">
                Meet the rescued animals waiting for a loving home, and start your adoption
                journey with Pawfect Place.
              </p>
              <div className="hero__actions">
                <Link to="/animals" className="btn btn--dark">
                  Meet our animals
                </Link>
                {!session && (
                  <Link to="/login" className="btn btn--primary">
                    Log in or sign up
                  </Link>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>

      <section className="page-section">
        <div className="section-header">
          <h2 className="page-title">Looking for a home</h2>
          {animals.length > 0 && (
            <Link to="/animals" className="btn btn--ghost btn--small">
              See all animals
            </Link>
          )}
        </div>

        {loading && <p className="status-text">Loading animals...</p>}

        {!loading && failed && (
          <p className="status-text">We couldn't load our animals right now. Please try again later.</p>
        )}

        {!loading && !failed && animals.length === 0 && (
          <div className="empty-state">
            <PawIcon className="empty-state__icon" />
            <h2 className="empty-state__title">Our animals are on their way</h2>
            <p className="empty-state__text">
              Animals available for adoption will appear here once the shelter adds them.
            </p>
          </div>
        )}

        {!loading && !failed && animals.length > 0 && (
          <ul className="animal-grid">
            {animals.map((animal) => (
              <AnimalCard key={animal.id} animal={animal} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}