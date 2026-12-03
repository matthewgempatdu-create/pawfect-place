import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { PawIcon } from "../components/iconsComponent";
import TextAreaField from "../components/textAreaComponent";
import FavoriteButton, { useFavorites } from "../components/favoriteButtonComponent";
import Conversation from "../components/conversationComponent";
import { fetchPublicAnimals, fetchPublicAnimal } from "../services/publicAnimalService";
import {
  EMPTY_APPLICATION,
  validateApplication,
  submitApplication,
  fetchMyApplications,
  withdrawApplication,
} from "../services/applicationService";
import { photoUrl } from "../services/apiService";
import { getSession } from "../services/sessionService";
import logo from "../assets/logo.png";

const PUBLIC_STATUSES = ["Available", "Pending"];
const WITHDRAWABLE = ["Submitted", "Under Review"];

const STATUS_MESSAGES = {
  Submitted: "We've received your application. Our team will review it soon.",
  "Under Review": "Our team is reviewing your application.",
  Approved: "Congratulations! The shelter will contact you about the next steps.",
  Rejected: "Unfortunately, this application wasn't approved this time.",
  Withdrawn: "You withdrew this application.",
};

const PROGRESS_STEPS = [
  {
    key: "submitted",
    title: "Submitted",
    description: "Application received",
  },
  {
    key: "review",
    title: "Under Review",
    description: "Shelter is reviewing",
  },
  {
    key: "decision",
    title: "Decision",
    description: "Final application result",
  },
  {
    key: "finalize",
    title: "Finalize",
    description: "Adoption being completed",
  },
];

