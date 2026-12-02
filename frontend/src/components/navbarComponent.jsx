import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import logo from "../assets/logo.png";
import { MenuIcon, CloseIcon } from "./iconsComponent";
import NotificationBell from "./notificationComponent";
import {
  getSession,
  clearSession,
  subscribeToSessionChanges,
} from "../services/sessionService";
import { apiRequest, apiBlobRequest } from "../services/apiService";
import { useUnreadMessages } from "../services/messageService";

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
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onCancel}
            autoFocus
          >
            Cancel
          </button>

          <button
            type="button"
            className="btn btn--dark"
            onClick={onConfirm}
          >
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Navbar() {
  const navigate = useNavigate();
  const profileMenuRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const [session, setSession] = useState(() => getSession());
  const [nickname, setNickname] = useState("");
  const [avatarUrl, setAvatarUrl] = useState(null);

  const role = session?.user.role;
  const isStaff = role === "admin" || role === "staff";
  const unreadMessages = useUnreadMessages(role === "adopter");
  const firstName =
    session?.user.fullName?.trim().split(/\s+/)[0] || "there";
  const displayName = nickname || firstName;
  const initials = displayName.charAt(0).toUpperCase();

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
    setSession(null);
    setNickname("");
    setAvatarUrl(null);
    setConfirmingLogout(false);
    navigate("/login", { replace: true });
  };

  const linkClass = ({ isActive }) =>
    `nav-link ${isActive ? "is-active" : ""}`;

  useEffect(() => {
    const refreshSession = () => {
      setSession(getSession());
    };

    const unsubscribe = subscribeToSessionChanges(refreshSession);

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (role !== "adopter") {
      setNickname("");
      setAvatarUrl(null);
      return;
    }

    let cancelled = false;
    let currentObjectUrl = null;

    const loadProfile = async () => {
      try {
        const data = await apiRequest("/profile");
        const profile = data.profile || data;

        if (!cancelled) {
          setNickname(profile.nickname?.trim() || "");
        }
      } catch (error) {
        if (!cancelled) {
          setNickname("");
        }
      }

      try {
        const photo = await apiBlobRequest("/profile/photo");

        if (!cancelled) {
          currentObjectUrl = URL.createObjectURL(photo);
          setAvatarUrl(currentObjectUrl);
        }
      } catch (error) {
        if (!cancelled) {
          setAvatarUrl(null);
        }
      }
    };

    loadProfile();

    return () => {
      cancelled = true;

      if (currentObjectUrl) {
        URL.revokeObjectURL(currentObjectUrl);
      }
    };
  }, [role, session?.user.id]);

  useEffect(() => {
    if (!profileMenuOpen) return;

    const handleOutsideClick = (event) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target)
      ) {
        setProfileMenuOpen(false);
      }
    };

    const handleKey = (event) => {
      if (event.key === "Escape") {
        setProfileMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleKey);
    };
  }, [profileMenuOpen]);

  return (
    <>
      <header className="navbar">
        <div className="navbar__inner">
          <Link to="/" className="navbar__brand" onClick={closeMenu}>
            <img className="navbar__logo" src={logo} alt="Pawfect Place" />
          </Link>

          <button
            type="button"
            className="navbar__toggle"
            onClick={() => setOpen((prev) => !prev)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="primary-nav"
          >
            {open ? <CloseIcon /> : <MenuIcon />}
          </button>

          <nav
            id="primary-nav"
            className={`navbar__menu ${open ? "is-open" : ""}`}
            aria-label="Main"
          >
            <ul className="navbar__links">
              <li>
                <NavLink
                  to="/"
                  end
                  className={linkClass}
                  onClick={closeMenu}
                >
                  Home
                </NavLink>
              </li>

              {role === "adopter" && (
                <li>
                  <NavLink
                    to="/dashboard"
                    className={linkClass}
                    onClick={closeMenu}
                  >
                    Dashboard
                  </NavLink>
                </li>
              )}

              <li>
                <NavLink
                  to="/animals"
                  className={linkClass}
                  onClick={closeMenu}
                >
                  Animals
                </NavLink>
              </li>

              <li>
                <NavLink
                  to="/adoption-guide"
                  className={linkClass}
                  onClick={closeMenu}
                >
                  Adoption Guide
                </NavLink>
              </li>

              {role === "adopter" && (
                <li>
                  <NavLink
                    to="/my-applications"
                    className={linkClass}
                    onClick={closeMenu}
                  >
                    My Applications
                  </NavLink>
                </li>
              )}

              {role === "adopter" && (
                <li>
                  <NavLink
                    to="/favorites"
                    className={linkClass}
                    onClick={closeMenu}
                  >
                    Favorites
                  </NavLink>
                </li>
              )}

              {role === "adopter" && (
                <li>
                  <NavLink
                    to="/messages"
                    className={linkClass}
                    onClick={closeMenu}
                  >
                    Messages
                    {unreadMessages > 0 && (
                      <span
                        className="nav-badge"
                        aria-label={`${unreadMessages} unread messages`}
                      >
                        {unreadMessages > 9 ? "9+" : unreadMessages}
                      </span>
                    )}
                  </NavLink>
                </li>
              )}

              {isStaff && (
                <li>
                  <NavLink
                    to="/admin"
                    className={linkClass}
                    onClick={closeMenu}
                  >
                    Staff Dashboard
                  </NavLink>
                </li>
              )}
            </ul>

            <div className="navbar__actions">
              {session ? (
                <>
                  {role === "adopter" ? (
                    <>
                      <NotificationBell
                        endpoint="/notifications"
                        linkTo="/my-applications"
                        footerLabel="View my applications"
                      />

                      <div className="navbar-profile" ref={profileMenuRef}>
                        <button
                          type="button"
                          className="navbar-profile__trigger"
                          onClick={() =>
                            setProfileMenuOpen((prev) => !prev)
                          }
                          aria-expanded={profileMenuOpen}
                          aria-haspopup="true"
                          aria-label="Open profile menu"
                        >
                          <span className="navbar-profile__avatar">
                            {avatarUrl ? (
                              <img src={avatarUrl} alt="" />
                            ) : (
                              initials
                            )}
                          </span>

                          <span className="navbar-profile__greeting">
                            Hi, {displayName}
                          </span>

                          <span
                            className={`navbar-profile__chevron ${
                              profileMenuOpen ? "is-open" : ""
                            }`}
                            aria-hidden="true"
                          >
                            ▾
                          </span>
                        </button>

                        {profileMenuOpen && (
                          <div className="navbar-profile__dropdown">
                            <Link
                              to="/profile"
                              className="navbar-profile__item"
                              onClick={closeMenu}
                            >
                              My Profile
                            </Link>

                            <Link
                              to="/dashboard"
                              className="navbar-profile__item"
                              onClick={closeMenu}
                            >
                              Dashboard
                            </Link>

                            <Link
                              to="/my-applications"
                              className="navbar-profile__item"
                              onClick={closeMenu}
                            >
                              My Applications
                            </Link>

                            <Link
                              to="/favorites"
                              className="navbar-profile__item"
                              onClick={closeMenu}
                            >
                              My Favorites
                            </Link>

                            <Link
                              to="/messages"
                              className="navbar-profile__item"
                              onClick={closeMenu}
                            >
                              Messages
                            </Link>

                            <div className="navbar-profile__divider" />

                            <button
                              type="button"
                              className="navbar-profile__item navbar-profile__logout"
                              onClick={askLogout}
                            >
                              Log out
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="navbar__user">Hi, {firstName}</span>

                      <button
                        type="button"
                        className="btn btn--dark"
                        onClick={askLogout}
                      >
                        Log out
                      </button>
                    </>
                  )}
                </>
              ) : (
                <Link
                  to="/login"
                  className="btn btn--primary"
                  onClick={closeMenu}
                >
                  Log in
                </Link>
              )}
            </div>
          </nav>
        </div>
      </header>

      {confirmingLogout && (
        <LogoutDialog
          onConfirm={handleLogout}
          onCancel={() => setConfirmingLogout(false)}
        />
      )}
    </>
  );
}