import { useState } from "react";
import TextField from "./textFieldComponent";
import PasswordField from "./passwordFieldComponent";
import { PawIcon } from "./iconsComponent";
import { validateRegister } from "../services/registerService";
import { registerAdopter } from "../services/authService";

const EMPTY_VALUES = {
  fullName: "",
  email: "",
  phone: "",
  address: "",
  password: "",
  confirmPassword: "",
};

export default function RegisterForm({ onRegistered, onBackToLogin }) {
  const [values, setValues] = useState(EMPTY_VALUES);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(false);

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

    const validationErrors = validateRegister(values);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setLoading(true);
    const result = await registerAdopter(values);
    setLoading(false);

    if (result.type === "success") {
      onRegistered(values.email.trim());
      return;
    }

    setNotice(result);
    setValues((prev) => ({ ...prev, password: "", confirmPassword: "" }));
  };

  return (
    <>
      <h2 className="login-card__title">Create your account</h2>
      <p className="login-card__subtitle">
        Sign up to apply for adoption and track your applications.
      </p>

      <form className="login-form" onSubmit={handleSubmit} noValidate>
        <TextField
          id="fullName"
          name="fullName"
          label="Full name"
          value={values.fullName}
          onChange={handleChange}
          placeholder="Juan Dela Cruz"
          autoComplete="name"
          error={errors.fullName}
        />

        <TextField
          id="register-email"
          name="email"
          label="Email address"
          type="email"
          value={values.email}
          onChange={handleChange}
          placeholder="you@example.com"
          autoComplete="email"
          error={errors.email}
        />

        <TextField
          id="phone"
          name="phone"
          label="Phone number"
          type="tel"
          value={values.phone}
          onChange={handleChange}
          placeholder="09XX XXX XXXX"
          autoComplete="tel"
          error={errors.phone}
          optional
        />

        <TextField
          id="address"
          name="address"
          label="Address"
          value={values.address}
          onChange={handleChange}
          placeholder="Street, city"
          autoComplete="street-address"
          error={errors.address}
          optional
        />

        <PasswordField
          id="register-password"
          name="password"
          label="Password"
          value={values.password}
          onChange={handleChange}
          placeholder="At least 8 characters"
          autoComplete="new-password"
          error={errors.password}
        />

        <PasswordField
          id="confirmPassword"
          name="confirmPassword"
          label="Confirm password"
          value={values.confirmPassword}
          onChange={handleChange}
          placeholder="Re-enter your password"
          autoComplete="new-password"
          error={errors.confirmPassword}
        />

        {notice && (
          <div className={`notice notice--${notice.type}`} role="status">
            {notice.message}
          </div>
        )}

        <button type="submit" className="submit-button" disabled={loading}>
          <PawIcon className="submit-button__icon" />
          <span>{loading ? "Creating account..." : "Create account"}</span>
        </button>
      </form>

      <p className="login-card__hint">
        Already have an account?{" "}
        <button type="button" className="link-button" onClick={onBackToLogin}>
          Log in
        </button>
      </p>
    </>
  );
}