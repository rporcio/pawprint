import { describe, expect, it } from "vitest";
import { errors } from "../../src/server/validation";
import { chooseLanguage } from "../../src/web/language.js";
import { fillText, texts } from "../../src/web/texts.js";

describe("chooseLanguage", () => {
  it.each([
    // [what it checks, saved choice, browser's language, expected]
    ["Hungarian browser", null, "hu", "hu"],
    ["Hungarian browser, with country", null, "hu-HU", "hu"],
    ["English browser", null, "en-GB", "en"],
    ["any other browser", null, "de-DE", "en"],
    ["a browser that doesn't say", null, "", "en"],
    ["saved English wins over a Hungarian browser", "en", "hu-HU", "en"],
    ["saved Hungarian wins over an English browser", "hu", "en-US", "hu"],
    ["a saved language we don't have is ignored", "xx", "hu-HU", "hu"],
    ["a saved word every JavaScript object knows is ignored", "toString", "en", "en"],
  ])("%s", (_what, saved, browser, expected) => {
    expect(chooseLanguage(saved, browser)).toBe(expected);
  });
});

describe("texts", () => {
  // The {braces} in a text, in alphabetical order.
  const braces = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

  for (const language of Object.keys(texts)) {
    it(`${language} has every text, none empty, with the same {braces} as English`, () => {
      expect(Object.keys(texts[language]).sort()).toEqual(Object.keys(texts.en).sort());
      for (const [key, text] of Object.entries(texts[language])) {
        expect(text.trim(), key).not.toBe("");
        expect(braces(text), key).toEqual(braces(texts.en[key]));
      }
    });
  }

  it("cover every error the server can send, with the same English text", () => {
    expect(texts.en).toMatchObject(errors);
  });
});

describe("fillText", () => {
  it("fills in the {braces}", () => {
    expect(fillText("en", "years", { count: 4 })).toBe("4 years");
    expect(fillText("hu", "years", { count: 4 })).toBe("4 év");
  });

  it("shows what people typed exactly as entered", () => {
    for (const name of ["$&", "{name}", "Bodri"]) {
      expect(fillText("en", "confirm_delete", { name })).toBe(`Delete ${name}?`);
    }
  });
});
