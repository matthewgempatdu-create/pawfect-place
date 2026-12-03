import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import Footer from "../components/footerComponent";
import logo from "../assets/logo.png";
import {
  GridIcon,
  PawIcon,
  ClipboardIcon,
  MedicalIcon,
  LogoutIcon,
  MenuIcon,
} from "../components/iconsComponent";
import NotificationBell from "../components/notificationComponent";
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

function ReportIcon({ className }) {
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
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  );
}

const NAV_ITEMS = [
  { to: "/admin", label: "Dashboard", Icon: GridIcon, end: true },
  { to: "/admin/animals", label: "Animals", Icon: PawIcon },
  { to: "/admin/applications", label: "Applications", Icon: ClipboardIcon },
  { to: "/admin/messages", label: "Messages", Icon: MessageIcon },
  { to: "/admin/medical-records", label: "Medical Records", Icon: MedicalIcon },
  { to: "/admin/reports", label: "Reports", Icon: ReportIcon },
];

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
  const fullName = session?.user.fullName || "";
  const initial = fullName.trim().charAt(0).toUpperCase() || "S";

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
              messagesLink="/admin/messages"
              footerLabel="View all applications"
            />

            <div className="admin-topbar__user">
              <span className="navbar-profile__avatar" aria-hidden="true">
                {initial}
              </span>
              <span className="admin-topbar__name">{fullName}</span>
              <span className="admin-topbar__role">{session?.user.role}</span>
            </div>
          </div>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>

        <Footer />
      </div>

      {confirmingLogout && (
        <LogoutDialog onConfirm={handleLogout} onCancel={() => setConfirmingLogout(false)} />
      )}
    </div>
  );
}