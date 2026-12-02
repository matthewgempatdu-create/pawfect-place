import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PawIcon } from "../components/iconsComponent";
import { apiRequest, photoUrl } from "../services/apiService";
import { getSession } from "../services/sessionService";

const SOON_DAYS = 14;

const CONTACT = {
  address: "Your shelter address here, City, Philippines",
  phone: "09XX-XXXX-XXX",
  facebook: { label: "facebook.com/your-page", url: "https://www.facebook.com/" },
  instagram: { label: "@your_handle", url: "https://www.instagram.com/" },
};

const STATUS_BARS = [
  ["available", "Available"],
  ["pending", "Pending"],
  ["adopted", "Adopted"],
  ["unavailable", "Unavailable"],
];

function StrokeIcon({ children }) {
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
    <StrokeIcon>
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </StrokeIcon>
  );
}

function PhoneIcon() {
  return (
    <StrokeIcon>
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </StrokeIcon>
  );
}

function FacebookIcon() {
  return (
    <StrokeIcon>
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </StrokeIcon>
  );
}

function InstagramIcon() {
  return (
    <StrokeIcon>
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </StrokeIcon>
  );
}

function ContactInfo() {
  return (
    <section className="panel contact-panel" aria-labelledby="contact-title">
      <h2 id="contact-title" className="panel__title">
        Contact info
      </h2>

      <div className="contact-grid">
        <ul className="contact-list">
          <li className="contact-item">
            <span className="contact-item__icon">
              <PinIcon />
            </span>
            <span className="contact-item__text">
              <span className="contact-item__label">Address</span>
              <span className="contact-item__value">{CONTACT.address}</span>
            </span>
          </li>

          <li className="contact-item">
            <span className="contact-item__icon">
              <PhoneIcon />
            </span>
            <span className="contact-item__text">
              <span className="contact-item__label">Contact Number</span>
              <span className="contact-item__value">{CONTACT.phone}</span>
            </span>
          </li>
        </ul>

        <ul className="contact-list">
          <li className="contact-item">
            <span className="contact-item__icon">
              <FacebookIcon />
            </span>
            <span className="contact-item__text">
              <span className="contact-item__label">Facebook</span>
              <span className="contact-item__value">
                <a href={CONTACT.facebook.url} target="_blank" rel="noopener noreferrer">
                  {CONTACT.facebook.label}
                </a>
              </span>
            </span>
          </li>

          <li className="contact-item">
            <span className="contact-item__icon">
              <InstagramIcon />
            </span>
            <span className="contact-item__text">
              <span className="contact-item__label">Instagram</span>
              <span className="contact-item__value">
                <a href={CONTACT.instagram.url} target="_blank" rel="noopener noreferrer">
                  {CONTACT.instagram.label}
                </a>
              </span>
            </span>
          </li>
        </ul>
      </div>
    </section>
  );
}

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

      <ContactInfo />
    </section>
  );
}