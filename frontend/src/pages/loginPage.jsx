import { useState } from "react";
import { useNavigate } from "react-router-dom";
import logo from "../assets/logo.png";
import TextField from "../components/textFieldComponent";
import PasswordField from "../components/passwordFieldComponent";
import RegisterForm from "../components/registerFormComponent";
import { PawIcon, ShieldIcon } from "../components/iconsComponent";
import { validateLogin } from "../services/loginService";
import { submitLogin } from "../services/authService";
import { getHomePath } from "../services/sessionService";

const ROLES = {
  client: {
    label: "Adopter",
    title: "Welcome, future adopter!",
    subtitle: "Log in to browse our animals and track your adoption applications.",
    identifierLabel: "Email address",
    identifierPlaceholder: "you@example.com",
    button: "Log in as Adopter",
  },
  admin: {
    label: "Shelter Staff",
    title: "Shelter Staff Portal",
    subtitle: "For authorized Pawfect Place staff only.",
    identifierLabel: "Staff email address",
    identifierPlaceholder: "staff@pawfectplace.com",
    button: "Log in as Staff",
  },
};

const EMPTY_VALUES = { identifier: "", password: "" };

export default function Login() {
  const navigate = useNavigate();
  const [role, setRole] = useState("client");
  const [mode, setMode] = useState("login");
  const [values, setValues] = useState(EMPTY_VALUES);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(false);

  const config = ROLES[role];
  const isRegistering = role === "client" && mode === "register";

  const handleRoleChange = (nextRole) => {
    if (nextRole === role) return;
    setRole(nextRole);
    setMode("login");
    setValues(EMPTY_VALUES);
    setErrors({});
    setNotice(null);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setNotice(null);

    const validationErrors = validateLogin(role, values);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setLoading(true);
    const result = await submitLogin(role, values);
    setLoading(false);

    if (result.type === "success") {
      navigate(getHomePath(result.user.role), { replace: true });
      return;
    }

    setNotice(result);
    setValues((prev) => ({ ...prev, password: "" }));
  };

  const handleForgotPassword = () => {
    setNotice({
      type: "info",
      message:
        "Password reset is not available yet. It will be enabled once the system is connected to the server.",
    });
  };

  const openRegister = () => {
    setMode("register");
    setErrors({});
    setNotice(null);
  };

  const handleBackToLogin = () => {
    setMode("login");
    setNotice(null);
  };

  const handleRegistered = (email) => {
    setMode("login");
    setValues({ identifier: email, password: "" });
    setErrors({});
    setNotice({
      type: "success",
      message: "Account created! Log in with your new password.",
    });
  };

  return (
    <main className={`login-page login-page--${role}`}>
      <PawIcon className="bg-paw bg-paw--one" />
      <PawIcon className="bg-paw bg-paw--two" />
      <PawIcon className="bg-paw bg-paw--three" />
      <PawIcon className="bg-paw bg-paw--four" />

      <div className="login-shell">
        <section className="login-brand">
          <img className="login-brand__logo" src={logo} alt="Pawfect Place logo" />
          <h1 className="login-brand__title">Every tail deserves a pawfect place.</h1>
        </section>

        <section className="login-panel">
          <div className="login-tabs" role="tablist" aria-label="Choose account type">
            {Object.entries(ROLES).map(([key, item]) => (
              <button
                key={key}
                type="button"
                role="tab"
                id={`tab-${key}`}
                aria-selected={role === key}
                aria-controls="login-card"
                className={`login-tab ${role === key ? "is-active" : ""}`}
                onClick={() => handleRoleChange(key)}
              >
                {key === "client" ? (
                  <PawIcon className="login-tab__icon" />
                ) : (
                  <ShieldIcon className="login-tab__icon" />
                )}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <div
            className="login-card"
            id="login-card"
            role="tabpanel"
            aria-labelledby={`tab-${role}`}
          >
            {isRegistering ? (
              <RegisterForm onRegistered={handleRegistered} onBackToLogin={handleBackToLogin} />
            ) : (
              <>
                <h2 className="login-card__title">{config.title}</h2>
                <p className="login-card__subtitle">{config.subtitle}</p>

                <form className="login-form" onSubmit={handleSubmit} noValidate>
                  <TextField
                    id="identifier"
                    name="identifier"
                    label={config.identifierLabel}
                    type="email"
                    value={values.identifier}
                    onChange={handleChange}
                    placeholder={config.identifierPlaceholder}
                    autoComplete="email"
                    error={errors.identifier}
                  />

                  <PasswordField
                    key={role}
                    id="password"
                    name="password"
                    label="Password"
                    value={values.password}
                    onChange={handleChange}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    error={errors.password}
                  />

                  {role === "client" ? (
                    <div className="login-form__extras">
                      <button type="button" className="link-button" onClick={handleForgotPassword}>
                        Forgot Password?
                      </button>
                    </div>
                  ) : (
                    <div className="login-form__extras" aria-hidden="true" />
                  )}

                  {notice && (
                    <div className={`notice notice--${notice.type}`} role="status">
                      {notice.message}
                    </div>
                  )}

                  <button type="submit" className="submit-button" disabled={loading}>
                    <PawIcon className="submit-button__icon" />
                    <span>{loading ? "Logging in..." : config.button}</span>
                  </button>
                </form>

                {role === "client" ? (
                  <p className="login-card__hint">
                    New adopter?{" "}
                    <button type="button" className="link-button" onClick={openRegister}>
                      Create an account
                    </button>
                  </p>
                ) : (
                  <p className="login-card__hint" aria-hidden="true">
                    &nbsp;
                  </p>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}