import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import HeroBanner from "../components/heroBannerComponent";
import { PawIcon } from "../components/iconsComponent";
import { apiRequest, photoUrl } from "../services/apiService";
import { getSession } from "../services/sessionService";

const DOT_TONES = {
  application_submitted: "info",
  application_withdrawn: "muted",
  application_under_review: "info",
  application_approved: "good",
  application_rejected: "alert",
};

function statusClass(status) {
  return status.toLowerCase().replace(/\s+/g, "-");
}

function formatApplied(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function timeAgo(value) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));

  if (seconds < 60) return "Just now";

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;

  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function nextStep(stats) {
  if (stats.awaitingAdoption > 0) {
    return {
      title: "You've been approved!",
      text: "The shelter will contact you using the phone number or email on your account to arrange the adoption. Keep an eye on your updates.",
    };
  }

  if (stats.inProgress > 0) {
    return {
      title: "Your application is being handled",
      text: "We'll let you know here, and in your notifications, as soon as its status changes.",
    };
  }

  if (stats.total === 0) {
    return {
      title: "Ready to meet your match?",
      text: "Browse our rescued animals and apply to adopt one that fits your home.",
      link: { to: "/animals", label: "Browse animals" },
    };
  }

  return {
    title: "Looking for another friend?",
    text: "New animals are added regularly. Take a look at who's waiting for a home.",
    link: { to: "/animals", label: "Browse animals" },
  };
}

export function AdopterDashboard() {
  const session = getSession();
  const firstName = session?.user.fullName?.trim().split(/\s+/)[0] || "there";

  const [displayName, setDisplayName] = useState(firstName);
  const [data, setData] = useState(null);
  const [updates, setUpdates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [dashboard, notifications, profile] = await Promise.allSettled([
        apiRequest("/dashboard"),
        apiRequest("/notifications"),
        apiRequest("/profile"),
      ]);

      if (dashboard.status === "rejected") throw dashboard.reason;

      setData(dashboard.value);

      setUpdates(
        notifications.status === "fulfilled"
          ? notifications.value.notifications.slice(0, 5)
          : []
      );

      if (profile.status === "fulfilled") {
        const profileData = profile.value.profile || profile.value;
        setDisplayName(profileData.nickname?.trim() || firstName);
      } else {
        setDisplayName(firstName);
      }

      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [firstName]);

  useEffect(() => {
    load();
  }, [load]);

  const header = (
    <>
      <HeroBanner />
      <h1 className="page-title">Dashboard</h1>
      <p className="page-subtitle">
        Welcome back, {displayName}! Here's where things stand.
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

  const { stats, recentApplications } = data;
  const step = nextStep(stats);

  return (
    <section className="page-section">
      {header}

      <div className="stat-grid stat-grid--four">
        <Link to="/my-applications" className="stat-card stat-card--link">
          <span className="stat-card__value">{stats.total}</span>
          <span className="stat-card__label">My applications</span>
          <span className="stat-card__hint">All applications you've sent</span>
        </Link>

        <Link to="/my-applications" className="stat-card stat-card--link">
          <span className="stat-card__value">{stats.inProgress}</span>
          <span className="stat-card__label">In progress</span>
          <span className="stat-card__hint">Waiting for the shelter</span>
        </Link>

        <Link to="/my-applications" className="stat-card stat-card--link">
          <span className="stat-card__value">{stats.awaitingAdoption}</span>
          <span className="stat-card__label">Approved</span>
          <span className="stat-card__hint">Waiting to complete the adoption</span>
        </Link>

        <Link to="/my-applications" className="stat-card stat-card--link">
          <span className="stat-card__value">{stats.adopted}</span>
          <span className="stat-card__label">Adopted</span>
          <span className="stat-card__hint">Pets you've taken home</span>
        </Link>
      </div>

      <section className="panel next-step">
        <div>
          <h2 className="panel__title">{step.title}</h2>
          <p className="next-step__text">{step.text}</p>
        </div>
        {step.link && (
          <Link to={step.link.to} className="btn btn--dark">
            {step.link.label}
          </Link>
        )}
      </section>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel__head">
            <h2 className="panel__title">My applications</h2>
            <Link to="/my-applications" className="link-button">
              View all
            </Link>
          </div>

          {recentApplications.length === 0 ? (
            <p className="attention-clear">
              You haven't applied yet. When you do, you can follow each application here.
            </p>
          ) : (
            <ul className="mini-list">
              {recentApplications.map((application) => {
                const label = application.adopted ? "Adopted" : application.status;

                return (
                  <li key={application.id}>
                    <Link to="/my-applications" className="mini-row">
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
                          Applied {formatApplied(application.applicationDate)}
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

        <section className="panel">
          <h2 className="panel__title">Latest updates</h2>

          {updates.length === 0 ? (
            <p className="attention-clear">
              No updates yet. We'll post news about your applications here.
            </p>
          ) : (
            <ul className="update-list">
              {updates.map((update) => (
                <li key={update.id} className={`update-item ${update.isNew ? "is-new" : ""}`}>
                  <span
                    className={`bell__dot bell__dot--${DOT_TONES[update.type] || "info"}`}
                    aria-hidden="true"
                  />
                  <span className="bell__text">
                    <span className="bell__message">{update.message}</span>
                    <span className="bell__time">{timeAgo(update.createdAt)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </section>
  );
}