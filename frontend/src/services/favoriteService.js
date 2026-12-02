import { apiRequest } from "./apiService";

export function fetchFavorites() {
  return apiRequest("/favorites");
}

export function fetchFavoriteIds() {
  return apiRequest("/favorites/ids");
}

export function addFavorite(animalId) {
  return apiRequest(`/favorites/${animalId}`, { method: "POST" });
}

export function removeFavorite(animalId) {
  return apiRequest(`/favorites/${animalId}`, { method: "DELETE" });
}