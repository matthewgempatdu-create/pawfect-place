import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import Navbar from "../components/navbarComponent";
import Footer from "../components/footerComponent";
import logo from "../assets/logo.png";
import {
  GridIcon,
  PawIcon,
  ClipboardIcon,
  MenuIcon,
  LogoutIcon,
} from "../components/iconsComponent";
import NotificationBell from "../components/notificationComponent";
import {
  getSession,
  clearSession,
  subscribeToSessionChanges,
} from "../services/sessionService";
import { apiRequest, apiBlobRequest } from "../services/apiService";
import { useUnreadMessages } from "../services/messageService";

function StrokeIcon({ className, children }) {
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
      {children}
    </svg>
  );
}

function HomeIcon({ className }) {
  return (
    <StrokeIcon className={className}>
      <path d="M3 11l9-8 9 8" />
      <path d="M5 10v10a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V10" />
    </StrokeIcon>
  );
}

function BookIcon({ className }) {
  return (
    <StrokeIcon className={className}>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </StrokeIcon>
  );
}

function HeartIcon({ className }) {
  return (
    <StrokeIcon className={className}>
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </StrokeIcon>
  );
}

function MessageIcon({ className }) {
  return (
    <StrokeIcon className={className}>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </StrokeIcon>
  );
}

function UserIcon({ className }) {
  return (
    <StrokeIcon className={className}>
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </StrokeIcon>
  );
}

const NAV_ITEMS = [
  { to: "/", label: "Home", Icon: HomeIcon, end: true },
  { to: "/dashboard", label: "Dashboard", Icon: GridIcon },
  { to: "/adoption-guide", label: "Adoption Guide", Icon: BookIcon },
  { to: "/animals", label: "Animals", Icon: PawIcon },
  { to: "/my-applications", label: "My Applications", Icon: ClipboardIcon },
  { to: "/favorites", label: "Favorites", Icon: HeartIcon },
  { to: "/messages", label: "Messages", Icon: MessageIcon },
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
          Are you sure you want to log out of your account?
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

function AdopterShell({ session }) {
  const navigate = useNavigate();
  const profileMenuRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const [nickname, setNickname] = useState("");
  const [avatarUrl, setAvatarUrl] = useState(null);
  const unreadMessages = useUnreadMessages(true);

  const firstName = session.user.fullName?.trim().split(/\s+/)[0] || "there";
  const displayName = nickname || firstName;
  const initial = displayName.charAt(0).toUpperCase();

  useEffect(() => {
    let cancelled = false;
    let currentObjectUrl = null;

    const loadProfile = async () => {
      try {
        const data = await apiRequest("/profile");
        const profile = data.profile || data;
        if (!cancelled) setNickname(profile.nickname?.trim() || "");
      } catch (error) {
        if (!cancelled) setNickname("");
      }

      try {
        const photo = await apiBlobRequest("/profile/photo");
        if (!cancelled) {
          currentObjectUrl = URL.createObjectURL(photo);
          setAvatarUrl(currentObjectUrl);
        }
      } catch (error) {
        if (!cancelled) setAvatarUrl(null);
      }
    };

    loadProfile();

    return () => {
      cancelled = true;
      if (currentObjectUrl) URL.revokeObjectURL(currentObjectUrl);
    };
  }, [session.user.id, session.user.fullName]);

  useEffect(() => {
    if (!profileMenuOpen) return undefined;

    const handleOutsideClick = (event) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setProfileMenuOpen(false);
      }
    };

    const handleKey = (event) => {
      if (event.key === "Escape") setProfileMenuOpen(false);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleKey);
    };
  }, [profileMenuOpen]);

  const closeMenu = () => {
    setOpen(false);
    setProfileMenuOpen(false);
  };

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
      <aside className={`admin-sidebar ${open ? "is-open" : ""}`} aria-label="Main navigation">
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
                  {to === "/messages" && unreadMessages > 0 && (
                    <span className="nav-badge" aria-label={`${unreadMessages} unread messages`}>
                      {unreadMessages > 9 ? "9+" : unreadMessages}
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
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
              endpoint="/notifications"
              linkTo="/my-applications"
              footerLabel="View my applications"
            />

            <div className="navbar-profile" ref={profileMenuRef}>
              <button
                type="button"
                className="admin-topbar__user admin-topbar__user--button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                aria-expanded={profileMenuOpen}
                aria-haspopup="true"
                aria-label="Open profile menu"
              >
                <span className="navbar-profile__avatar" aria-hidden="true">
                  {avatarUrl ? <img src={avatarUrl} alt="" /> : initial}
                </span>
                <span className="admin-topbar__name">Hi, {displayName}</span>
                <span
                  className={`navbar-profile__chevron ${profileMenuOpen ? "is-open" : ""}`}
                  aria-hidden="true"
                >
                  ▾
                </span>
              </button>

              {profileMenuOpen && (
                <div className="navbar-profile__dropdown">
                  <Link to="/profile" className="navbar-profile__item" onClick={closeMenu}>
                    <UserIcon className="navbar-profile__icon" />
                    <span>My Profile</span>
                  </Link>

                  <div className="navbar-profile__divider" />

                  <button
                    type="button"
                    className="navbar-profile__item navbar-profile__logout"
                    onClick={askLogout}
                  >
                    <LogoutIcon className="navbar-profile__icon" />
                    <span>Log out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="adopter-content">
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

export default function PublicLayout() {
  const [session, setSession] = useState(() => getSession());

  useEffect(() => {
    const refresh = () => setSession(getSession());
    return subscribeToSessionChanges(refresh);
  }, []);

  if (session?.user.role === "adopter") {
    return <AdopterShell session={session} />;
  }

  return (
    <div className="site-shell">
      <Navbar />
      <main className="site-main">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}