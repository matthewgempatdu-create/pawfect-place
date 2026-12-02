import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import logo from "../assets/logo.png";
import {
  GridIcon,
  PawIcon,
  ClipboardIcon,
  MedicalIcon,
  LogoutIcon,
  MenuIcon,
} from "../components/iconsComponent";
import { apiRequest } from "../services/apiService";
import { getSession, clearSession } from "../services/sessionService";
import { useUnreadMessages } from "../services/messageService";

function MessageIcon({ className }) {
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
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

const NAV_ITEMS = [
  { to: "/admin", label: "Dashboard", Icon: GridIcon, end: true },
  { to: "/admin/animals", label: "Animals", Icon: PawIcon },
  { to: "/admin/applications", label: "Applications", Icon: ClipboardIcon },
  { to: "/admin/messages", label: "Messages", Icon: MessageIcon },
  { to: "/admin/medical-records", label: "Medical Records", Icon: MedicalIcon },
];

const POLL_INTERVAL = 30000;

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

function NotificationBell() {
  const wrapperRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [highlighted, setHighlighted] = useState(() => new Set());
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiRequest("/admin/notifications");
      setItems(data.notifications);
      setUnreadCount(data.unreadCount);
      setFailed(false);
    } catch (error) {
      setFailed(true);
    } finally {
      setLoaded(true);
    }
  }, []);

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
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) close();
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

    setHighlighted(new Set(items.filter((item) => item.isNew).map((item) => item.id)));
    setOpen(true);

    if (unreadCount > 0) {
      apiRequest("/admin/notifications/seen", { method: "POST" })
        .then(() => setUnreadCount(0))
        .catch(() => { });
    }
  };

  return (
    <div className="bell" ref={wrapperRef}>
      <button
        type="button"
        className="bell__button"
        onClick={toggle}
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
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
        <section className="bell__panel" aria-label="Notifications">
          <div className="bell__header">
            <h2 className="bell__title">Notifications</h2>
          </div>

          {failed && items.length === 0 && (
            <p className="bell__empty">Couldn't load notifications. Please try again later.</p>
          )}

          {!failed && items.length === 0 && (
            <p className="bell__empty">{loaded ? "No notifications yet." : "Loading..."}</p>
          )}

          {items.length > 0 && (
            <ul className="bell__list">
              {items.map((item) => (
                <li key={item.id}>
                  <Link
                    to="/admin/applications"
                    className={`bell__item ${highlighted.has(item.id) ? "is-new" : ""}`}
                    onClick={close}
                  >
                    <span
                      className={`bell__dot bell__dot--${item.type === "application_withdrawn" ? "withdrawn" : "submitted"
                        }`}
                      aria-hidden="true"
                    />
                    <span className="bell__text">
                      <span className="bell__message">{item.message}</span>
                      <span className="bell__time">{timeAgo(item.createdAt)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <Link to="/admin/applications" className="bell__footer" onClick={close}>
            View all applications
          </Link>
        </section>
      )}
    </div>
  );
}

function LogoutDialog({ onConfirm, onCancel }) {
  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onCancel]);

  return (
    <div className="dialog-overlay" role="presentation" onClick={onCancel}>
      <div
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="logout-title"
        aria-describedby="logout-message"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="logout-title" className="dialog__title">
          Log out?
        </h2>
        <p id="logout-message" className="dialog__text">
          Are you sure you want to log out of your account? You'll need to log in again to reach
          the staff dashboard.
        </p>
        <div className="dialog__actions">
          <button type="button" className="btn btn--ghost" onClick={onCancel} autoFocus>
            Cancel
          </button>
          <button type="button" className="btn btn--dark" onClick={onConfirm}>
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const session = getSession();
  const unreadMessages = useUnreadMessages(true);

  const closeMenu = () => setOpen(false);

  const askLogout = () => {
    closeMenu();
    setConfirmingLogout(true);
  };

  const handleLogout = () => {
    clearSession();
    setConfirmingLogout(false);
    navigate("/login", { replace: true });
  };

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar ${open ? "is-open" : ""}`} aria-label="Staff navigation">
        <div className="admin-sidebar__brand">
          <img className="admin-sidebar__logo" src={logo} alt="Pawfect Place" />
        </div>

        <nav>
          <ul className="admin-nav">
            {NAV_ITEMS.map(({ to, label, Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  className={({ isActive }) => `admin-nav__link ${isActive ? "is-active" : ""}`}
                  onClick={closeMenu}
                >
                  <Icon className="admin-nav__icon" />
                  <span>{label}</span>
                  {to === "/admin/messages" && unreadMessages > 0 && (
                    <span
                      className="nav-badge"
                      aria-label={`${unreadMessages} unread messages`}
                    >
                      {unreadMessages > 9 ? "9+" : unreadMessages}
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <button type="button" className="admin-nav__link admin-nav__logout" onClick={askLogout}>
          <LogoutIcon className="admin-nav__icon" />
          <span>Log out</span>
        </button>
      </aside>

      {open && (
        <button
          type="button"
          className="admin-overlay"
          aria-label="Close menu"
          onClick={closeMenu}
        />
      )}

      <div className="admin-main">
        <header className="admin-topbar">
          <button
            type="button"
            className="admin-topbar__toggle"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <MenuIcon />
          </button>

          <div className="admin-topbar__actions">
            <NotificationBell
              endpoint="/admin/notifications"
              linkTo="/admin/applications"
              itemLinkBase="/admin/applications"
              footerLabel="View all applications"
            />

            <div className="admin-topbar__user">
              <span className="admin-topbar__name">{session?.user.fullName}</span>
              <span className="admin-topbar__role">{session?.user.role}</span>
            </div>
          </div>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>

      {confirmingLogout && (
        <LogoutDialog onConfirm={handleLogout} onCancel={() => setConfirmingLogout(false)} />
      )}
    </div>
  );
}