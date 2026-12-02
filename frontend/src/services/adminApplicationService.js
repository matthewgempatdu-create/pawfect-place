import { apiRequest } from "./apiService";

export function fetchApplications() {
  return apiRequest("/admin/applications");
}

export function fetchApplication(id) {
  return apiRequest(`/admin/applications/${id}`);
}

export function startReview(id) {
  return apiRequest(`/admin/applications/${id}/under-review`, { method: "POST" });
}

export function approveApplication(id, comments) {
  return apiRequest(`/admin/applications/${id}/approve`, { method: "POST", body: { comments } });
}

export function rejectApplication(id, comments) {
  return apiRequest(`/admin/applications/${id}/reject`, { method: "POST", body: { comments } });
}

export function completeAdoption(id, { adoptionDate, notes }) {
  return apiRequest(`/admin/applications/${id}/complete`, {
    method: "POST",
    body: { adoptionDate, notes },
  });
}