
const TOKEN_KEY = "pawfect_token";
const USER_KEY = "pawfect_user";

const sessionListeners = new Set();

export function subscribeToSessionChanges(callback) {
  sessionListeners.add(callback);

  return () => {
    sessionListeners.delete(callback);
  };
}

function notifySessionChange() {
  window.dispatchEvent(new Event("pawfect-session-change"));

  sessionListeners.forEach((callback) => {
    callback();
  });
}

export function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  notifySessionChange();
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  notifySessionChange();
}

export function updateSessionUser(updates) {
  const rawUser = localStorage.getItem(USER_KEY);

  if (!rawUser) return;

  try {
    const user = JSON.parse(rawUser);
    const updatedUser = { ...user, ...updates };

    localStorage.setItem(USER_KEY, JSON.stringify(updatedUser));
    notifySessionChange();
  } catch (error) {
    clearSession();
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function isTokenExpired(token) {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(payload));

    return !exp || exp * 1000 <= Date.now();
  } catch (error) {
    return true;
  }
}

export function getSession() {
  const token = localStorage.getItem(TOKEN_KEY);
  const rawUser = localStorage.getItem(USER_KEY);

  if (!token || !rawUser) return null;

  try {
    const user = JSON.parse(rawUser);

    if (!user || isTokenExpired(token)) {
      clearSession();
      return null;
    }

    return { token, user };
  } catch (error) {
    clearSession();
    return null;
  }
}

export function getHomePath(role) {
  return role === "adopter" ? "/dashboard" : "/admin";
}
