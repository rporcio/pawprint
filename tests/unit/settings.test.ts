import { describe, expect, it } from "vitest";
import { readSettings } from "../../src/server/settings";

const online = {
  APP_URL: "https://pawprint.example.com/",
  AUTH_SECRET: "a-made-up-secret-of-more-than-32-characters",
  ALLOWED_EMAILS: "sam@example.com, Alex@Example.com ,",
  EMAIL_FROM: "pawprint@example.com",
  AWS_REGION: "eu-central-1",
};

describe("readSettings", () => {
  it("needs nothing on your own computer, and then lets nobody in", () => {
    expect(readSettings({}, 3000)).toMatchObject({
      url: "http://localhost:3000",
      online: false,
      allowedEmails: [],
    });
  });

  it("reads everything online, and tidies the address and emails", () => {
    expect(readSettings(online, 3000)).toEqual({
      url: "https://pawprint.example.com",
      online: true,
      secret: online.AUTH_SECRET,
      allowedEmails: ["sam@example.com", "alex@example.com"],
      emailFrom: "pawprint@example.com",
    });
  });

  it.each(["AUTH_SECRET", "ALLOWED_EMAILS", "EMAIL_FROM", "AWS_REGION"])(
    "stops when %s is missing online",
    (name) => {
      for (const value of [undefined, "", "  "]) {
        expect(() => readSettings({ ...online, [name]: value }, 3000)).toThrow(
          `${name} must be set when Pawprint is online`,
        );
      }
    },
  );

  it("stops when the address online isn't HTTPS", () => {
    expect(() => readSettings({ ...online, APP_URL: "http://pawprint.example.com" }, 3000)).toThrow(
      "APP_URL must start with https://",
    );
  });

  it("stops when the secret is short online", () => {
    expect(() => readSettings({ ...online, AUTH_SECRET: "short" }, 3000)).toThrow(
      "AUTH_SECRET must be at least 32 characters long",
    );
  });
});
