import type { NewDog } from "./db";

// Every error the API can send: a short code and its English text. The pages use
// the code to show the error in the chosen language (src/web/texts.js).
export const errors = {
  dog_not_found: "Dog not found",
  name_required: "Name is required",
  details_not_text: "Breed, birth date and description must be text",
  breed_required: "Breed is required",
  birth_date_required: "Birth date is required",
  birth_date_format: "Birth date must look like 2020-05-17",
  birth_date_not_real: "Birth date must be a real date",
  birth_date_in_future: "Birth date can't be in the future",
  sign_in_required: "Sign in first",
  email_invalid: "Enter a valid email address",
  too_many_requests: "Too many links requested. Try again in 15 minutes.",
};

export type ErrorReply = { error: string; code: string };

export function errorReply(code: keyof typeof errors): ErrorReply {
  return { error: errors[code], code };
}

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
// (text trimmed, empty description as null) or the error to send back.
// Tests pass a fixed "today"; otherwise it is the real one.
export function validateNewDog(body: unknown, today = new Date()): { dog: NewDog } | ErrorReply {
  const fields = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const name = typeof fields.name === "string" ? fields.name.trim() : "";
  if (name === "") return errorReply("name_required");

  const breed = optionalText(fields.breed);
  const birthDate = optionalText(fields.birth_date);
  const description = optionalText(fields.description);
  if (breed === undefined || birthDate === undefined || description === undefined) {
    return errorReply("details_not_text");
  }
  // Every dog needs a breed and a birth date (only the description is optional).
  if (breed === null) return errorReply("breed_required");
  if (birthDate === null) return errorReply("birth_date_required");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    return errorReply("birth_date_format");
  }
  if (!isRealDate(birthDate)) return errorReply("birth_date_not_real");
  // Dates written like 2020-05-17 sort in date order, so comparing the text works.
  if (birthDate > dateText(today)) return errorReply("birth_date_in_future");
  return { dog: { name, breed, birth_date: birthDate, description } };
}
