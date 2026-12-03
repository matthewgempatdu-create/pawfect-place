import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { PawIcon } from "../components/iconsComponent";
import TextField from "../components/textFieldComponent";
import SelectField from "../components/selectFieldComponent";
import TextAreaField from "../components/textAreaComponent";
import { getSession } from "../services/sessionService";
import { photoUrl } from "../services/apiService";
import {
  fetchAnimals,
  fetchAnimal,
  createAnimal,
  updateAnimal,
  removeAnimal,
} from "../services/animalService";
import {
  fetchApplications,
  fetchApplication,
  startReview,
  approveApplication,
  rejectApplication,
  completeAdoption,
} from "../services/adminApplicationService";
import {
  SPECIES_OPTIONS,
  GENDER_OPTIONS,
  STATUS_OPTIONS,
  EMPTY_ANIMAL,
  todayString,
  validateAnimal,
} from "../services/animalFormService";

const MAX_PHOTOS = 8;
const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

const APPLICATION_STATUSES = ["Submitted", "Under Review", "Approved", "Rejected", "Withdrawn"];
const OPEN_APPLICATION_STATUSES = ["Submitted", "Under Review"];

const REVIEW_LABELS = {
  Pending: "Review started",
  Approved: "Approved",
  Rejected: "Rejected",
};

const REVIEW_BADGES = {
  Pending: "under-review",
  Approved: "approved",
  Rejected: "rejected",
};

function applicationStatusClass(status) {
  return status.toLowerCase().replace(/\s+/g, "-");
}

function formatDateTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDay(value) {
  if (!value) return "";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function ConfirmDialog({
  title,
  message,
  confirmLabel = "Delete",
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
        aria-labelledby="dialog-title"
        aria-describedby="dialog-message"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="dialog-title" className="dialog__title">
          {title}
        </h2>
        <p id="dialog-message" className="dialog__text">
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
            Cancel
          </button>
          <button type="button" className="btn btn--danger" onClick={onConfirm} disabled={busy}>
            {busy ? "Deleting..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function ReviewDialog({ kind, application, busy, error, onSubmit, onCancel }) {
  const [comments, setComments] = useState("");
  const [adoptionDate, setAdoptionDate] = useState(todayString());
  const [fieldError, setFieldError] = useState("");

  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [busy, onCancel]);

  const name = application.animalName;
  const adopter = application.adopterName;

  const configs = {
    approve: {
      title: "Approve application?",
      message: `${adopter} will be notified, and ${name} will be marked Pending so no one else can apply.`,
      fieldLabel: "Internal note",
      placeholder: "Optional. Only staff can see this note.",
      required: false,
      confirmLabel: "Approve",
      busyLabel: "Approving...",
      tone: "dark",
    },
    reject: {
      title: "Reject application?",
      message:
        application.status === "Approved"
          ? `${adopter} will be notified, and ${name} will go back to Available.`
          : `${adopter} will be notified that the application wasn't approved.`,
      fieldLabel: "Reason (internal note)",
      placeholder: "Briefly explain why. Only staff can see this note.",
      required: true,
      confirmLabel: "Reject",
      busyLabel: "Rejecting...",
      tone: "danger",
    },
    complete: {
      title: "Complete adoption?",
      message: `${name} will be marked Adopted, and any other open applications for ${name} will be closed automatically.`,
      fieldLabel: "Adoption notes",
      placeholder: "Optional. For example, who picked up the animal and any follow-up plans.",
      required: false,
      confirmLabel: "Complete adoption",
      busyLabel: "Saving...",
      tone: "dark",
    },
  };

  const config = configs[kind];

  const handleConfirm = () => {
    const note = comments.trim();

    if (kind === "reject" && note.length < 5) {
      setFieldError("Please add a short note (at least 5 characters) explaining why.");
      return;
    }

    if (note.length > 1000) {
      setFieldError("Notes must be 1000 characters or fewer.");
      return;
    }

    if (kind === "complete") {
      if (!adoptionDate) {
        setFieldError("Please choose the adoption date.");
        return;
      }
      if (adoptionDate > todayString()) {
        setFieldError("The adoption date can't be in the future.");
        return;
      }
    }

    setFieldError("");
    onSubmit({ comments: note, adoptionDate });
  };

  return (
    <div className="dialog-overlay" role="presentation" onClick={busy ? undefined : onCancel}>
      <div
        className="dialog dialog--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="review-title" className="dialog__title">
          {config.title}
        </h2>
        <p className="dialog__text">{config.message}</p>

        <div className="dialog__fields">
          {kind === "complete" && (
            <TextField
              id="adoptionDate"
              name="adoptionDate"
              label="Adoption date"
              type="date"
              max={todayString()}
              value={adoptionDate}
              onChange={(event) => setAdoptionDate(event.target.value)}
            />
          )}

          <TextAreaField
            id="reviewComments"
            name="comments"
            label={config.fieldLabel}
            value={comments}
            onChange={(event) => setComments(event.target.value)}
            placeholder={config.placeholder}
            optional={!config.required}
            rows={4}
          />
        </div>

        {(fieldError || error) && (
          <div className="notice notice--error" role="alert">
            {fieldError || error}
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
            Cancel
          </button>
          <button
            type="button"
            className={`btn btn--${config.tone}`}
            onClick={handleConfirm}
            disabled={busy}
          >
            {busy ? config.busyLabel : config.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminDashboard() {
  const session = getSession();

  return (
    <section className="page-section">
      <h1 className="page-title">Dashboard</h1>
      <p className="page-subtitle">Welcome back, {session?.user.fullName}.</p>

      <div className="empty-state">
        <PawIcon className="empty-state__icon" />
        <h2 className="empty-state__title">Nothing to show yet</h2>
        <p className="empty-state__text">
          Once you add rescued animals, an overview of your shelter will appear here.
        </p>
        <Link to="/admin/animals" className="btn btn--primary">
          Go to Animals
        </Link>
      </div>
    </section>
  );
}

export function AdminAnimals() {
  const location = useLocation();
  const navigate = useNavigate();
  const [flash] = useState(location.state?.notice || "");
  const [animals, setAnimals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [speciesFilter, setSpeciesFilter] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    if (location.state?.notice) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  const loadAnimals = useCallback(async () => {
    try {
      const data = await fetchAnimals();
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

  const cancelDelete = () => {
    setToDelete(null);
    setDeleteError("");
  };

  const confirmDelete = async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      await removeAnimal(toDelete.id);
      setToDelete(null);
      await loadAnimals();
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="page-section">
      <div className="page-header">
        <div>
          <h1 className="page-title">Animals</h1>
          <p className="page-subtitle">Manage the rescued animals in your shelter.</p>
        </div>
        <Link to="/admin/animals/new" className="btn btn--primary">
          Add animal
        </Link>
      </div>

      {flash && (
        <div className="notice notice--success flash" role="status">
          {flash}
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
          <h2 className="empty-state__title">No animals yet</h2>
          <p className="empty-state__text">
            Add your first rescued animal to get started. You can add photos in the same form.
          </p>
          <Link to="/admin/animals/new" className="btn btn--primary">
            Add your first animal
          </Link>
        </div>
      )}

      {!loading && !error && animals.length > 0 && (
        <>
          <div className="panel toolbar">
            <div className="field">
              <label htmlFor="animal-search">Search</label>
              <input
                id="animal-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name, breed, or species"
              />
            </div>

            <div className="field">
              <label htmlFor="animal-status">Status</label>
              <select
                id="animal-status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="">All statuses</option>
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="animal-species">Species</label>
              <select
                id="animal-species"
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
                <li key={animal.id} className="animal-card">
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

                    <div className="animal-card__actions">
                      <Link
                        to={`/admin/animals/${animal.id}/edit`}
                        className="btn btn--ghost btn--small"
                      >
                        Edit
                      </Link>
                      <button
                        type="button"
                        className="btn btn--danger btn--small"
                        onClick={() => setToDelete(animal)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {toDelete && (
        <ConfirmDialog
          title={`Delete ${toDelete.name}?`}
          message="This permanently removes the animal and all of its photos. This can't be undone."
          busy={deleting}
          error={deleteError}
          onConfirm={confirmDelete}
          onCancel={cancelDelete}
        />
      )}
    </section>
  );
}

export function AdminAnimalForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const photoCounter = useRef(0);
  const newPhotosRef = useRef([]);

  const [values, setValues] = useState(EMPTY_ANIMAL);
  const [errors, setErrors] = useState({});
  const [existingPhotos, setExistingPhotos] = useState([]);
  const [removedIds, setRemovedIds] = useState([]);
  const [newPhotos, setNewPhotos] = useState([]);
  const [primary, setPrimary] = useState(null);
  const [photoError, setPhotoError] = useState("");
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    newPhotosRef.current = newPhotos;
  }, [newPhotos]);

  useEffect(
    () => () => newPhotosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url)),
    []
  );

  const loadAnimal = useCallback(async () => {
    try {
      const { animal } = await fetchAnimal(id);
      setValues({
        name: animal.name,
        species: animal.species,
        breed: animal.breed || "",
        age: animal.age || "",
        gender: animal.gender,
        personality: animal.personality || "",
        healthStatus: animal.healthStatus || "",
        description: animal.description || "",
        dateRescued: animal.dateRescued || "",
        adoptionStatus: animal.adoptionStatus,
      });
      setExistingPhotos(animal.photos);
      const currentPrimary = animal.photos.find((photo) => photo.isPrimary);
      setPrimary(currentPrimary ? `e-${currentPrimary.id}` : null);
      setLoadError("");
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (isEdit) loadAnimal();
  }, [isEdit, loadAnimal]);

  const items = useMemo(
    () => [
      ...existingPhotos
        .filter((photo) => !removedIds.includes(photo.id))
        .map((photo) => ({
          key: `e-${photo.id}`,
          kind: "existing",
          dbId: photo.id,
          src: photoUrl(photo.path),
        })),
      ...newPhotos.map((photo) => ({
        key: `n-${photo.key}`,
        kind: "new",
        photoKey: photo.key,
        src: photo.url,
      })),
    ],
    [existingPhotos, removedIds, newPhotos]
  );

  const primaryKey = items.some((item) => item.key === primary)
    ? primary
    : (items[0]?.key ?? null);

  const speciesOptions =
    values.species && !SPECIES_OPTIONS.includes(values.species)
      ? [...SPECIES_OPTIONS, values.species]
      : SPECIES_OPTIONS;

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleFiles = (event) => {
    const files = Array.from(event.target.files);
    event.target.value = "";

    if (files.length === 0) return;

    if (items.length + files.length > MAX_PHOTOS) {
      setPhotoError(`An animal can have up to ${MAX_PHOTOS} photos.`);
      return;
    }

    if (files.some((file) => !ALLOWED_TYPES.includes(file.type))) {
      setPhotoError("Only JPG, PNG, or WEBP images are allowed.");
      return;
    }

    if (files.some((file) => file.size > MAX_SIZE)) {
      setPhotoError("Each photo must be 5 MB or smaller.");
      return;
    }

    setPhotoError("");

    const added = files.map((file) => {
      photoCounter.current += 1;
      return { key: String(photoCounter.current), file, url: URL.createObjectURL(file) };
    });

    setNewPhotos((prev) => [...prev, ...added]);
  };

  const removeItem = (item) => {
    setPhotoError("");

    if (item.kind === "existing") {
      setRemovedIds((prev) => [...prev, item.dbId]);
      return;
    }

    const target = newPhotos.find((photo) => photo.key === item.photoKey);
    if (target) URL.revokeObjectURL(target.url);
    setNewPhotos((prev) => prev.filter((photo) => photo.key !== item.photoKey));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setNotice(null);

    const validationErrors = validateAnimal(values);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    const formData = new FormData();
    Object.entries(values).forEach(([key, value]) => formData.append(key, value));
    newPhotos.forEach((photo) => formData.append("photos", photo.file));
    formData.append("removePhotoIds", JSON.stringify(removedIds));

    const primaryItem = items.find((item) => item.key === primaryKey);
    if (primaryItem) {
      const choice =
        primaryItem.kind === "new"
          ? `new:${newPhotos.findIndex((photo) => photo.key === primaryItem.photoKey)}`
          : `existing:${primaryItem.dbId}`;
      formData.append("primaryPhoto", choice);
    }

    setSaving(true);
    try {
      if (isEdit) {
        await updateAnimal(id, formData);
      } else {
        await createAnimal(formData);
      }

      const name = values.name.trim();
      navigate("/admin/animals", {
        state: { notice: isEdit ? `${name} was updated.` : `${name} was added.` },
      });
    } catch (err) {
      setNotice({ type: "error", message: err.message });
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <section className="page-section">
        <p className="status-text">Loading animal...</p>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="page-section">
        <div className="notice notice--error" role="alert">
          {loadError}
        </div>
        <p className="status-text">
          <Link to="/admin/animals" className="link-button">
            Back to animals
          </Link>
        </p>
      </section>
    );
  }

  return (
    <section className="page-section">
      <div className="page-header">
        <div>
          <h1 className="page-title">{isEdit ? "Edit animal" : "Add animal"}</h1>
          <p className="page-subtitle">
            {isEdit
              ? "Update the animal's details and photos, then save."
              : "Enter the animal's details and add photos, then save everything at once."}
          </p>
        </div>
        <Link to="/admin/animals" className="btn btn--ghost">
          Back to animals
        </Link>
      </div>

      <form className="panel" onSubmit={handleSubmit} noValidate>
        <div className="form-photos">
          <h2 className="panel__title">Photos</h2>
          <p className="panel__hint">
            JPG, PNG, or WEBP, up to 5 MB each, and up to {MAX_PHOTOS} photos. The primary photo
            is shown on the animal's card.
          </p>

          {items.length === 0 ? (
            <div className="photo-empty">
              <PawIcon className="photo-empty__icon" />
              <p>No photos yet.</p>
            </div>
          ) : (
            <ul className="photo-grid">
              {items.map((item) => (
                <li key={item.key} className="photo-card">
                  <img className="photo-card__img" src={item.src} alt="" />
                  {item.key === primaryKey && <span className="badge badge--primary">Primary</span>}
                  <div className="photo-card__actions">
                    {item.key !== primaryKey && (
                      <button
                        type="button"
                        className="btn btn--ghost btn--small"
                        disabled={saving}
                        onClick={() => setPrimary(item.key)}
                      >
                        Make primary
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn--danger btn--small"
                      disabled={saving}
                      onClick={() => removeItem(item)}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {photoError && (
            <div className="notice notice--error" role="alert">
              {photoError}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            hidden
            onChange={handleFiles}
          />
          <button
            type="button"
            className="btn btn--primary"
            disabled={saving || items.length >= MAX_PHOTOS}
            onClick={() => fileInputRef.current.click()}
          >
            Add photos
          </button>
        </div>

        <div className="form-grid">
          <TextField
            id="name"
            name="name"
            label="Name"
            value={values.name}
            onChange={handleChange}
            placeholder="e.g. Biscuit"
            error={errors.name}
          />

          <SelectField
            id="species"
            name="species"
            label="Species"
            value={values.species}
            onChange={handleChange}
            options={speciesOptions}
            placeholder="Choose species"
            error={errors.species}
          />

          <TextField
            id="breed"
            name="breed"
            label="Breed"
            value={values.breed}
            onChange={handleChange}
            placeholder="e.g. Aspin, Puspin, Shih Tzu"
            error={errors.breed}
            optional
          />

          <TextField
            id="age"
            name="age"
            label="Age"
            value={values.age}
            onChange={handleChange}
            placeholder="e.g. 2 years, 6 months"
            error={errors.age}
            optional
          />

          <SelectField
            id="gender"
            name="gender"
            label="Gender"
            value={values.gender}
            onChange={handleChange}
            options={GENDER_OPTIONS}
          />

          <TextField
            id="healthStatus"
            name="healthStatus"
            label="Health status"
            value={values.healthStatus}
            onChange={handleChange}
            placeholder="e.g. Healthy, vaccinated"
            error={errors.healthStatus}
            optional
          />

          <TextField
            id="dateRescued"
            name="dateRescued"
            label="Date rescued"
            type="date"
            max={todayString()}
            value={values.dateRescued}
            onChange={handleChange}
            error={errors.dateRescued}
            optional
          />

          <SelectField
            id="adoptionStatus"
            name="adoptionStatus"
            label="Adoption status"
            value={values.adoptionStatus}
            onChange={handleChange}
            options={STATUS_OPTIONS}
          />

          <TextAreaField
            id="personality"
            name="personality"
            label="Personality"
            value={values.personality}
            onChange={handleChange}
            placeholder="e.g. Playful, gentle with kids, loves long walks"
            error={errors.personality}
            optional
            wide
          />

          <TextAreaField
            id="description"
            name="description"
            label="Description"
            value={values.description}
            onChange={handleChange}
            placeholder="Their story, special needs, and anything adopters should know"
            error={errors.description}
            optional
            wide
          />
        </div>

        {notice && (
          <div className={`notice notice--${notice.type}`} role="status">
            {notice.message}
          </div>
        )}

        <div className="form-actions">
          <button type="submit" className="btn btn--dark" disabled={saving}>
            {saving ? "Saving..." : isEdit ? "Save changes" : "Save animal"}
          </button>
          <Link to="/admin/animals" className="btn btn--ghost">
            Cancel
          </Link>
        </div>
      </form>
    </section>
  );
}

export function AdminApplications() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  const loadApplications = useCallback(async () => {
    try {
      const data = await fetchApplications();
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

  const counts = useMemo(() => {
    const result = { "": applications.length };
    APPLICATION_STATUSES.forEach((status) => {
      result[status] = 0;
    });
    applications.forEach((application) => {
      result[application.status] += 1;
    });
    return result;
  }, [applications]);

  const visibleApplications = useMemo(() => {
    const term = search.trim().toLowerCase();

    return applications.filter((application) => {
      const matchesStatus = !statusFilter || application.status === statusFilter;
      const matchesSearch =
        !term ||
        [application.adopterName, application.adopterEmail, application.animalName].some((value) =>
          (value || "").toLowerCase().includes(term)
        );

      return matchesStatus && matchesSearch;
    });
  }, [applications, statusFilter, search]);

  const tabs = [["", "All"], ...APPLICATION_STATUSES.map((status) => [status, status])];

  return (
    <section className="page-section">
      <h1 className="page-title">Applications</h1>
      <p className="page-subtitle">Review adoption applications and follow them through to adoption.</p>

      {loading && <p className="status-text">Loading applications...</p>}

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
            When adopters apply for an animal, their applications will appear here and you'll get a
            notification.
          </p>
        </div>
      )}

      {!loading && !error && applications.length > 0 && (
        <>
          <div className="panel app-search">
            <div className="field">
              <label htmlFor="application-search">Search</label>
              <input
                id="application-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Adopter name, email, or animal"
              />
            </div>
          </div>

          <div className="status-tabs" role="group" aria-label="Filter by status">
            {tabs.map(([value, label]) => (
              <button
                key={label}
                type="button"
                className={`status-tab ${statusFilter === value ? "is-active" : ""}`}
                aria-pressed={statusFilter === value}
                onClick={() => setStatusFilter(value)}
              >
                {label}
                <span className="status-tab__count">{counts[value]}</span>
              </button>
            ))}
          </div>

          {visibleApplications.length === 0 ? (
            <p className="status-text">No applications match your filters.</p>
          ) : (
            <ul className="app-list">
              {visibleApplications.map((application) => {
                const label = application.adoptionDate ? "Adopted" : application.status;

                return (
                  <li key={application.id}>
                    <Link to={`/admin/applications/${application.id}`} className="app-row">
                      <span className="app-row__thumb">
                        {application.primaryPhoto ? (
                          <img src={photoUrl(application.primaryPhoto)} alt="" />
                        ) : (
                          <PawIcon className="photo-empty__icon" />
                        )}
                      </span>

                      <span className="app-row__main">
                        <span className="app-row__animal">{application.animalName}</span>
                        <span className="app-row__adopter">
                          {application.adopterName} · {application.adopterEmail}
                        </span>
                      </span>

                      <span className="app-row__date">{formatDateTime(application.applicationDate)}</span>

                      <span className={`badge badge--${applicationStatusClass(label)}`}>{label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

export function AdminApplicationDetail() {
  const { id } = useParams();
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [dialogError, setDialogError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await fetchApplication(id);
      setApplication(data.application);
      setLoadError("");
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const closeDialog = () => {
    setDialog(null);
    setDialogError("");
  };

  const handleStartReview = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const data = await startReview(id);
      await load();
      setNotice({ type: "success", message: data.message });
    } catch (err) {
      setNotice({ type: "error", message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleDialogSubmit = async (values) => {
    setBusy(true);
    setDialogError("");
    try {
      let data;
      if (dialog === "approve") {
        data = await approveApplication(id, values.comments);
      } else if (dialog === "reject") {
        data = await rejectApplication(id, values.comments);
      } else {
        data = await completeAdoption(id, {
          adoptionDate: values.adoptionDate,
          notes: values.comments,
        });
      }

      setDialog(null);
      await load();
      setNotice({ type: "success", message: data.message });
    } catch (err) {
      setDialogError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <section className="page-section">
        <p className="status-text">Loading application...</p>
      </section>
    );
  }

  if (loadError || !application) {
    return (
      <section className="page-section">
        <div className="notice notice--error" role="alert">
          {loadError || "Application not found."}
        </div>
        <p className="status-text">
          <Link to="/admin/applications" className="link-button">
            Back to applications
          </Link>
        </p>
      </section>
    );
  }

  const status = application.status;
  const adoption = application.adoption;
  const canStart = status === "Submitted";
  const canDecide = OPEN_APPLICATION_STATUSES.includes(status);
  const canComplete = status === "Approved" && !adoption;
  const statusLabel = adoption ? "Adopted" : status;

  let hint = "";
  if (status === "Submitted") {
    hint =
      "New application. Start the review to let the adopter know it's being looked at, or approve or reject it directly.";
  } else if (status === "Under Review") {
    hint = "Read the adopter's answers, then approve or reject the application.";
  } else if (canComplete) {
    hint = `${application.animalName} is marked Pending. When the adopter takes the animal home, complete the adoption. You can still reject if things fall through.`;
  } else if (status === "Rejected") {
    hint = "This application was rejected. No further action is needed.";
  } else if (status === "Withdrawn") {
    hint = "The adopter withdrew this application. No further action is needed.";
  }

  return (
    <section className="page-section">
      <Link to="/admin/applications" className="link-button">
        ← Back to applications
      </Link>

      <div className="page-header app-header">
        <div>
          <h1 className="page-title">Application for {application.animalName}</h1>
          <p className="page-subtitle">
            Submitted by {application.adopterName} on {formatDateTime(application.applicationDate)}
          </p>
        </div>
        <span className={`badge badge--large badge--${applicationStatusClass(statusLabel)}`}>
          {statusLabel}
        </span>
      </div>

      {notice && (
        <div className={`notice notice--${notice.type} flash`} role="status">
          {notice.message}
        </div>
      )}

      <div className="app-detail">
        <div className="app-detail__main">
          <section className="panel app-answer">
            <h2 className="panel__title">Adopter's answers</h2>
            <h3>Why do they want to adopt?</h3>
            <p>{application.reasonForAdoption}</p>
            <h3>Living environment</h3>
            <p>{application.livingEnvironment}</p>
            <h3>Experience with pets</h3>
            <p>{application.experienceWithPets}</p>
          </section>

          <section className="panel">
            <h2 className="panel__title">Review history</h2>

            {application.reviews.length === 0 ? (
              <p className="panel__hint">No review activity yet.</p>
            ) : (
              <ul className="review-list">
                {application.reviews.map((review) => (
                  <li key={review.id} className="review-item">
                    <div className="review-item__top">
                      <span className={`badge badge--${REVIEW_BADGES[review.decision]}`}>
                        {REVIEW_LABELS[review.decision]}
                      </span>
                      <span className="review-item__meta">
                        {review.reviewerName || "Staff"} · {formatDateTime(review.reviewDate)}
                      </span>
                    </div>
                    {review.comments && <p className="review-item__comments">{review.comments}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="app-detail__side">
          <section className="panel">
            <h2 className="panel__title">Actions</h2>

            {hint && <p className="app-hint">{hint}</p>}

            {adoption && (
              <div className="detail__note">
                Adoption completed on {formatDay(adoption.adoptionDate)}
                {adoption.processedByName ? ` by ${adoption.processedByName}` : ""}.
                {adoption.notes ? ` Notes: ${adoption.notes}` : ""}
              </div>
            )}

            {!adoption && (canDecide || canComplete) && (
              <div className="app-actions">
                {canStart && (
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={handleStartReview}
                    disabled={busy}
                  >
                    {busy ? "Working..." : "Start review"}
                  </button>
                )}
                {canDecide && (
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => setDialog("approve")}
                    disabled={busy}
                  >
                    Approve
                  </button>
                )}
                {canComplete && (
                  <button
                    type="button"
                    className="btn btn--dark"
                    onClick={() => setDialog("complete")}
                    disabled={busy}
                  >
                    Complete adoption
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--danger"
                  onClick={() => setDialog("reject")}
                  disabled={busy}
                >
                  Reject
                </button>
              </div>
            )}
          </section>

          <section className="panel">
            <h2 className="panel__title">Animal</h2>
            <div className="side-animal">
              <div className="side-animal__photo">
                {application.primaryPhoto ? (
                  <img
                    src={photoUrl(application.primaryPhoto)}
                    alt={`Photo of ${application.animalName}`}
                  />
                ) : (
                  <PawIcon className="photo-empty__icon" />
                )}
              </div>
              <div>
                <h3 className="animal-card__name">{application.animalName}</h3>
                <p className="animal-card__meta">
                  {[application.species, application.breed].filter(Boolean).join(" · ")}
                </p>
                <p className="animal-card__meta">
                  {[application.gender, application.age].filter(Boolean).join(" · ")}
                </p>
                <span className={`badge badge--${application.animalStatus.toLowerCase()}`}>
                  {application.animalStatus}
                </span>
              </div>
            </div>
            <p className="app-hint">
              <Link to={`/admin/animals/${application.animalId}/edit`} className="link-button">
                Open animal profile
              </Link>
            </p>
          </section>

          <section className="panel">
            <h2 className="panel__title">Adopter</h2>
            <dl className="fact-list">
              <div className="fact-list__row">
                <dt>Name</dt>
                <dd>{application.adopterName}</dd>
              </div>
              <div className="fact-list__row">
                <dt>Email</dt>
                <dd>
                  <a href={`mailto:${application.adopterEmail}`}>{application.adopterEmail}</a>
                </dd>
              </div>
              <div className="fact-list__row">
                <dt>Phone</dt>
                <dd>
                  {application.adopterPhone ? (
                    <a href={`tel:${application.adopterPhone}`}>{application.adopterPhone}</a>
                  ) : (
                    "Not provided"
                  )}
                </dd>
              </div>
              <div className="fact-list__row">
                <dt>Address</dt>
                <dd>{application.adopterAddress || "Not provided"}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>

      {dialog && (
        <ReviewDialog
          key={dialog}
          kind={dialog}
          application={application}
          busy={busy}
          error={dialogError}
          onSubmit={handleDialogSubmit}
          onCancel={closeDialog}
        />
      )}
    </section>
  );
}