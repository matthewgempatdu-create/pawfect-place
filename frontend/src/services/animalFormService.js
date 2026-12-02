export const SPECIES_OPTIONS = ["Dog", "Cat", "Rabbit", "Bird", "Other"];
export const GENDER_OPTIONS = ["Male", "Female", "Unknown"];
export const STATUS_OPTIONS = ["Available", "Pending", "Adopted", "Unavailable"];

export const EMPTY_ANIMAL = {
  name: "",
  species: "",
  breed: "",
  age: "",
  gender: "Unknown",
  personality: "",
  healthStatus: "",
  description: "",
  dateRescued: "",
  adoptionStatus: "Available",
};

export function todayString() {
  return new Date().toLocaleDateString("en-CA");
}

export function validateAnimal(values) {
  const errors = {};
  const name = values.name.trim();

  if (!name) {
    errors.name = "Please enter the animal's name.";
  } else if (name.length > 100) {
    errors.name = "Name must be 100 characters or fewer.";
  }

  if (!values.species) {
    errors.species = "Please choose the species.";
  }

  if (values.breed.trim().length > 100) {
    errors.breed = "Breed must be 100 characters or fewer.";
  }

  if (values.age.trim().length > 50) {
    errors.age = "Age must be 50 characters or fewer.";
  }

  if (values.healthStatus.trim().length > 100) {
    errors.healthStatus = "Health status must be 100 characters or fewer.";
  }

  if (values.dateRescued && values.dateRescued > todayString()) {
    errors.dateRescued = "The rescue date can't be in the future.";
  }

  if (values.personality.trim().length > 2000) {
    errors.personality = "Personality must be 2000 characters or fewer.";
  }

  if (values.description.trim().length > 2000) {
    errors.description = "Description must be 2000 characters or fewer.";
  }

  return errors;
}