import { describe, expect, it } from "vitest";
import { ageText, birthDateWithAge } from "../../src/web/age.js";

// Midday on the given date, so tests never depend on the real "today".
const on = (date: string) => new Date(`${date}T12:00:00`);

describe("ageText", () => {
  it.each([
    // [what it checks, birth date, today, expected age]
    ["birthday earlier this year", "2020-03-10", "2024-06-15", "4 years, 3 months"],
    ["birthday later this year", "2020-09-10", "2024-06-15", "3 years, 9 months"],
    ["birthday today", "2020-06-15", "2024-06-15", "4 years"],
    ["the day before a birthday", "2020-06-15", "2024-06-14", "3 years, 11 months"],
    ["one year, one month", "2023-05-15", "2024-06-15", "1 year, 1 month"],
    ["one year exactly", "2023-06-15", "2024-06-15", "1 year"],
    ["several years, one month", "2022-05-15", "2024-06-15", "2 years, 1 month"],
    ["under a year", "2024-01-15", "2024-06-15", "5 months"],
    ["under a year, across New Year", "2023-11-20", "2024-02-20", "3 months"],
    ["one month", "2024-05-15", "2024-06-15", "1 month"],
    ["a day short of one month", "2024-05-16", "2024-06-15", "less than a month"],
    ["born today", "2024-06-15", "2024-06-15", "less than a month"],
    ["born 29 February, on a leap-year birthday", "2020-02-29", "2024-02-29", "4 years"],
    ["born 29 February, 28 February", "2020-02-29", "2023-02-28", "2 years, 11 months"],
    ["born 29 February, 1 March", "2020-02-29", "2023-03-01", "3 years"],
    [
      "born on the 31st, last day of a short month",
      "2024-03-31",
      "2024-04-30",
      "less than a month",
    ],
    ["born on the 31st, 1st of the month after", "2024-03-31", "2024-05-01", "1 month"],
  ])("%s", (_what, birthDate, today, expected) => {
    expect(ageText(birthDate, on(today))).toBe(expected);
  });

  it("gives no age for a birth date in the future", () => {
    expect(ageText("2024-06-16", on("2024-06-15"))).toBe("");
    expect(ageText("2025-01-01", on("2024-06-15"))).toBe("");
  });
});

describe("birthDateWithAge", () => {
  it("puts the age after the birth date", () => {
    expect(birthDateWithAge("2020-03-10", on("2024-06-15"))).toBe("2020-03-10 (4 years, 3 months)");
  });

  it("shows only the date when it's in the future", () => {
    expect(birthDateWithAge("2025-01-01", on("2024-06-15"))).toBe("2025-01-01");
  });
});

describe("in Hungarian", () => {
  it.each([
    ["years and months", "2020-03-10", "2024-06-15", "4 év, 3 hónap"],
    ["one year, one month", "2023-05-15", "2024-06-15", "1 év, 1 hónap"],
    ["years only", "2020-06-15", "2024-06-15", "4 év"],
    ["months only", "2024-01-15", "2024-06-15", "5 hónap"],
    ["born today", "2024-06-15", "2024-06-15", "kevesebb mint egy hónap"],
    ["in the future", "2025-01-01", "2024-06-15", ""],
  ])("%s", (_what, birthDate, today, expected) => {
    expect(ageText(birthDate, on(today), "hu")).toBe(expected);
  });

  it("puts the age after the birth date", () => {
    expect(birthDateWithAge("2020-03-10", on("2024-06-15"), "hu")).toBe(
      "2020-03-10 (4 év, 3 hónap)",
    );
  });
});
