import { useEffect, useState } from "react";
import { PawIcon, ClipboardIcon, MedicalIcon } from "../components/iconsComponent";
import { todayString } from "../services/animalFormService";
import {
  PERIOD_OPTIONS,
  validateCustomRange,
  fetchReport,
  buildReportCsv,
  downloadCsv,
} from "../services/adminReportService";

const APPLICATION_STATUSES = [
  ["submitted", "Submitted", "submitted", "blue"],
  ["underReview", "Under Review", "under-review", "yellow"],
  ["approved", "Approved", "approved", "dark"],
  ["rejected", "Rejected", "rejected", "red"],
  ["withdrawn", "Withdrawn", "withdrawn", "clay"],
];

const LIST_LIMIT = 500;

function HeartIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function formatDay(value) {
  if (!value) return "";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatGenerated(value) {
  if (!value) return "";
  return new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function percent(count, total) {
  return total ? Math.round((count / total) * 100) : 0;
}

function StatCard({ value, label, hint, tone = "blue" }) {
  return (
    <div className={`stat-card report-stat report-stat--${tone}`}>
      <span className="stat-card__value">{value}</span>
      <span className="stat-card__label">{label}</span>
      {hint && <span className="stat-card__hint">{hint}</span>}
    </div>
  );
}

function ReportSection({ title, description, icon: Icon, kind, scope, scopeText, children }) {
  return (
    <section className="panel report-section">
      <div className="report-section__head">
        <div className="report-section__title-wrap">
          <span className={`report-section__icon report-section__icon--${kind}`}>
            <Icon />
          </span>
          <div>
            <h2 className="report-section__title">{title}</h2>
            {description && <p className="report-section__desc">{description}</p>}
          </div>
        </div>
        <span className={`report-scope report-scope--${scope}`}>{scopeText}</span>
      </div>
      {children}
    </section>
  );
}

function BarList({ items, total }) {
  return (
    <ul className="status-bars">
      {items.map((item) => (
        <li key={item.key} className="status-bar">
          <div className="status-bar__top">
            <span className="report-bar-label">
              <span className={`report-dot status-bar__fill--${item.tone}`} />
              {item.label}
            </span>
            <strong>
              {item.count} ({percent(item.count, total)}%)
            </strong>
          </div>
          <div className="status-bar__track">
            <div
              className={`status-bar__fill status-bar__fill--${item.tone}`}
              style={{ width: `${percent(item.count, total)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function AdminReports() {
  const [period, setPeriod] = useState("month");
  const [customStart, setCustomStart] = useState(todayString());
  const [customEnd, setCustomEnd] = useState(todayString());
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ key: "", data: null, error: "" });

  const rangeError = period === "custom" ? validateCustomRange(customStart, customEnd) : "";
  const requestKey = `${period}|${period === "custom" ? `${customStart}|${customEnd}` : ""}|${attempt}`;

  // Lets the print styles show the report instead of the hidden app root
  useEffect(() => {
    document.body.classList.add("printing-report");
    return () => document.body.classList.remove("printing-report");
  }, []);

  useEffect(() => {
    if (rangeError) return undefined;

    let active = true;

    fetchReport({ period, start: customStart, end: customEnd })
      .then((data) => {
        if (active) setResult({ key: requestKey, data, error: "" });
      })
      .catch((err) => {
        if (active) setResult((prev) => ({ key: requestKey, data: prev.data, error: err.message }));
      });

    return () => {
      active = false;
    };
  }, [period, customStart, customEnd, rangeError, requestKey]);

  const data = result.data;
  const loading = !rangeError && result.key !== requestKey;
  const failed = !rangeError && result.key === requestKey && Boolean(result.error);
  const canExport = Boolean(data) && !loading && !failed && !rangeError;

  const handlePrint = () => window.print();

  const handleExportPdf = () => {
    const previousTitle = document.title;
    document.title = `Pawfect Place Report ${data.period.start} to ${data.period.end}`;
    window.print();
    document.title = previousTitle;
  };

  const handleExportCsv = () => {
    downloadCsv(
      `pawfect-place-report_${data.period.start}_to_${data.period.end}.csv`,
      buildReportCsv(data)
    );
  };

  const header = (
    <div className="page-header">
      <div>
        <h1 className="page-title">Reports</h1>
        <p className="page-subtitle">
          Monitor adoptions, applications, animal inventory, and medical records in one place.
        </p>
      </div>

      <div className="report-actions no-print">
        <button type="button" className="btn btn--ghost" onClick={handleExportPdf} disabled={!canExport}>
          Export PDF
        </button>
        <button type="button" className="btn btn--ghost" onClick={handleExportCsv} disabled={!canExport}>
          Export CSV
        </button>
        <button type="button" className="btn btn--dark" onClick={handlePrint} disabled={!canExport}>
          Print Report
        </button>
      </div>
    </div>
  );

  const filter = (
    <section className="panel report-filter no-print" aria-label="Report period">
      <p className="report-filter__label">Report period</p>

      <div className="status-tabs report-filter__tabs">
        {PERIOD_OPTIONS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={`status-tab ${period === value ? "is-active" : ""}`}
            onClick={() => setPeriod(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {period === "custom" && (
        <div className="report-filter__custom">
          <div className="field">
            <label htmlFor="report-start">Start date</label>
            <input
              id="report-start"
              type="date"
              value={customStart}
              max={customEnd || undefined}
              onChange={(event) => setCustomStart(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="report-end">End date</label>
            <input
              id="report-end"
              type="date"
              value={customEnd}
              min={customStart || undefined}
              onChange={(event) => setCustomEnd(event.target.value)}
            />
          </div>
        </div>
      )}

      {rangeError && (
        <div className="notice notice--error report-filter__error" role="alert">
          {rangeError}
        </div>
      )}
    </section>
  );

  if (failed) {
    return (
      <section className="page-section report-page">
        {header}
        {filter}
        <div className="notice notice--error" role="alert">
          {result.error}{" "}
          <button type="button" className="link-button" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      </section>
    );
  }

  if (!data) {
    return (
      <section className="page-section report-page">
        {header}
        {filter}
        {!rangeError && <p className="status-text">Loading report...</p>}
      </section>
    );
  }

  const { period: range, adoptions, applications, inventory, medical } = data;
  const current = inventory.current;

  const rangeText =
    range.start === range.end
      ? formatDay(range.start)
      : `${formatDay(range.start)} – ${formatDay(range.end)}`;

  const checkupRecords = medical.records.filter((item) => item.category === "Checkup");
  const recentCheckups = checkupRecords.slice(0, 10);
  const treatmentRecords = medical.records.filter((item) => item.category !== "Checkup");

  const applicationItems = APPLICATION_STATUSES.map(([key, label, tone]) => ({
    key,
    label,
    tone,
    count: applications[key],
  }));

  const speciesItems = inventory.bySpecies.map((item) => ({
    key: item.species,
    label: `${item.species} (${item.available} available)`,
    tone: "species",
    count: item.total,
  }));

  return (
    <section className="page-section report-page">
      {header}
      {filter}

      <p className="report-range">
        <span>
          <strong>{range.label}:</strong> {rangeText}
        </span>
        {loading && <span className="no-print">Updating...</span>}
        <span className="report-range__generated">Generated {formatGenerated(data.generatedAt)}</span>
      </p>

      <div className={loading ? "report-body is-loading" : "report-body"}>
        <ReportSection
          title="Adoption Reports"
          description="Completed adoptions and the animals that found a home."
          icon={HeartIcon}
          kind="adoption"
          scope="period"
          scopeText="Selected period"
        >
          <div className="stat-grid stat-grid--two">
            <StatCard
              value={adoptions.allTime}
              label="Total completed adoptions"
              hint="All time"
              tone="dark"
            />
            <StatCard
              value={adoptions.inPeriod}
              label="Adoptions in this period"
              hint={rangeText}
              tone="yellow"
            />
          </div>

          <h3 className="report-subtitle">Adopted animals</h3>
          {adoptions.list.length === 0 ? (
            <p className="report-empty">No adoptions were completed in this period.</p>
          ) : (
            <>
              <div className="report-table-wrap">
                <table className="report-table">
                  <thead>
                    <tr>
                      <th>Animal</th>
                      <th>Species / Breed</th>
                      <th>Adopter</th>
                      <th>Adoption date</th>
                      <th>Processed by</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adoptions.list.map((item) => (
                      <tr key={item.id}>
                        <td>{item.animalName}</td>
                        <td>
                          {item.species}
                          {item.breed ? ` · ${item.breed}` : ""}
                        </td>
                        <td>{item.adopterName}</td>
                        <td>{formatDay(item.adoptionDate)}</td>
                        <td>{item.processedBy || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {adoptions.inPeriod > adoptions.list.length && (
                <p className="report-note">
                  Showing the latest {LIST_LIMIT} of {adoptions.inPeriod} adoptions.
                </p>
              )}
            </>
          )}
        </ReportSection>

        <ReportSection
          title="Application Reports"
          description="Applications submitted in this period, grouped by their current status."
          icon={ClipboardIcon}
          kind="application"
          scope="period"
          scopeText="Selected period"
        >
          <div className="stat-grid">
            <StatCard
              value={applications.total}
              label="Total applications"
              hint={`${applications.allTime} all time`}
              tone="breeze"
            />
            {APPLICATION_STATUSES.map(([key, label, , tone]) => (
              <StatCard key={key} value={applications[key]} label={label} tone={tone} />
            ))}
          </div>

          <h3 className="report-subtitle">Application status distribution</h3>
          {applications.total === 0 ? (
            <p className="report-empty">No applications were submitted in this period.</p>
          ) : (
            <BarList items={applicationItems} total={applications.total} />
          )}
        </ReportSection>

        <ReportSection
          title="Animal Inventory Reports"
          description="The shelter as it is today. These totals do not change with the period filter."
          icon={PawIcon}
          kind="inventory"
          scope="current"
          scopeText="Current totals"
        >
          <div className="stat-grid">
            <StatCard
              value={current.total}
              label="Total registered animals"
              hint="As of today"
              tone="dark"
            />
            <StatCard value={current.available} label="Available" hint="As of today" tone="yellow" />
            <StatCard value={current.pending} label="Pending" hint="As of today" tone="blue" />
            <StatCard value={current.adopted} label="Adopted" hint="As of today" tone="dark" />
            <StatCard
              value={current.unavailable}
              label="Unavailable"
              hint="As of today"
              tone="clay"
            />
            <StatCard
              value={inventory.registeredInPeriod}
              label="Newly registered"
              hint="In selected period"
              tone="breeze"
            />
          </div>

          <h3 className="report-subtitle">Distribution by species</h3>
          {speciesItems.length === 0 ? (
            <p className="report-empty">No animals are registered yet.</p>
          ) : (
            <BarList items={speciesItems} total={current.total} />
          )}
        </ReportSection>

        <ReportSection
          title="Medical Reports"
          description="Checkups, vaccinations, and treatments recorded in this period."
          icon={MedicalIcon}
          kind="medical"
          scope="period"
          scopeText="Selected period"
        >
          <div className="stat-grid stat-grid--four">
            <StatCard
              value={medical.total}
              label="Medical records"
              hint={`${medical.allTime} all time`}
              tone="dark"
            />
            <StatCard value={medical.vaccinations} label="Vaccinations" tone="yellow" />
            <StatCard value={medical.checkups} label="Checkups" tone="blue" />
            <StatCard value={medical.treatments} label="Other treatments" tone="clay" />
          </div>

          <h3 className="report-subtitle">Recent medical checkups</h3>
          {recentCheckups.length === 0 ? (
            <p className="report-empty">No checkups were recorded in this period.</p>
          ) : (
            <div className="report-table-wrap">
              <table className="report-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Animal</th>
                    <th>Type</th>
                    <th>Notes</th>
                    <th>Next checkup</th>
                  </tr>
                </thead>
                <tbody>
                  {recentCheckups.map((item) => (
                    <tr key={item.id}>
                      <td>{formatDay(item.treatmentDate)}</td>
                      <td>{item.animalName}</td>
                      <td>
                        <span className="badge badge--record">{item.recordType}</span>
                      </td>
                      <td className="report-table__notes">{item.description || "—"}</td>
                      <td>{item.nextCheckup ? formatDay(item.nextCheckup) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h3 className="report-subtitle">Treatment and vaccination records</h3>
          {treatmentRecords.length === 0 ? (
            <p className="report-empty">
              No treatments or vaccinations were recorded in this period.
            </p>
          ) : (
            <div className="report-table-wrap">
              <table className="report-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Animal</th>
                    <th>Type</th>
                    <th>Notes</th>
                    <th>Recorded by</th>
                  </tr>
                </thead>
                <tbody>
                  {treatmentRecords.map((item) => (
                    <tr key={item.id}>
                      <td>{formatDay(item.treatmentDate)}</td>
                      <td>{item.animalName}</td>
                      <td>
                        <span className="badge badge--record">{item.recordType}</span>
                      </td>
                      <td className="report-table__notes">{item.description || "—"}</td>
                      <td>{item.recordedBy || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {medical.total > medical.records.length && (
            <p className="report-note">
              Showing the latest {LIST_LIMIT} of {medical.total} records. Counts above include all
              records.
            </p>
          )}
        </ReportSection>
      </div>
    </section>
  );
}