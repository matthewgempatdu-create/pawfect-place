import { apiRequest } from "./apiService";
import { todayString } from "./animalFormService";

export const RECORD_TYPES = [
  "Checkup",
  "Vaccination",
  "Deworming",
  "Flea and tick treatment",
  "Spay or neuter",
  "Surgery",
  "Injury treatment",
  "Illness treatment",
  "Dental care",
  "Grooming",
  "Medication",
];

export const EMPTY_RECORD = {
  animalId: "",
  recordType: "",
  treatmentDate: "",
  nextCheckup: "",
  description: "",
};

export function validateMedicalRecord(values) {
  const errors = {};
  const recordType = values.recordType.trim();

  if (!values.animalId) {
    errors.animalId = "Please choose an animal.";
  }

  if (!recordType) {
    errors.recordType = "Please enter the type of record.";
  } else if (recordType.length > 100) {
    errors.recordType = "Record type must be 100 characters or fewer.";
  }

  if (!values.treatmentDate) {
    errors.treatmentDate = "Please choose the treatment date.";
  } else if (values.treatmentDate > todayString()) {
    errors.treatmentDate = "The treatment date can't be in the future.";
  }

  if (values.nextCheckup) {
    if (values.treatmentDate && values.nextCheckup < values.treatmentDate) {
      errors.nextCheckup = "The next checkup must be on or after the treatment date.";
    } else if (values.nextCheckup > "2100-12-31") {
      errors.nextCheckup = "Please enter a valid date.";
    }
  }

  if (values.description.trim().length > 2000) {
    errors.description = "Description must be 2000 characters or fewer.";
  }

  return errors;
}

function toPayload(values) {
  return {
    animalId: Number(values.animalId),
    recordType: values.recordType.trim(),
    treatmentDate: values.treatmentDate,
    nextCheckup: values.nextCheckup,
    description: values.description.trim(),
  };
}

export function fetchMedicalRecords() {
  return apiRequest("/admin/medical-records");
}

export function fetchCheckups() {
  return apiRequest("/admin/medical-records/checkups");
}

export function fetchMedicalRecord(id) {
  return apiRequest(`/admin/medical-records/${id}`);
}

export function createMedicalRecord(values) {
  return apiRequest("/admin/medical-records", { method: "POST", body: toPayload(values) });
}

export function updateMedicalRecord(id, values) {
  return apiRequest(`/admin/medical-records/${id}`, { method: "PUT", body: toPayload(values) });
}

export function removeMedicalRecord(id) {
  return apiRequest(`/admin/medical-records/${id}`, { method: "DELETE" });
}