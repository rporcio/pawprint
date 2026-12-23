// Every text the app shows, in each language. To add a text, add it to all
// languages here (a test checks that none is missing). To add a language, add
// another block like "hu". Parts in {braces} are filled in by fillText below.
// The texts at the end belong to the server's error codes (src/server/validation.ts).

/** @type {Record<string, Record<string, string>>} */
export const texts = {
  en: {
    language: "Language",
    loading: "Loading…",
    add_dog: "Add a dog",
    edit_dog: "Edit dog",
    back: "← Back to all dogs",
    name: "Name",
    breed: "Breed",
    birth_date: "Birth date",
    description: "Description",
    save: "Save",
    cancel: "Cancel",
    edit: "Edit",
    delete: "Delete",
    confirm_delete: "Delete {name}?",
    no_dogs: "No dogs yet.",
    no_photo: "No photo yet",
    dog_summary: "{breed} · born {birth_date}",
    one_year: "1 year",
    years: "{count} years",
    one_month: "1 month",
    months: "{count} months",
    under_a_month: "less than a month",
    could_not_load_dogs: "Could not load dogs.",
    could_not_load_dog: "Could not load the dog.",
    could_not_save: "Could not save the dog.",
    could_not_delete: "Could not delete the dog.",
    already_deleted: "This dog no longer exists (maybe deleted in another tab).",

    dog_not_found: "Dog not found",
    name_required: "Name is required",
    breed_required: "Breed is required",
    birth_date_required: "Birth date is required",
    details_not_text: "Breed, birth date and description must be text",
    birth_date_format: "Birth date must look like 2020-05-17",
    birth_date_not_real: "Birth date must be a real date",
    birth_date_in_future: "Birth date can't be in the future",
  },
  hu: {
    language: "Nyelv",
    loading: "Betöltés…",
    add_dog: "Új kutya",
    edit_dog: "Kutya szerkesztése",
    back: "← Vissza a kutyákhoz",
    name: "Név",
    breed: "Fajta",
    birth_date: "Születési dátum",
    description: "Leírás",
    save: "Mentés",
    cancel: "Mégse",
    edit: "Szerkesztés",
    delete: "Törlés",
    confirm_delete: "Törlöd ezt a kutyát: {name}?",
    no_dogs: "Még nincs kutya.",
    no_photo: "Még nincs fotó",
    dog_summary: "{breed} · született: {birth_date}",
    one_year: "1 év",
    years: "{count} év",
    one_month: "1 hónap",
    months: "{count} hónap",
    under_a_month: "kevesebb mint egy hónap",
    could_not_load_dogs: "Nem sikerült betölteni a kutyákat.",
    could_not_load_dog: "Nem sikerült betölteni a kutyát.",
    could_not_save: "Nem sikerült menteni a kutyát.",
    could_not_delete: "Nem sikerült törölni a kutyát.",
    already_deleted: "Ez a kutya már nem létezik (talán egy másik lapon törölték).",

    dog_not_found: "A kutya nem található",
    name_required: "A név megadása kötelező",
    breed_required: "A fajta megadása kötelező",
    birth_date_required: "A születési dátum megadása kötelező",
    details_not_text: "A fajta, a születési dátum és a leírás csak szöveg lehet",
    birth_date_format: "A születési dátum formátuma: 2020-05-17",
    birth_date_not_real: "A születési dátum nem létező nap",
    birth_date_in_future: "A születési dátum nem lehet jövőbeli",
  },
};

/**
 * One text in one language, e.g. fillText("en", "years", { count: 4 }) gives "4 years".
 *
 * @param {string} language "en" or "hu"
 * @param {string} key the text's name in the lists above
 * @param {Record<string, string | number>} [values] what to put in place of the {braces}
 */
export function fillText(language, key, values = {}) {
  return texts[language][key].replace(/\{(\w+)\}/g, (_braces, name) => String(values[name]));
}
