import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import HeroBanner from "../components/heroBannerComponent";
import { PawIcon } from "../components/iconsComponent";
import { apiRequest, photoUrl } from "../services/apiService";
import { getSession } from "../services/sessionService";

const SOON_DAYS = 14;

const STATUS_BARS = [
  ["available", "Available"],
  ["pending", "Pending"],
  ["adopted", "Adopted"],
  ["unavailable", "Unavailable"],
];

function plural(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function statusClass(status) {
  return status.toLowerCase().replace(/\s+/g, "-");
}

function formatShort(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatDay(value) {
  if (!value) return "";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function dueLabel(days) {
  if (days < 0) {
    const overdue = Math.abs(days);
    return `Overdue by ${overdue} day${overdue === 1 ? "" : "s"}`;
  }
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `In ${days} days`;
}

function dueTone(days) {
  if (days < 0) return "overdue";
  if (days <= SOON_DAYS) return "soon";
  return "scheduled";
}

export function AdminDashboard() {
  const session = getSession();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const result = await apiRequest("/admin/dashboard");
      setData(result);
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

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const header = (
    <>
      <HeroBanner />
      <h1 className="page-title">Dashboard</h1>
      <p className="page-subtitle">
        Welcome back, {session?.user.fullName}. Here's what's happening at the shelter. {today}.
      </p>
    </>
  );

  if (loading) {
    return (
      <section className="page-section">
        {header}
        <p className="status-text">Loading your dashboard...</p>
      </section>
    );
  }

  if (error || !data) {
    return (
      <section className="page-section">
        {header}
        <div className="notice notice--error" role="alert">
          {error || "Something went wrong."}{" "}
          <button type="button" className="link-button" onClick={load}>
            Try again
          </button>
        </div>
      </section>
    );
  }

  const { stats, recentApplications, upcomingCheckups } = data;
  const toReview = stats.applications.submitted + stats.applications.underReview;
  const hasAnimals = stats.animals.total > 0;

  const attention = [];

  if (stats.applications.submitted > 0) {
    attention.push({
      key: "new",
      tone: "info",
      text: `${plural(stats.applications.submitted, "new application")} waiting for review`,
      to: "/admin/applications",
    });
  }

  if (stats.applications.awaitingPickup > 0) {
    attention.push({
      key: "pickup",
      tone: "good",
      text: `${plural(stats.applications.awaitingPickup, "approved adoption")} waiting to be completed`,
      to: "/admin/applications",
    });
  }

  if (stats.checkups.overdue > 0) {
    attention.push({
      key: "overdue",
      tone: "alert",
      text: `${plural(stats.checkups.overdue, "overdue checkup")}`,
      to: "/admin/medical-records",
    });
  }

  return (
    <section className="page-section">
      {header}

      <div className="stat-grid stat-grid--four">
        <Link to="/admin/animals" className="stat-card stat-card--link">
          <span className="stat-card__value">{stats.animals.available}</span>
          <span className="stat-card__label">Available animals</span>
          <span className="stat-card__hint">{plural(stats.animals.total, "animal")} in total</span>
        </Link>

        <Link to="/admin/applications" className="stat-card stat-card--link">
          <span className="stat-card__value">{toReview}</span>
          <span className="stat-card__label">Applications to review</span>
          <span className="stat-card__hint">
            {stats.applications.submitted} new · {stats.applications.underReview} under review
          </span>
        </Link>

        <Link to="/admin/animals" className="stat-card stat-card--link">
          <span className="stat-card__value">{stats.animals.adopted}</span>
          <span className="stat-card__label">Adopted animals</span>
          <span className="stat-card__hint">{stats.adoptedThisMonth} this month</span>
        </Link>

        <Link
          to="/admin/medical-records"
          className={`stat-card stat-card--link ${stats.checkups.overdue > 0 ? "stat-card--alert" : ""}`}
        >
          <span className="stat-card__value">{stats.checkups.overdue}</span>
          <span className="stat-card__label">Overdue checkups</span>
          <span className="stat-card__hint">
            {stats.checkups.dueSoon} due in the next {SOON_DAYS} days
          </span>
        </Link>
      </div>

      {!hasAnimals && (
        <div className="empty-state dashboard-empty">
          <PawIcon className="empty-state__icon" />
          <h2 className="empty-state__title">Welcome to Pawfect Place</h2>
          <p className="empty-state__text">
            Add your first rescued animal to get started. Applications, checkups, and adoption
            numbers will appear here as your shelter grows.
          </p>
          <Link to="/admin/animals/new" className="btn btn--primary">
            Add your first animal
          </Link>
        </div>
      )}

      {hasAnimals && (
        <div className="dashboard-grid">
          <div className="dashboard-col">
            <section className="panel">
              <h2 className="panel__title">Needs attention</h2>

              {attention.length === 0 ? (
                <p className="attention-clear">You're all caught up. Nothing needs action right now.</p>
              ) : (
                <ul className="attention-list">
                  {attention.map((item) => (
                    <li key={item.key}>
                      <Link to={item.to} className={`attention-item attention-item--${item.tone}`}>
                        <span className="attention-item__dot" aria-hidden="true" />
                        {item.text}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="panel">
              <div className="panel__head">
                <h2 className="panel__title">Recent applications</h2>
                <Link to="/admin/applications" className="link-button">
                  View all
                </Link>
              </div>

              {recentApplications.length === 0 ? (
                <p className="attention-clear">
                  No applications yet. They'll show up here when adopters apply.
                </p>
              ) : (
                <ul className="mini-list">
                  {recentApplications.map((application) => {
                    const label = application.adopted ? "Adopted" : application.status;

                    return (
                      <li key={application.id}>
                        <Link to={`/admin/applications/${application.id}`} className="mini-row">
                          <span className="mini-row__thumb">
                            {application.primaryPhoto ? (
                              <img src={photoUrl(application.primaryPhoto)} alt="" />
                            ) : (
                              <PawIcon className="photo-empty__icon" />
                            )}
                          </span>

                          <span className="mini-row__main">
                            <span className="mini-row__title">{application.animalName}</span>
                            <span className="mini-row__sub">
                              {application.adopterName} · {formatShort(application.applicationDate)}
                            </span>
                          </span>

                          <span className={`badge badge--${statusClass(label)}`}>{label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <div className="dashboard-col">
            <section className="panel">
              <h2 className="panel__title">Quick actions</h2>
              <div className="quick-actions">
                <Link to="/admin/animals/new" className="btn btn--primary btn--small">
                  Add animal
                </Link>
                <Link to="/admin/medical-records/new" className="btn btn--ghost btn--small">
                  Log medical record
                </Link>
                <Link to="/admin/applications" className="btn btn--ghost btn--small">
                  Review applications
                </Link>
              </div>
            </section>

            <section className="panel">
              <div className="panel__head">
                <h2 className="panel__title">Upcoming checkups</h2>
                <Link to="/admin/medical-records" className="link-button">
                  View all
                </Link>
              </div>

              {upcomingCheckups.length === 0 ? (
                <p className="attention-clear">
                  No checkups scheduled. Set a next checkup date when you log a medical record.
                </p>
              ) : (
                <ul className="mini-list">
                  {upcomingCheckups.map((checkup) => (
                    <li key={checkup.animalId}>
                      <Link to="/admin/medical-records" className="mini-row">
                        <span className="mini-row__thumb">
                          {checkup.primaryPhoto ? (
                            <img src={photoUrl(checkup.primaryPhoto)} alt="" />
                          ) : (
                            <PawIcon className="photo-empty__icon" />
                          )}
                        </span>

                        <span className="mini-row__main">
                          <span className="mini-row__title">{checkup.animalName}</span>
                          <span className="mini-row__sub">{formatDay(checkup.dueDate)}</span>
                        </span>

                        <span className={`badge badge--due-${dueTone(checkup.daysUntil)}`}>
                          {dueLabel(checkup.daysUntil)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="panel">
              <h2 className="panel__title">Animals by status</h2>

              <ul className="status-bars">
                {STATUS_BARS.map(([key, label]) => {
                  const count = stats.animals[key];
                  const percent = Math.round((count / stats.animals.total) * 100);

                  return (
                    <li key={key} className="status-bar">
                      <div className="status-bar__top">
                        <span>{label}</span>
                        <strong>{count}</strong>
                      </div>
                      <div className="status-bar__track">
                        <div
                          className={`status-bar__fill status-bar__fill--${key}`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>

              <p className="status-bars__note">{plural(stats.adopters, "registered adopter")}</p>
            </section>
          </div>
        </div>
      )}
    </section>
  );
}