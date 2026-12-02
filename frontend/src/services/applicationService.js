import { apiRequest } from "./apiService";

const MIN_LENGTH = 10;
const MAX_LENGTH = 2000;

export const EMPTY_APPLICATION = {
  reasonForAdoption: "",
  livingEnvironment: "",
  experienceWithPets: "",
};

function checkText(value, emptyMessage) {
  const text = value.trim();

  if (!text) return emptyMessage;
  if (text.length < MIN_LENGTH) return `Please write at least ${MIN_LENGTH} characters.`;
  if (text.length > MAX_LENGTH) return `Please keep this under ${MAX_LENGTH} characters.`;

  return "";
}

export function validateApplication(values) {
  const errors = {};

  const reason = checkText(values.reasonForAdoption, "Please tell us why you want to adopt.");
  const living = checkText(values.livingEnvironment, "Please describe your living environment.");
  const experience = checkText(
    values.experienceWithPets,
    "Please tell us about your experience with pets."
  );

  if (reason) errors.reasonForAdoption = reason;
  if (living) errors.livingEnvironment = living;
  if (experience) errors.experienceWithPets = experience;

  return errors;
}

export function submitApplication(animalId, values) {
  return apiRequest("/applications", {
    method: "POST",
    body: {
      animalId,
      reasonForAdoption: values.reasonForAdoption.trim(),
      livingEnvironment: values.livingEnvironment.trim(),
      experienceWithPets: values.experienceWithPets.trim(),
    },
  });
}

export function fetchMyApplications() {
  return apiRequest("/applications/mine");
}

export function withdrawApplication(id) {
  return apiRequest(`/applications/${id}/withdraw`, { method: "PATCH" });
}