function formatDate(value) {
  if (!value) return "";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function formatTimestamp(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function statusClass(status) {
  return status.toLowerCase().replace(/\s+/g, "-");
}

function statusMessage(application) {
  if (application.adoptionDate) {
    return `${application.animalName} was successfully adopted. Thank you for giving them a loving home!`;
  }
  return STATUS_MESSAGES[application.status];
}

function displayStatus(application) {
  return application.adoptionDate ? "Adopted" : application.status;
}

function ConfirmDialog({
  title,
  message,
  confirmLabel,
  busyLabel,
  cancelLabel = "Cancel",
  tone = "danger",
  busy = false,
  error = "",
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [busy, onCancel]);

  return (
    <div className="dialog-overlay" role="presentation" onClick={busy ? undefined : onCancel}>
      <div
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="confirm-title" className="dialog__title">
          {title}
        </h2>
        <p id="confirm-message" className="dialog__text">
          {message}
        </p>

        {error && (
          <div className="notice notice--error" role="alert">
            {error}
          </div>
        )}

        <div className="dialog__actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onCancel}
            disabled={busy}
            autoFocus
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn btn--${tone}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AnimalCard({
  animal,
  showFavorite = false,
  isFavorite = false,
  favoriteBusy = false,
  onToggleFavorite,
}) {
  return (
    <li className="animal-card animal-card--link">
      <Link to={`/animals/${animal.id}`} className="animal-card__link">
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
        </div>
      </Link>

      {showFavorite && (
        <FavoriteButton
          className="animal-card__favorite"
          name={animal.name}
          active={isFavorite}
          busy={favoriteBusy}
          onClick={() => onToggleFavorite(animal.id)}
        />
      )}
    </li>
  );
}

export function Animals() {
  const [animals, setAnimals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [speciesFilter, setSpeciesFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const favorites = useFavorites();

  const loadAnimals = useCallback(async () => {
    try {
      const data = await fetchPublicAnimals();
      setAnimals(data.animals);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnimals();
  }, [loadAnimals]);

  const speciesList = useMemo(
    () => [...new Set(animals.map((animal) => animal.species))].sort(),
    [animals]
  );

  const visibleAnimals = useMemo(() => {
    const term = search.trim().toLowerCase();

    return animals.filter((animal) => {
      const matchesStatus = !statusFilter || animal.adoptionStatus === statusFilter;
      const matchesSpecies = !speciesFilter || animal.species === speciesFilter;
      const matchesSearch =
        !term ||
        [animal.name, animal.breed, animal.species].some((value) =>
          (value || "").toLowerCase().includes(term)
        );

      return matchesStatus && matchesSpecies && matchesSearch;
    });
  }, [animals, search, statusFilter, speciesFilter]);

  return (
    <section className="page-section">
      <h1 className="page-title">Our Animals</h1>
      <p className="page-subtitle">
        Meet the rescued animals looking for a loving home. Click a card to learn more.
      </p>

      {favorites.error && (
        <div className="notice notice--error flash" role="alert">
          {favorites.error}
        </div>
      )}

      {loading && <p className="status-text">Loading animals...</p>}

      {!loading && error && (
        <div className="notice notice--error" role="alert">
          {error}{" "}
          <button type="button" className="link-button" onClick={loadAnimals}>
            Try again
          </button>
        </div>
      )}

      {!loading && !error && animals.length === 0 && (
        <div className="empty-state">
          <PawIcon className="empty-state__icon" />
          <h2 className="empty-state__title">No animals listed right now</h2>
          <p className="empty-state__text">
            New animals are added regularly. Please check back soon.
          </p>
        </div>
      )}

      {!loading && !error && animals.length > 0 && (
        <>
          <div className="panel toolbar">
            <div className="field">
              <label htmlFor="public-search">Search</label>
              <input
                id="public-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name, breed, or species"
              />
            </div>

            <div className="field">
              <label htmlFor="public-status">Status</label>
              <select
                id="public-status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="">All</option>
                {PUBLIC_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="public-species">Species</label>
              <select
                id="public-species"
                value={speciesFilter}
                onChange={(event) => setSpeciesFilter(event.target.value)}
              >
                <option value="">All species</option>
                {speciesList.map((species) => (
                  <option key={species} value={species}>
                    {species}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {visibleAnimals.length === 0 ? (
            <p className="status-text">No animals match your search.</p>
          ) : (
            <ul className="animal-grid">
              {visibleAnimals.map((animal) => (
                <AnimalCard
                  key={animal.id}
                  animal={animal}
                  showFavorite={favorites.isAdopter}
                  isFavorite={favorites.isFavorite(animal.id)}
                  favoriteBusy={favorites.isBusy(animal.id)}
                  onToggleFavorite={favorites.toggleFavorite}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function AdoptAction({ animal }) {
  const session = getSession();
  const isAdopter = session?.user.role === "adopter";
  const [existing, setExisting] = useState(null);
  const [checked, setChecked] = useState(!isAdopter);

  useEffect(() => {
    if (!isAdopter) return undefined;

    let active = true;

    fetchMyApplications()
      .then((data) => {
        if (!active) return;
        const match = data.applications.find(
          (application) => application.animalId === animal.id && application.status !== "Withdrawn"
        );
        setExisting(match || null);
      })
      .catch(() => { })
      .finally(() => {
        if (active) setChecked(true);
      });

    return () => {
      active = false;
    };
  }, [isAdopter, animal.id]);

  if (isAdopter && !checked) {
    return (
      <button type="button" className="btn btn--dark" disabled>
        Loading...
      </button>
    );
  }

  if (existing) {
    return (
      <p className="detail__note">
        You've already applied for {animal.name}. Status: <strong>{existing.status}</strong>.{" "}
        <Link to="/my-applications" className="link-button">
          View my applications
        </Link>
      </p>
    );
  }

  if (animal.adoptionStatus !== "Available") {
    return (
      <p className="detail__note">
        An adoption application is already in progress for {animal.name}.
      </p>
    );
  }

  if (!session) {
    return (
      <Link to="/login" className="btn btn--dark">
        Log in to adopt
      </Link>
    );
  }

  if (isAdopter) {
    return (
      <Link to={`/animals/${animal.id}/apply`} className="btn btn--dark">
        Apply to adopt
      </Link>
    );
  }

  return (
    <Link to={`/admin/animals/${animal.id}/edit`} className="btn btn--ghost">
      Edit in staff dashboard
    </Link>
  );
}

export function AnimalDetail() {
  const { id } = useParams();
  const [animal, setAnimal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(0);
  const favorites = useFavorites();

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSelected(0);

    fetchPublicAnimal(id)
      .then((data) => {
        if (!active) return;
        setAnimal(data.animal);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setAnimal(null);
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <section className="page-section">
        <p className="status-text">Loading...</p>
      </section>
    );
  }

  if (error || !animal) {
    return (
      <section className="page-section">
        <div className="notice notice--error" role="alert">
          {error || "Animal not found."}
        </div>
        <p className="status-text">
          <Link to="/animals" className="link-button">
            Back to all animals
          </Link>
        </p>
      </section>
    );
  }

  const photos = animal.photos;
  const facts = [
    ["Age", animal.age],
    ["Gender", animal.gender],
    ["Health", animal.healthStatus],
    ["Rescued", formatDate(animal.dateRescued)],
  ].filter(([, value]) => value);

  return (
    <section className="page-section">
      <Link to="/animals" className="link-button">
        ← Back to all animals
      </Link>

      <div className="detail">
        <div className="detail__gallery">
          <div className="detail__photo">
            {photos.length > 0 ? (
              <img src={photoUrl(photos[selected].path)} alt={`Photo of ${animal.name}`} />
            ) : (
              <PawIcon className="animal-card__placeholder" />
            )}
            <span className={`badge badge--${animal.adoptionStatus.toLowerCase()}`}>
              {animal.adoptionStatus}
            </span>
          </div>

          {photos.length > 1 && (
            <ul className="detail__thumbs">
              {photos.map((photo, index) => (
                <li key={photo.id}>
                  <button
                    type="button"
                    className={`detail__thumb ${index === selected ? "is-active" : ""}`}
                    onClick={() => setSelected(index)}
                    aria-label={`Show photo ${index + 1}`}
                  >
                    <img src={photoUrl(photo.path)} alt="" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="detail__info panel">
          <div className="detail__title-row">
            <h1 className="page-title">{animal.name}</h1>

            {favorites.isAdopter && (
              <FavoriteButton
                name={animal.name}
                active={favorites.isFavorite(animal.id)}
                busy={favorites.isBusy(animal.id)}
                onClick={() => favorites.toggleFavorite(animal.id)}
              />
            )}
          </div>

          {favorites.error && (
            <div className="notice notice--error" role="alert">
              {favorites.error}
            </div>
          )}

          <p className="detail__meta">
            {[animal.species, animal.breed].filter(Boolean).join(" · ")}
          </p>

          {facts.length > 0 && (
            <dl className="fact-list">
              {facts.map(([label, value]) => (
                <div key={label} className="fact-list__row">
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}

          {animal.personality && (
            <>
              <h2 className="detail__heading">Personality</h2>
              <p className="detail__text">{animal.personality}</p>
            </>
          )}

          {animal.description && (
            <>
              <h2 className="detail__heading">About {animal.name}</h2>
              <p className="detail__text">{animal.description}</p>
            </>
          )}

          <div className="detail__actions">
            <AdoptAction animal={animal} />

            {favorites.isAdopter && (
              <Conversation
                animalId={animal.id}
                animalName={animal.name}
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function AnimalApply() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [animal, setAnimal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [values, setValues] = useState(EMPTY_APPLICATION);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    fetchPublicAnimal(id)
      .then((data) => {
        if (!active) return;
        setAnimal(data.animal);
        setLoadError("");
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setNotice(null);

    const validationErrors = validateApplication(values);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setConfirming(true);
  };

  const confirmSubmit = async () => {
    setSaving(true);
    try {
      await submitApplication(animal.id, values);
      navigate("/my-applications", {
        state: { notice: `Your application for ${animal.name} was submitted.` },
      });
    } catch (err) {
      setConfirming(false);
      setNotice({ type: "error", message: err.message });
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <section className="page-section">
        <p className="status-text">Loading...</p>
      </section>
    );
  }

  if (loadError || !animal) {
    return (
      <section className="page-section">
        <div className="notice notice--error" role="alert">
          {loadError || "Animal not found."}
        </div>
        <p className="status-text">
          <Link to="/animals" className="link-button">
            Back to all animals
          </Link>
        </p>
      </section>
    );
  }

  if (animal.adoptionStatus !== "Available") {
    return (
      <section className="page-section">
        <div className="detail__note">
          {animal.name} isn't accepting applications right now.
        </div>
        <p className="status-text">
          <Link to="/animals" className="link-button">
            Back to all animals
          </Link>
        </p>
      </section>
    );
  }

  const primaryPhoto = animal.photos[0];

  return (
    <section className="page-section">
      <Link to={`/animals/${animal.id}`} className="link-button">
        ← Back to {animal.name}
      </Link>

      <h1 className="page-title apply__title">Apply to adopt {animal.name}</h1>
      <p className="page-subtitle">
        Tell us a little about yourself and your home. Our team will review your application and
        get back to you.
      </p>

      <div className="apply">
        <aside className="panel apply__animal">
          <div className="apply__photo">
            {primaryPhoto ? (
              <img src={photoUrl(primaryPhoto.path)} alt={`Photo of ${animal.name}`} />
            ) : (
              <PawIcon className="animal-card__placeholder" />
            )}
          </div>
          <div className="apply__animal-body">
            <h2 className="animal-card__name">{animal.name}</h2>
            <p className="animal-card__meta">
              {[animal.species, animal.breed].filter(Boolean).join(" · ")}
            </p>
            <p className="animal-card__meta">
              {[animal.gender, animal.age].filter(Boolean).join(" · ")}
            </p>
          </div>
        </aside>

        <form className="panel apply__form" onSubmit={handleSubmit} noValidate>
          <div className="apply__fields">
            <TextAreaField
              id="reasonForAdoption"
              name="reasonForAdoption"
              label="Why do you want to adopt this animal?"
              value={values.reasonForAdoption}
              onChange={handleChange}
              placeholder="Tell us what drew you to them and what you hope to share together"
              error={errors.reasonForAdoption}
              rows={5}
            />

            <TextAreaField
              id="livingEnvironment"
              name="livingEnvironment"
              label="Describe your living environment"
              value={values.livingEnvironment}
              onChange={handleChange}
              placeholder="e.g. House or apartment, yard, who you live with, other pets at home"
              error={errors.livingEnvironment}
              rows={5}
            />

            <TextAreaField
              id="experienceWithPets"
              name="experienceWithPets"
              label="What is your experience with pets?"
              value={values.experienceWithPets}
              onChange={handleChange}
              placeholder="It's okay if this is your first pet. Tell us about your experience or how you plan to prepare."
              error={errors.experienceWithPets}
              rows={5}
            />
          </div>

          {notice && (
            <div className={`notice notice--${notice.type}`} role="alert">
              {notice.message}
            </div>
          )}

          <div className="form-actions">
            <button type="submit" className="btn btn--dark" disabled={saving}>
              Submit application
            </button>
            <Link to={`/animals/${animal.id}`} className="btn btn--ghost">
              Cancel
            </Link>
          </div>
        </form>
      </div>

      {confirming && (
        <ConfirmDialog
          title="Submit your application?"
          message={`You're about to apply to adopt ${animal.name}. Once submitted, our team will review it. You can withdraw it later from My Applications.`}
          confirmLabel="Submit"
          busyLabel="Submitting..."
          cancelLabel="Go back"
          tone="dark"
          busy={saving}
          onConfirm={confirmSubmit}
          onCancel={() => setConfirming(false)}
        />
      )}
    </section>
  );
}

/* ================================
   APPLICATION PROGRESS TRACKER
================================ */

function ApplicationProgress({ status, finalized }) {
  if (status === "Withdrawn") {
    return (
      <div className="application-progress application-progress--withdrawn">
        <div className="application-progress__cancel-icon" aria-hidden="true">
          ×
        </div>
        <div>
          <strong>Application withdrawn</strong>
          <p>
            This application has been withdrawn and will no longer move through the review process.
          </p>
        </div>
      </div>
    );
  }

  const isRejected = status === "Rejected";
  const isApproved = status === "Approved";

  let currentStep = 2;
  if (status === "Submitted") currentStep = 0;
  else if (status === "Under Review") currentStep = 1;
  else if (isApproved) currentStep = finalized ? 4 : 3;

  return (
    <div
      className={`application-progress ${isRejected ? "application-progress--rejected" : ""
        } ${isApproved ? "application-progress--approved" : ""}`}
      aria-label={`Application progress: ${finalized ? "Adopted" : status}`}
    >
      <ol className="application-progress__steps">
        {PROGRESS_STEPS.map((step, index) => {
          const completed = index < currentStep;
          const active = index === currentStep;
          const rejectedStep = index === 2 && isRejected;

          let stateClass = "";
          if (completed) stateClass = "is-complete";
          if (active) stateClass = "is-active";
          if (rejectedStep) stateClass = "is-rejected";

          let title = step.title;
          let description = step.description;

          if (index === 2 && isApproved) {
            title = "Approved";
            description = "Application accepted";
          }

          if (rejectedStep) {
            title = "Rejected";
            description = "Application not approved";
          }

          if (index === 3 && finalized) {
            title = "Finalized";
            description = "Adoption complete";
          }

          return (
            <li
              key={step.key}
              className={`application-progress__step ${stateClass}`}
              aria-current={active || rejectedStep ? "step" : undefined}
            >
              <span className="application-progress__marker" aria-hidden="true">
                {completed ? "✓" : rejectedStep ? "×" : index + 1}
              </span>
              <span className="application-progress__label">
                <strong>{title}</strong>
                <small>{description}</small>
              </span>
            </li>
          );
        })}
      </ol>

      {status === "Submitted" && (
        <p className="application-progress__hint">
          Your application is in the queue and waiting for the shelter team to review it.
        </p>
      )}

      {status === "Under Review" && (
        <p className="application-progress__hint">
          The shelter team is currently checking your application. Please wait for an update.
        </p>
      )}

      {isApproved && !finalized && (
        <p className="application-progress__hint">
          Your application has been approved! The shelter will contact you about the next steps.
          Once the handover is done, the shelter will finalize your adoption.
        </p>
      )}

      {isRejected && (
        <p className="application-progress__hint">
          The shelter has made a decision on this application. You can contact the shelter if you
          have questions.
        </p>
      )}
    </div>
  );
}

function AdoptionSuccess({ application, onPrint }) {
  return (
    <div className="adoption-success" role="status">
      <PawIcon className="adoption-success__icon" />
      <div className="adoption-success__body">
        <h3 className="adoption-success__title">
          {application.animalName} was successfully adopted!
        </h3>
        <p className="adoption-success__text">
          Your adoption was finalized on {formatDate(application.adoptionDate)}. Thank you for
          giving {application.animalName} a forever home.
        </p>
      </div>
      <button type="button" className="btn btn--dark" onClick={onPrint}>
        Print adoption certificate
      </button>
    </div>
  );
}

function PawStamp() {
  return (
    <div className="certificate__stamp" aria-hidden="true">
      <svg viewBox="0 0 120 120">
        <defs>
          <path id="stamp-ring" d="M60 60 m-43 0 a43 43 0 1 1 86 0 a43 43 0 1 1 -86 0" />
        </defs>
        <circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" strokeWidth="3" />
        <circle cx="60" cy="60" r="34" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <text fill="currentColor" fontSize="10" fontWeight="800">
          <textPath href="#stamp-ring" textLength="264" lengthAdjust="spacing">
            PAWFECT PLACE • OFFICIAL ADOPTION •
          </textPath>
        </text>
      </svg>
      <PawIcon className="certificate__stamp-paw" />
    </div>
  );
}

function AdoptionCertificate({ application, onClose }) {
  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const certificateNumber = `PP-${String(application.adoptionId).padStart(5, "0")}`;
  const adoptionDate = formatDate(application.adoptionDate);
  const animalDetails = [application.species, application.breed].filter(Boolean).join(" · ");

  return createPortal(
    <div
      className="certificate-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Adoption certificate"
      onClick={onClose}
    >
      <div className="certificate-wrap" onClick={(event) => event.stopPropagation()}>
        <div className="certificate-toolbar">
          <button type="button" className="btn btn--ghost btn--small" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="btn btn--dark btn--small"
            onClick={() => window.print()}
          >
            Print
          </button>
        </div>

        <article className="certificate">
          <div className="certificate__border">
            <PawStamp />
            <PawIcon className="certificate__watermark" />
            <img className="certificate__logo" src={logo} alt="Pawfect Place logo" />
            <p className="certificate__brand">Pawfect Place Animal Shelter</p>
            <h2 className="certificate__title">Certificate of Adoption</h2>

            <p className="certificate__lead">This certifies that</p>
            <p className="certificate__name">{application.adopterName}</p>

            <p className="certificate__lead">has officially adopted</p>
            <p className="certificate__animal">{application.animalName}</p>
            {animalDetails && <p className="certificate__meta">{animalDetails}</p>}

            <p className="certificate__text">
              on {adoptionDate}, and promises to give {application.animalName} love, care, and a
              forever home.
            </p>

            <div className="certificate__footer">
              <div className="certificate__field">
                <strong>{certificateNumber}</strong>
                <span>Certificate No.</span>
              </div>
              <div className="certificate__field">
                <strong>{adoptionDate}</strong>
                <span>Date of adoption</span>
              </div>
              <div className="certificate__field certificate__field--signature">
                <strong aria-hidden="true">&nbsp;</strong>
                <span>Adopter name and signature</span>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>,
    document.body
  );
}

export function MyApplications() {
  const location = useLocation();
  const navigate = useNavigate();
  const [flash] = useState(location.state?.notice || "");
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toWithdraw, setToWithdraw] = useState(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawError, setWithdrawError] = useState("");
  const [certificateFor, setCertificateFor] = useState(null);

  useEffect(() => {
    if (location.state?.notice) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  const loadApplications = useCallback(async () => {
    try {
      const data = await fetchMyApplications();
      setApplications(data.applications);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const cancelWithdraw = () => {
    setToWithdraw(null);
    setWithdrawError("");
  };

  const confirmWithdraw = async () => {
    setWithdrawing(true);
    setWithdrawError("");
    try {
      await withdrawApplication(toWithdraw.id);
      setToWithdraw(null);
      await loadApplications();
    } catch (err) {
      setWithdrawError(err.message);
    } finally {
      setWithdrawing(false);
    }
  };

  const closeCertificate = useCallback(() => setCertificateFor(null), []);

  return (
    <section className="page-section">
      <h1 className="page-title">My Applications</h1>
      <p className="page-subtitle">Track the adoption applications you've submitted.</p>

      {flash && (
        <div className="notice notice--success flash" role="status">
          {flash}
        </div>
      )}

      {loading && <p className="status-text">Loading your applications...</p>}

      {!loading && error && (
        <div className="notice notice--error" role="alert">
          {error}{" "}
          <button type="button" className="link-button" onClick={loadApplications}>
            Try again
          </button>
        </div>
      )}

      {!loading && !error && applications.length === 0 && (
        <div className="empty-state">
          <PawIcon className="empty-state__icon" />
          <h2 className="empty-state__title">No applications yet</h2>
          <p className="empty-state__text">
            When you apply to adopt an animal, you'll be able to follow its progress here.
          </p>
          <Link to="/animals" className="btn btn--primary">
            Meet our animals
          </Link>
        </div>
      )}

      {!loading && !error && applications.length > 0 && (
        <ul className="application-list">
          {applications.map((application) => {
            const viewable = PUBLIC_STATUSES.includes(application.animalStatus);
            const finalized = Boolean(application.adoptionDate);
            const label = displayStatus(application);

            return (
              <li key={application.id} className="panel application-card">
                <div className="application-card__top">
                  <div className="application-card__thumb">
                    {application.primaryPhoto ? (
                      <img src={photoUrl(application.primaryPhoto)} alt="" />
                    ) : (
                      <PawIcon className="photo-empty__icon" />
                    )}
                  </div>

                  <div className="application-card__summary">
                    <h2 className="application-card__name">
                      {viewable ? (
                        <Link to={`/animals/${application.animalId}`}>
                          {application.animalName}
                        </Link>
                      ) : (
                        application.animalName
                      )}
                    </h2>
                    <p className="animal-card__meta">
                      {[application.species, application.breed].filter(Boolean).join(" · ")}
                    </p>
                    <p className="animal-card__meta">
                      Applied on {formatTimestamp(application.applicationDate)}
                    </p>
                  </div>

                  <span className={`badge badge--${statusClass(label)}`}>{label}</span>
                </div>

                <p className="application-card__status-text">{statusMessage(application)}</p>

                <ApplicationProgress status={application.status} finalized={finalized} />

                {finalized && (
                  <AdoptionSuccess
                    application={application}
                    onPrint={() => setCertificateFor(application)}
                  />
                )}

                <details className="application-card__details">
                  <summary>View your answers</summary>
                  <h3>Why do you want to adopt?</h3>
                  <p>{application.reasonForAdoption}</p>
                  <h3>Living environment</h3>
                  <p>{application.livingEnvironment}</p>
                  <h3>Experience with pets</h3>
                  <p>{application.experienceWithPets}</p>
                </details>

                {WITHDRAWABLE.includes(application.status) && (
                  <div className="application-card__actions">
                    <button
                      type="button"
                      className="btn btn--ghost btn--small"
                      onClick={() => setToWithdraw(application)}
                    >
                      Withdraw application
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {toWithdraw && (
        <ConfirmDialog
          title="Withdraw application?"
          message={`Your application for ${toWithdraw.animalName} will be withdrawn. You can apply again later if you change your mind.`}
          confirmLabel="Withdraw"
          busyLabel="Withdrawing..."
          cancelLabel="Keep application"
          busy={withdrawing}
          error={withdrawError}
          onConfirm={confirmWithdraw}
          onCancel={cancelWithdraw}
        />
      )}

      {certificateFor && (
        <AdoptionCertificate application={certificateFor} onClose={closeCertificate} />
      )}
    </section>
  );
}