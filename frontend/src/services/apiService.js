import { getToken, clearSession } from "./sessionService";

const API_ORIGIN = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD
    ? "https://pawfect-place-backend.onrender.com"
    : "http://localhost:5000")
).replace(/\/+$/, "");

const API_URL = `${API_ORIGIN}/api`;

export { API_ORIGIN };

let redirectingToLogin = false;

function handleUnauthorized(message) {
  clearSession();

  if (!redirectingToLogin && window.location.pathname !== "/login") {
    redirectingToLogin = true;
    window.location.assign("/login");
  }

  throw new Error(message || "Your session has expired. Please log in again.");
}

export async function apiRequest(path, { method = "GET", body } = {}) {
  const headers = {};
  const token = getToken();

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let payload;

  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  let response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: payload,
    });
  } catch (error) {
    throw new Error("Cannot reach the server. Please make sure the backend is running.");
  }

  const data = await response.json().catch(() => ({}));

  if (response.status === 401) {
    handleUnauthorized(data.message);
  }

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong. Please try again.");
  }

  return data;
}

export async function apiBlobRequest(path) {
  const headers = {};
  const token = getToken();

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      method: "GET",
      headers,
    });
  } catch (error) {
    throw new Error("Cannot reach the server. Please make sure the backend is running.");
  }

  if (response.status === 401) {
    const data = await response.json().catch(() => ({}));
    handleUnauthorized(data.message);
  }

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Unable to load the requested file.");
  }

  return response.blob();
}

export function photoUrl(path) {
  if (!path) return null;

  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  return `${API_ORIGIN}/${String(path).replace(/^\/+/, "")}`;
}