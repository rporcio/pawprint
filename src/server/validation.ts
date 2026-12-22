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

// Writes a date the way we store it, like 2020-05-17, using the computer's own time zone.
function dateText(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// Whether a date written like 2020-05-17 is on the calendar. JavaScript turns
// 31 February into 3 March, so a date that comes back different isn't real.
function isRealDate(text: string): boolean {
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

// Checks the details sent when adding or editing a dog. Both use these same rules.
// Gives back either the cleaned-up dog
// (text trimmed, empty description as null) or the error message to show.
// Tests pass a fixed "today"; otherwise it is the real one.
export function validateNewDog(
  body: unknown,
  today = new Date(),
): { dog: NewDog } | { error: string } {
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
  if (!isRealDate(birthDate)) return { error: "Birth date must be a real date" };
  // Dates written like 2020-05-17 sort in date order, so comparing the text works.
  if (birthDate > dateText(today)) return { error: "Birth date can't be in the future" };
  return { dog: { name, breed, birth_date: birthDate, description } };
}
