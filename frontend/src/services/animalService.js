import { apiRequest } from "./apiService";

export function fetchAnimals() {
  return apiRequest("/admin/animals");
}

export function fetchAnimal(id) {
  return apiRequest(`/admin/animals/${id}`);
}

export function createAnimal(formData) {
  return apiRequest("/admin/animals", { method: "POST", body: formData });
}

export function updateAnimal(id, formData) {
  return apiRequest(`/admin/animals/${id}`, { method: "PUT", body: formData });
}

export function removeAnimal(id) {
  return apiRequest(`/admin/animals/${id}`, { method: "DELETE" });
}