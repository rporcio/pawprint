import { describe, expect, it } from "vitest";
import { parseId, validateNewDog } from "../../src/server/validation";

describe("validateNewDog", () => {
  const valid = { name: "Rex", breed: "Pug", birth_date: "2022-02-02" };

  it("accepts a valid dog and cleans it up", () => {
    expect(
      validateNewDog({
        name: " Rex ",
        breed: " Pug ",
        birth_date: " 2022-02-02 ",
        description: "",
      }),
    ).toEqual({
      dog: { name: "Rex", breed: "Pug", birth_date: "2022-02-02", description: null },
    });
  });

  it("keeps a description, trimmed", () => {
    expect(validateNewDog({ ...valid, description: "  Loves naps.  " })).toEqual({
      dog: { ...valid, description: "Loves naps." },
    });
  });

  it("treats a missing or null description as none", () => {
    expect(validateNewDog(valid)).toEqual({ dog: { ...valid, description: null } });
    expect(validateNewDog({ ...valid, description: null })).toEqual({
      dog: { ...valid, description: null },
    });
  });

  it("requires a name: missing, blank or not text", () => {
    for (const name of [undefined, "", "   ", 42, null]) {
      expect(validateNewDog({ ...valid, name })).toEqual({
        error: "Name is required",
        code: "name_required",
      });
    }
  });

  it("requires a body at all", () => {
    for (const body of [undefined, null, "Rex", 42]) {
      expect(validateNewDog(body)).toEqual({ error: "Name is required", code: "name_required" });
    }
  });

  it("requires a breed: missing, null or blank", () => {
    for (const breed of [undefined, null, "", "   "]) {
      expect(validateNewDog({ ...valid, breed })).toEqual({
        error: "Breed is required",
        code: "breed_required",
      });
    }
  });

  it("requires a birth date: missing, null or blank", () => {
    for (const birth_date of [undefined, null, "", "   "]) {
      expect(validateNewDog({ ...valid, birth_date })).toEqual({
        error: "Birth date is required",
        code: "birth_date_required",
      });
    }
  });

  it("rejects breed, birth date or description that isn't text", () => {
    const error = {
      error: "Breed, birth date and description must be text",
      code: "details_not_text",
    };
    expect(validateNewDog({ ...valid, breed: 5 })).toEqual(error);
    expect(validateNewDog({ ...valid, birth_date: 20220202 })).toEqual(error);
    expect(validateNewDog({ ...valid, description: ["a"] })).toEqual(error);
  });

  it("rejects a malformed birth date", () => {
    for (const birth_date of ["yesterday", "2022-2-2", "02-02-2022", "2022-02-02T00:00"]) {
      expect(validateNewDog({ ...valid, birth_date })).toEqual({
        error: "Birth date must look like 2020-05-17",
        code: "birth_date_format",
      });
    }
  });

  it.each([
    ["2022-02-31", "February never has 31 days"],
    ["2022-04-31", "April has 30 days"],
    ["2023-02-29", "not a leap year"],
    ["1900-02-29", "not a leap year either, although 1900 divides by 4"],
    ["2022-13-45", "no month 13"],
    ["2022-00-10", "no month 0"],
    ["2022-05-00", "no day 0"],
    ["2999-02-31", "in the future too, but not being real matters more"],
  ])("rejects %s, which isn't a real date: %s", (birth_date) => {
    expect(validateNewDog({ ...valid, birth_date })).toEqual({
      error: "Birth date must be a real date",
      code: "birth_date_not_real",
    });
  });

  it.each(["2024-02-29", "2000-02-29", "2022-12-31"])("accepts %s, a real date", (birth_date) => {
    expect(validateNewDog({ ...valid, birth_date })).toEqual({
      dog: { ...valid, birth_date, description: null },
    });
  });

  it("rejects a birth date in the future, but accepts today", () => {
    // Early and late in the day, so a time zone mix-up would show.
    for (const today of [new Date(2024, 2, 5, 0, 30), new Date(2024, 2, 5, 23, 30)]) {
      const check = (birth_date: string) => validateNewDog({ ...valid, birth_date }, today);
      const accepted = (birth_date: string) => ({
        dog: { ...valid, birth_date, description: null },
      });
      expect(check("2024-03-04")).toEqual(accepted("2024-03-04"));
      expect(check("2024-03-05")).toEqual(accepted("2024-03-05"));
      for (const future of ["2024-03-06", "2024-10-01", "2025-01-01"]) {
        expect(check(future)).toEqual({
          error: "Birth date can't be in the future",
          code: "birth_date_in_future",
        });
      }
    }
  });
});

describe("parseId", () => {
  it("reads plain whole numbers", () => {
    expect(parseId("0")).toBe(0);
    expect(parseId("7")).toBe(7);
    expect(parseId("123")).toBe(123);
  });

  it("gives NaN for anything else", () => {
    for (const text of ["abc", "1.5", "-1", "", " 1", "1e3"]) {
      expect(parseId(text)).toBeNaN();
    }
  });

  it("gives NaN for numbers too large to be exact", () => {
    expect(parseId("9007199254740991")).toBe(9007199254740991); // the largest exact one
    expect(parseId("9007199254740992")).toBeNaN();
    expect(parseId("99999999999999999999")).toBeNaN();
  });
});
