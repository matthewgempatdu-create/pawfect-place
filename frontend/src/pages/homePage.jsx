import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PawIcon } from "../components/iconsComponent";
import { AnimalCard } from "./adopterPage";
import { fetchPublicAnimals } from "../services/publicAnimalService";
import { getSession } from "../services/sessionService";

// Edit your shelter's details here.
const CONTACT = {
  address: "Your shelter address here, City, Philippines",
  phone: "09XX-XXXX-XXX",
  facebook: { label: "facebook.com/your-page", href: "https://facebook.com/your-page" },
  instagram: { label: "@your_handle", href: "https://instagram.com/your_handle" },
};

function ContactSvg({ children }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function PinIcon() {
  return (
    <ContactSvg>
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </ContactSvg>
  );
}

function PhoneIcon() {
  return (
    <ContactSvg>
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </ContactSvg>
  );
}

function FacebookIcon() {
  return (
    <ContactSvg>
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </ContactSvg>
  );
}

function InstagramIcon() {
  return (
    <ContactSvg>
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </ContactSvg>
  );
}

function ContactItem({ icon, label, children }) {
  return (
    <li className="contact-item">
      <span className="contact-item__icon">{icon}</span>
      <span className="contact-item__text">
        <span className="contact-item__label">{label}</span>
        <span className="contact-item__value">{children}</span>
      </span>
    </li>
  );
}

function ContactInfo() {
  return (
    <section className="panel contact-panel">
      <h2 className="panel__title">Contact info</h2>

      <div className="contact-grid">
        <ul className="contact-list">
          <ContactItem icon={<PinIcon />} label="Address">
            {CONTACT.address}
          </ContactItem>

          <ContactItem icon={<PhoneIcon />} label="Contact number">
            {CONTACT.phone}
          </ContactItem>
        </ul>

        <ul className="contact-list">
          <ContactItem icon={<FacebookIcon />} label="Facebook">
            <a href={CONTACT.facebook.href} target="_blank" rel="noopener noreferrer">
              {CONTACT.facebook.label}
            </a>
          </ContactItem>

          <ContactItem icon={<InstagramIcon />} label="Instagram">
            <a href={CONTACT.instagram.href} target="_blank" rel="noopener noreferrer">
              {CONTACT.instagram.label}
            </a>
          </ContactItem>
        </ul>
      </div>
    </section>
  );
}

export default function Home() {
  const session = getSession();
  const [animals, setAnimals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;

    fetchPublicAnimals()
      .then((data) => {
        if (active) setAnimals(data.animals.slice(0, 3));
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
      <section className="hero">
        <PawIcon className="hero__paw hero__paw--one" />
        <PawIcon className="hero__paw hero__paw--two" />

        <div className="hero__inner">
          <h1 className="hero__title">Every tail deserves a pawfect place.</h1>
          <p className="hero__text">
            Meet the rescued animals waiting for a loving home, and start your adoption journey
            with Pawfect Place.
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

      <section className="page-section" style={{ paddingTop: 0 }}>
        <ContactInfo />
      </section>
    </>
  );
}