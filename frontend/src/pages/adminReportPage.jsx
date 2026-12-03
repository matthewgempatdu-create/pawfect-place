import { useEffect, useState } from "react";
import { todayString } from "../services/animalFormService";
import {
  PERIOD_OPTIONS,
  validateCustomRange,
  fetchReport,
  buildReportCsv,
  downloadCsv,
} from "../services/adminReportService";

const APPLICATION_STATUSES = [
  ["submitted", "Submitted", "submitted"],
  ["underReview", "Under Review", "under-review"],
  ["approved", "Approved", "approved"],
  ["rejected", "Rejected", "rejected"],
  ["withdrawn", "Withdrawn", "withdrawn"],
];

const LIST_LIMIT = 500;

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

function StatCard({ value, label, hint }) {
  return (
    <div className="stat-card">
      <span className="stat-card__value">{value}</span>
      <span className="stat-card__label">{label}</span>
      {hint && <span className="stat-card__hint">{hint}</span>}
    </div>
  );
}

function ReportSection({ title, scope, scopeText, children }) {
  return (
    <section className="panel report-section">
      <div className="panel__head report-section__head">
        <h2 className="panel__title">{title}</h2>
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
            <span>{item.label}</span>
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
        <strong>{range.label}:</strong> {rangeText}
        <span className="report-range__generated"> · Generated {formatGenerated(data.generatedAt)}</span>
        {loading && <span className="no-print"> · Updating...</span>}
      </p>

      <div className={loading ? "report-body is-loading" : "report-body"}>
        <ReportSection title="Adoption Reports" scope="period" scopeText="Selected period">
          <div className="stat-grid stat-grid--two">
            <StatCard
              value={adoptions.allTime}
              label="Total completed adoptions"
              hint="All time"
            />
            <StatCard
              value={adoptions.inPeriod}
              label="Adoptions in this period"
              hint={rangeText}
            />
          </div>

          {adoptions.list.length === 0 ? (
            <p className="attention-clear">No adoptions were completed in this period.</p>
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
          scope="period"
          scopeText="Selected period"
        >
          <p className="panel__hint">
            Applications submitted in this period, grouped by their current status.
          </p>

          <div className="stat-grid">
            <StatCard
              value={applications.total}
              label="Total applications"
              hint={`${applications.allTime} all time`}
            />
            <StatCard value={applications.submitted} label="Submitted" />
            <StatCard value={applications.underReview} label="Under Review" />
            <StatCard value={applications.approved} label="Approved" />
            <StatCard value={applications.rejected} label="Rejected" />
            <StatCard value={applications.withdrawn} label="Withdrawn" />
          </div>

          <h3 className="report-subtitle">Application status distribution</h3>
          {applications.total === 0 ? (
            <p className="attention-clear">No applications were submitted in this period.</p>
          ) : (
            <BarList items={applicationItems} total={applications.total} />
          )}
        </ReportSection>

        <ReportSection
          title="Animal Inventory Reports"
          scope="current"
          scopeText="Current totals"
        >
          <p className="panel__hint">
            Inventory totals show the shelter as it is today and do not change with the period
            filter. Only the last card follows the selected period.
          </p>

          <div className="stat-grid">
            <StatCard value={current.total} label="Total registered animals" hint="As of today" />
            <StatCard value={current.available} label="Available" hint="As of today" />
            <StatCard value={current.pending} label="Pending" hint="As of today" />
            <StatCard value={current.adopted} label="Adopted" hint="As of today" />
            <StatCard value={current.unavailable} label="Unavailable" hint="As of today" />
            <StatCard
              value={inventory.registeredInPeriod}
              label="Newly registered"
              hint="In selected period"
            />
          </div>

          <h3 className="report-subtitle">Distribution by species</h3>
          {speciesItems.length === 0 ? (
            <p className="attention-clear">No animals are registered yet.</p>
          ) : (
            <BarList items={speciesItems} total={current.total} />
          )}
        </ReportSection>

        <ReportSection title="Medical Reports" scope="period" scopeText="Selected period">
          <div className="stat-grid stat-grid--four">
            <StatCard
              value={medical.total}
              label="Medical records"
              hint={`${medical.allTime} all time`}
            />
            <StatCard value={medical.vaccinations} label="Vaccinations" />
            <StatCard value={medical.checkups} label="Checkups" />
            <StatCard value={medical.treatments} label="Other treatments" />
          </div>

          <h3 className="report-subtitle">Recent medical checkups</h3>
          {recentCheckups.length === 0 ? (
            <p className="attention-clear">No checkups were recorded in this period.</p>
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
                      <td>{item.recordType}</td>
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
            <p className="attention-clear">No treatments or vaccinations were recorded in this period.</p>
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
                      <td>{item.recordType}</td>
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