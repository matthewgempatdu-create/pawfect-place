import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { PawIcon } from "../components/iconsComponent";
import TextField from "../components/textFieldComponent";
import TextAreaField from "../components/textAreaComponent";
import { fetchAnimals } from "../services/animalService";
import { photoUrl } from "../services/apiService";
import { todayString } from "../services/animalFormService";
import {
  RECORD_TYPES,
  EMPTY_RECORD,
  validateMedicalRecord,
  fetchMedicalRecords,
  fetchMedicalRecord,
  fetchCheckups,
  createMedicalRecord,
  updateMedicalRecord,
  removeMedicalRecord,
} from "../services/adminMedicalService";

const CHECKUPS_PREVIEW = 6;
const SOON_DAYS = 14;

function formatDay(value) {
  if (!value) return "";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function dueLabel(days) {
  if (days < 0) {
    const overdue = Math.abs(days);
    return `Overdue by ${overdue} day${overdue === 1 ? "" : "s"}`;
  }
  if (days === 0) return " Due today";
  if (days === 1) return " Due tomorrow";
  return `In ${days} days`;
}

function dueTone(days) {
  if (days < 0) return "overdue";
  if (days <= SOON_DAYS) return "soon";
  return "scheduled";
}

function DeleteDialog({ title, message, busy, error, onConfirm, onCancel }) {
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
        aria-labelledby="record-dialog-title"
        aria-describedby="record-dialog-message"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="record-dialog-title" className="dialog__title">
          {title}
        </h2>
        <p id="record-dialog-message" className="dialog__text">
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
            {busy ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminMedicalRecords() {
  const location = useLocation();
  const navigate = useNavigate();
  const [flash] = useState(location.state?.notice || "");
  const [records, setRecords] = useState([]);
  const [checkups, setCheckups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [animalFilter, setAnimalFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [showAllCheckups, setShowAllCheckups] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    if (location.state?.notice) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  const load = useCallback(async () => {
    try {
      const [recordsData, checkupsData] = await Promise.all([
        fetchMedicalRecords(),
        fetchCheckups(),
      ]);
      setRecords(recordsData.records);
      setCheckups(checkupsData.checkups);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const overdueCount = checkups.filter((checkup) => checkup.daysUntil < 0).length;
  const soonCount = checkups.filter(
    (checkup) => checkup.daysUntil >= 0 && checkup.daysUntil <= SOON_DAYS
  ).length;

  const animalOptions = useMemo(() => {
    const unique = new Map();
    records.forEach((record) => unique.set(String(record.animalId), record.animalName));
    return [...unique.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [records]);

  const typeOptions = useMemo(
    () => [...new Set(records.map((record) => record.recordType))].sort(),
    [records]
  );

  const visibleRecords = useMemo(() => {
    const term = search.trim().toLowerCase();

    return records.filter((record) => {
      const matchesAnimal = !animalFilter || String(record.animalId) === animalFilter;
      const matchesType = !typeFilter || record.recordType === typeFilter;
      const matchesSearch =
        !term ||
        [record.animalName, record.recordType, record.description].some((value) =>
          (value || "").toLowerCase().includes(term)
        );

      return matchesAnimal && matchesType && matchesSearch;
    });
  }, [records, search, animalFilter, typeFilter]);

  const shownCheckups = showAllCheckups ? checkups : checkups.slice(0, CHECKUPS_PREVIEW);

  const cancelDelete = () => {
    setToDelete(null);
    setDeleteError("");
  };

  const confirmDelete = async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      await removeMedicalRecord(toDelete.id);
      setToDelete(null);
      await load();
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
          <h1 className="page-title">Medical Records</h1>
          <p className="page-subtitle">
            Keep track of treatments, vaccinations, and upcoming checkups for every animal.
          </p>
        </div>
        <Link to="/admin/medical-records/new" className="btn btn--primary">
          Add record
        </Link>
      </div>

      {flash && (
        <div className="notice notice--success flash" role="status">
          {flash}
        </div>
      )}

      {loading && <p className="status-text">Loading medical records...</p>}

      {!loading && error && (
        <div className="notice notice--error" role="alert">
          {error}{" "}
          <button type="button" className="link-button" onClick={load}>
            Try again
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          <div className="stat-grid">
            <div className={`stat-card ${overdueCount > 0 ? "stat-card--alert" : ""}`}>
              <span className="stat-card__value">{overdueCount}</span>
              <span className="stat-card__label"> Overdue checkups</span>
            </div>
            <div className="stat-card">
              <span className="stat-card__value">{soonCount}</span>
              <span className="stat-card__label"> Due in the next {SOON_DAYS} days</span>
            </div>
            <div className="stat-card">
              <span className="stat-card__value">{records.length}</span>
              <span className="stat-card__label"> Total records</span>
            </div>
          </div>

          <section className="panel">
            <h2 className="panel__title"> Upcoming checkups</h2>

            {checkups.length === 0 ? (
              <p className="panel__hint">
                No checkups are scheduled. When you log a record, set a next checkup date to add
                that animal here.
              </p>
            ) : (
              <>
                <ul className="checkup-list">
                  {shownCheckups.map((checkup) => (
                    <li key={checkup.animalId} className="checkup-row">
                      <span className="checkup-row__thumb">
                        {checkup.primaryPhoto ? (
                          <img src={photoUrl(checkup.primaryPhoto)} alt="" />
                        ) : (
                          <PawIcon className="photo-empty__icon" />
                        )}
                      </span>

                      <span className="checkup-row__main">
                        <span className="checkup-row__animal">{checkup.animalName}</span>
                        <span className="checkup-row__date">{formatDay(checkup.dueDate)}</span>
                      </span>

                      <span className={`badge badge--due-${dueTone(checkup.daysUntil)}`}>
                        {dueLabel(checkup.daysUntil)}
                      </span>

                      <Link
                        to={`/admin/medical-records/new?animal=${checkup.animalId}&type=Checkup`}
                        className="btn btn--ghost btn--small"
                      >
                        Log checkup
                      </Link>
                    </li>
                  ))}
                </ul>

                {checkups.length > CHECKUPS_PREVIEW && (
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => setShowAllCheckups((prev) => !prev)}
                  >
                    {showAllCheckups ? "Show fewer" : `Show all ${checkups.length} checkups`}
                  </button>
                )}
              </>
            )}
          </section>

          <h2 className="section-title">All records</h2>

          {records.length === 0 ? (
            <div className="empty-state">
              <PawIcon className="empty-state__icon" />
              <h2 className="empty-state__title">No medical records yet</h2>
              <p className="empty-state__text">
                Log a vaccination, treatment, or checkup to start building each animal's health
                history.
              </p>
              <Link to="/admin/medical-records/new" className="btn btn--primary">
                Add the first record
              </Link>
            </div>
          ) : (
            <>
              <div className="panel toolbar">
                <div className="field">
                  <label htmlFor="record-search">Search</label>
                  <input
                    id="record-search"
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Animal, type, or notes"
                  />
                </div>

                <div className="field">
                  <label htmlFor="record-animal">Animal</label>
                  <select
                    id="record-animal"
                    value={animalFilter}
                    onChange={(event) => setAnimalFilter(event.target.value)}
                  >
                    <option value="">All animals</option>
                    {animalOptions.map(([value, name]) => (
                      <option key={value} value={value}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="record-type">Type</label>
                  <select
                    id="record-type"
                    value={typeFilter}
                    onChange={(event) => setTypeFilter(event.target.value)}
                  >
                    <option value="">All types</option>
                    {typeOptions.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {visibleRecords.length === 0 ? (
                <p className="status-text">No records match your filters.</p>
              ) : (
                <ul className="record-list">
                  {visibleRecords.map((record) => (
                    <li key={record.id} className="panel record-card">
                      <div className="record-card__date">{formatDay(record.treatmentDate)}</div>

                      <div className="record-card__body">
                        <div className="record-card__top">
                          <Link
                            to={`/admin/animals/${record.animalId}/edit`}
                            className="record-card__animal"
                          >
                            {record.animalName}
                          </Link>
                          <span className="badge badge--record">{record.recordType}</span>
                        </div>

                        {record.description && (
                          <p className="record-card__text">{record.description}</p>
                        )}

                        <p className="record-card__meta">
                          {record.nextCheckup
                            ? `Next checkup: ${formatDay(record.nextCheckup)} · `
                            : ""}
                          Recorded by {record.recordedByName || "staff"}
                        </p>
                      </div>

                      <div className="record-card__actions">
                        <Link
                          to={`/admin/medical-records/${record.id}/edit`}
                          className="btn btn--ghost btn--small"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          className="btn btn--danger btn--small"
                          onClick={() => setToDelete(record)}
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </>
      )}

      {toDelete && (
        <DeleteDialog
          title="Delete this record?"
          message={`This permanently removes the ${toDelete.recordType} record for ${toDelete.animalName}. This can't be undone.`}
          busy={deleting}
          error={deleteError}
          onConfirm={confirmDelete}
          onCancel={cancelDelete}
        />
      )}
    </section>
  );
}

export function AdminMedicalRecordForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [animals, setAnimals] = useState([]);
  const [values, setValues] = useState(() => ({
    ...EMPTY_RECORD,
    animalId: searchParams.get("animal") || "",
    recordType: (searchParams.get("type") || "").slice(0, 100),
    treatmentDate: todayString(),
  }));
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        const animalsData = await fetchAnimals();
        if (!active) return;
        setAnimals(animalsData.animals);

        if (isEdit) {
          const data = await fetchMedicalRecord(id);
          if (!active) return;
          const record = data.record;
          setValues({
            animalId: String(record.animalId),
            recordType: record.recordType,
            treatmentDate: record.treatmentDate,
            nextCheckup: record.nextCheckup || "",
            description: record.description || "",
          });
        }

        setLoadError("");
      } catch (err) {
        if (active) setLoadError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    init();

    return () => {
      active = false;
    };
  }, [id, isEdit]);

  const sortedAnimals = useMemo(
    () => [...animals].sort((a, b) => a.name.localeCompare(b.name)),
    [animals]
  );

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setNotice(null);

    const validationErrors = validateMedicalRecord(values);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSaving(true);
    try {
      if (isEdit) {
        await updateMedicalRecord(id, values);
      } else {
        await createMedicalRecord(values);
      }

      const animal = animals.find((item) => String(item.id) === String(values.animalId));
      const name = animal ? animal.name : "the animal";

      navigate("/admin/medical-records", {
        state: {
          notice: isEdit ? "Medical record updated." : `Medical record added for ${name}.`,
        },
      });
    } catch (err) {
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

  if (loadError) {
    return (
      <section className="page-section">
        <div className="notice notice--error" role="alert">
          {loadError}
        </div>
        <p className="status-text">
          <Link to="/admin/medical-records" className="link-button">
            Back to medical records
          </Link>
        </p>
      </section>
    );
  }

  if (animals.length === 0) {
    return (
      <section className="page-section">
        <div className="empty-state">
          <PawIcon className="empty-state__icon" />
          <h2 className="empty-state__title">Add an animal first</h2>
          <p className="empty-state__text">
            Medical records belong to an animal, so add at least one animal before logging a
            record.
          </p>
          <Link to="/admin/animals/new" className="btn btn--primary">
            Add animal
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="page-section">
      <div className="page-header">
        <div>
          <h1 className="page-title">{isEdit ? "Edit medical record" : "Add medical record"}</h1>
          <p className="page-subtitle">
            Log a treatment, vaccination, or checkup. Set a next checkup date to add the animal to
            the upcoming checkups list.
          </p>
        </div>
        <Link to="/admin/medical-records" className="btn btn--ghost">
          Back to records
        </Link>
      </div>

      <form className="panel" onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="animalId">Animal</label>
            <select
              id="animalId"
              name="animalId"
              value={values.animalId}
              onChange={handleChange}
              className={errors.animalId ? "has-error" : ""}
              aria-invalid={Boolean(errors.animalId)}
              aria-describedby={errors.animalId ? "animalId-error" : undefined}
            >
              <option value="">Choose an animal</option>
              {sortedAnimals.map((animal) => (
                <option key={animal.id} value={String(animal.id)}>
                  {animal.name} ({animal.species})
                </option>
              ))}
            </select>
            {errors.animalId && (
              <p className="field__error" id="animalId-error" role="alert">
                {errors.animalId}
              </p>
            )}
          </div>

          <TextField
            id="recordType"
            name="recordType"
            label="Record type"
            value={values.recordType}
            onChange={handleChange}
            placeholder="e.g. Vaccination, Checkup"
            error={errors.recordType}
            list="record-type-options"
            autoComplete="off"
          />

          <datalist id="record-type-options">
            {RECORD_TYPES.map((type) => (
              <option key={type} value={type} />
            ))}
          </datalist>

          <TextField
            id="treatmentDate"
            name="treatmentDate"
            label="Treatment date"
            type="date"
            max={todayString()}
            value={values.treatmentDate}
            onChange={handleChange}
            error={errors.treatmentDate}
          />

          <TextField
            id="nextCheckup"
            name="nextCheckup"
            label="Next checkup"
            type="date"
            min={values.treatmentDate || undefined}
            value={values.nextCheckup}
            onChange={handleChange}
            error={errors.nextCheckup}
            optional
          />

          <TextAreaField
            id="description"
            name="description"
            label="Notes"
            value={values.description}
            onChange={handleChange}
            placeholder="Medication given, dosage, vet's name, observations, and anything staff should know"
            error={errors.description}
            optional
            wide
          />
        </div>

        {notice && (
          <div className={`notice notice--${notice.type}`} role="alert">
            {notice.message}
          </div>
        )}

        <div className="form-actions">
          <button type="submit" className="btn btn--dark" disabled={saving}>
            {saving ? "Saving..." : isEdit ? "Save changes" : "Save record"}
          </button>
          <Link to="/admin/medical-records" className="btn btn--ghost">
            Cancel
          </Link>
        </div>
      </form>
    </section>
  );
}