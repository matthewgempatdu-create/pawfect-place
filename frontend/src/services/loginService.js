const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLogin(role, values) {
  const errors = {};
  const identifier = values.identifier.trim();

  if (!identifier) {
    errors.identifier = "Please enter your email address.";
  } else if (!EMAIL_PATTERN.test(identifier)) {
    errors.identifier = "Please enter a valid email address.";
  }

  if (!values.password) {
    errors.password = "Please enter your password.";
  }

  return errors;
}