import { apiRequest } from "./apiService";

export function fetchPublicAnimals() {
  return apiRequest("/animals");
}

export function fetchPublicAnimal(id) {
  return apiRequest(`/animals/${id}`);
}