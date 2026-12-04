import { saveSession } from "./sessionService";
import { API_ORIGIN } from "./apiService";

const API_URL = `${API_ORIGIN}/api`;

export async function submitLogin(role, values) {
  const isStaff = role === "admin";
  const endpoint = isStaff ? "/auth/staff/login" : "/auth/client/login";
  const identifier = values.identifier.trim();

  const body = isStaff
    ? { identifier, password: values.password }
    : { email: identifier, password: values.password };

  try {
    const response = await fetch(`${API_URL}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      return {
        type: "error",
        message: data.message || "Login failed. Please try again.",
      };
    }

    saveSession(data.token, data.user);

    return {
      type: "success",
      message: `Welcome back, ${data.user.fullName}!`,
      user: data.user,
    };
  } catch (error) {
    return {
      type: "error",
      message: "Cannot reach the server. Please make sure the backend is running.",
    };
  }
}

export async function registerAdopter(values) {
  try {
    const response = await fetch(`${API_URL}/auth/client/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        address: values.address.trim(),
        password: values.password,
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      return {
        type: "error",
        message: data.message || "Registration failed. Please try again.",
      };
    }

    return { type: "success", message: data.message };
  } catch (error) {
    return {
      type: "error",
      message: "Cannot reach the server. Please make sure the backend is running.",
    };
  }
}