import type { NewDog } from "./db";

// Reads an id from the address; NaN if it isn't a plain whole number.
export function parseId(text: string): number {
  const id = /^\d+$/.test(text) ? Number(text) : NaN;
  return Number.isSafeInteger(id) ? id : NaN;
}

// Turns an optional text field from the form into trimmed text, or null if empty.
// Returns undefined if the value isn't text at all.
function optionalText(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return undefined;
  return value.trim() === "" ? null : value.trim();
}

// Checks the body of a "new dog" request. Gives back either the cleaned-up dog
// (text trimmed, empty description as null) or the error message to show.
export function validateNewDog(body: unknown): { dog: NewDog } | { error: string } {
  const fields = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const name = typeof fields.name === "string" ? fields.name.trim() : "";
  if (name === "") return { error: "Name is required" };

  const breed = optionalText(fields.breed);
  const birthDate = optionalText(fields.birth_date);
  const description = optionalText(fields.description);
  if (breed === undefined || birthDate === undefined || description === undefined) {
    return { error: "Breed, birth date and description must be text" };
  }
  // Every dog needs a breed and a birth date (only the description is optional).
  if (breed === null) return { error: "Breed is required" };
  if (birthDate === null) return { error: "Birth date is required" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    return { error: "Birth date must look like 2020-05-17" };
  }
  return { dog: { name, breed, birth_date: birthDate, description } };
}
