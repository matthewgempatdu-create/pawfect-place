import { useState } from "react";
import { useNavigate } from "react-router-dom";
import logo from "../assets/logo.png";
import TextField from "../components/textFieldComponent";
import PasswordField from "../components/passwordFieldComponent";
import RegisterForm from "../components/registerFormComponent";
import { PawIcon } from "../components/iconsComponent";
import { validateLogin } from "../services/loginService";
import { submitLogin } from "../services/authService";
import { getHomePath } from "../services/sessionService";

const EMPTY_VALUES = { identifier: "", password: "" };

export default function Login() {
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [values, setValues] = useState(EMPTY_VALUES);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(false);

  const isRegistering = mode === "register";

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const attemptLogin = async () => {
    const asAdopter = await submitLogin("client", values);
    if (asAdopter.type === "success") return asAdopter;

    const asStaff = await submitLogin("admin", values);
    if (asStaff.type === "success") return asStaff;

    return asAdopter;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setNotice(null);

    const validationErrors = validateLogin("client", values);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setLoading(true);
    const result = await attemptLogin();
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
    <main className="login-page">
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
          <div className="login-card" id="login-card">
            {isRegistering ? (
              <RegisterForm onRegistered={handleRegistered} onBackToLogin={handleBackToLogin} />
            ) : (
              <>
                <h2 className="login-card__title">Welcome back!</h2>
                <p className="login-card__subtitle">
                  Log in to browse our animals and track your adoption applications.
                </p>

                <form className="login-form" onSubmit={handleSubmit} noValidate>
                  <TextField
                    id="identifier"
                    name="identifier"
                    label="Email address"
                    type="email"
                    value={values.identifier}
                    onChange={handleChange}
                    placeholder="Enter your email"
                    autoComplete="email"
                    error={errors.identifier}
                  />

                  <PasswordField
                    id="password"
                    name="password"
                    label="Password"
                    value={values.password}
                    onChange={handleChange}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    error={errors.password}
                  />

                  <div className="login-form__extras">
                    <button type="button" className="link-button" onClick={handleForgotPassword}>
                      Forgot Password?
                    </button>
                  </div>

                  {notice && (
                    <div className={`notice notice--${notice.type}`} role="status">
                      {notice.message}
                    </div>
                  )}

                  <button type="submit" className="submit-button" disabled={loading}>
                    <PawIcon className="submit-button__icon" />
                    <span>{loading ? "Logging in..." : "Log in"}</span>
                  </button>
                </form>

                <p className="login-card__hint">
                  New adopter?{" "}
                  <button type="button" className="link-button" onClick={openRegister}>
                    Create an account
                  </button>
                </p>
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}