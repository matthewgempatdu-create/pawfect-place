import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../services/apiService";

const POLL_INTERVAL = 30000;

const DOT_TONES = {
  application_submitted: "info",
  application_withdrawn: "muted",
  application_under_review: "info",
  application_approved: "good",
  application_rejected: "alert",
  message_received: "info",
};

function BellIcon({ className }) {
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
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

function timeAgo(value) {
  const seconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 1000)
  );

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

export default function NotificationBell({
  endpoint,
  linkTo,
  footerLabel,
  itemLinkBase,
  messagesLink,
}) {
  const wrapperRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [highlighted, setHighlighted] = useState(() => new Set());
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiRequest(endpoint);
      setItems(data.notifications);
      setUnreadCount(data.unreadCount);
      setFailed(false);
    } catch (error) {
      setFailed(true);
    } finally {
      setLoaded(true);
    }
  }, [endpoint]);

  useEffect(() => {
    load();

    const timer = setInterval(load, POLL_INTERVAL);

    const handleVisible = () => {
      if (document.visibilityState === "visible") load();
    };

    document.addEventListener("visibilitychange", handleVisible);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisible);
    };
  }, [load]);

  const close = useCallback(() => {
    setOpen(false);
    setHighlighted(new Set());
  }, []);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointer = (event) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target)
      ) {
        close();
      }
    };

    const handleKey = (event) => {
      if (event.key === "Escape") close();
    };

    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open, close]);

  const toggle = () => {
    if (open) {
      close();
      return;
    }

    setHighlighted(
      new Set(items.filter((item) => item.isNew).map((item) => item.id))
    );

    setOpen(true);

    if (unreadCount > 0) {
      apiRequest(`${endpoint}/seen`, { method: "POST" })
        .then(() => setUnreadCount(0))
        .catch(() => { });
    }
  };

  const itemLink = (item) => {
    if (item.type === "message_received" && messagesLink) {
      return messagesLink;
    }

    return itemLinkBase && item.applicationId
      ? `${itemLinkBase}/${item.applicationId}`
      : linkTo;
  };

  return (
    <div className="bell" ref={wrapperRef}>
      <button
        type="button"
        className="bell__button"
        onClick={toggle}
        aria-label={
          unreadCount > 0
            ? `Notifications, ${unreadCount} unread`
            : "Notifications"
        }
        aria-haspopup="true"
        aria-expanded={open}
      >
        <BellIcon className="bell__icon" />

        {unreadCount > 0 && (
          <span className="bell__badge" aria-hidden="true">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section
          className="bell__panel"
          aria-label="Notifications"
        >
          <div className="bell__header">
            <h2 className="bell__title">Notifications</h2>
          </div>

          {failed && items.length === 0 && (
            <p className="bell__empty">
              Couldn't load notifications. Please try again later.
            </p>
          )}

          {!failed && items.length === 0 && (
            <p className="bell__empty">
              {loaded ? "No notifications yet." : "Loading..."}
            </p>
          )}

          {items.length > 0 && (
            <ul className="bell__list">
              {items.map((item) => (
                <li key={item.id}>
                  <Link
                    to={itemLink(item)}
                    className={`bell__item ${highlighted.has(item.id) ? "is-new" : ""
                      }`}
                    onClick={close}
                  >
                    <span
                      className={`bell__dot bell__dot--${DOT_TONES[item.type] || "info"
                        }`}
                      aria-hidden="true"
                    />

                    <span className="bell__text">
                      <span className="bell__message">
                        {item.message}
                      </span>
                      <span className="bell__time">
                        {timeAgo(item.createdAt)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <Link to={linkTo} className="bell__footer" onClick={close}>
            {footerLabel}
          </Link>
        </section>
      )}
    </div>
  );
}