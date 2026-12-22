// Works out a dog's age as text, e.g. "4 years, 3 months". Used by both pages.
// The age is never stored: it always comes from the birth date and today's date.

/**
 * @param {string} birthDate like "2020-05-17"
 * @param {Date} today
 * @returns {string} the age, or "" if the birth date is in the future
 */
export function ageText(birthDate, today) {
  const [birthYear, birthMonth, birthDay] = birthDate.split("-").map(Number);

  // Count whole months. The current month only counts once the birth day is
  // reached. If a month is too short to have that day (the 31st, or 29 February),
  // it counts from the 1st of the next month.
  let months = (today.getFullYear() - birthYear) * 12 + (today.getMonth() + 1 - birthMonth);
  if (today.getDate() < birthDay) months -= 1;

  if (months < 0) return "";
  if (months === 0) return "less than a month";

  const parts = [];
  const years = Math.floor(months / 12);
  const monthsLeft = months % 12;
  if (years > 0) parts.push(years + (years === 1 ? " year" : " years"));
  if (monthsLeft > 0) parts.push(monthsLeft + (monthsLeft === 1 ? " month" : " months"));
  return parts.join(", ");
}

/**
 * The birth date with the age after it, e.g. "2020-05-17 (4 years, 3 months)".
 * A birth date in the future is shown without an age.
 *
 * @param {string} birthDate like "2020-05-17"
 * @param {Date} today
 */
export function birthDateWithAge(birthDate, today) {
  const age = ageText(birthDate, today);
  return age === "" ? birthDate : birthDate + " (" + age + ")";
}
