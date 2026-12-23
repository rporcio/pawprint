import { afterEach, describe, expect, it, vi } from "vitest";
import type { SESv2Client } from "@aws-sdk/client-sesv2";
import { createAuth } from "../../src/server/auth";
import { openDatabase } from "../../src/server/db";
import { createSendEmail, signInEmail } from "../../src/server/email";
import type { Settings } from "../../src/server/settings";

const link = "https://pawprint.example.com/sign-in#token=abc";
const settings: Settings = {
  url: "https://pawprint.example.com",
  online: true,
  secret: "a-made-up-secret-that-only-the-tests-use",
  allowedEmails: ["sam@example.com"],
  emailFrom: "pawprint@example.com",
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("signInEmail", () => {
  it.each([
    ["en", "Sign in to Pawprint", "works once, for 5 minutes"],
    ["hu", "Bejelentkezés a Pawprintbe", "egyszer használható, 5 percig"],
  ])("is written in %s, with the link", (language, subject, sentence) => {
    const email = signInEmail("sam@example.com", link, language);
    expect(email.to).toBe("sam@example.com");
    expect(email.subject).toBe(subject);
    expect(email.text).toContain(sentence);
    expect(email.text).toContain(link);
    expect(email.html).toContain(`<html lang="${language}">`);
    expect(email.html).toContain(sentence);
    expect(email.html).toContain(`href="${link}"`);
  });

  it("is in English for a language we don't have", () => {
    for (const language of ["de", "undefined", "toString"]) {
      expect(signInEmail("sam@example.com", link, language).subject).toBe("Sign in to Pawprint");
    }
  });
});

describe("createSendEmail", () => {
  const email = signInEmail("sam@example.com", link, "en");
  // Stands in for Amazon SES, so no test ever sends a real email.
  const fakeSes = () => {
    const send = vi.fn<(command: { input: unknown }) => Promise<object>>(async () => ({}));
    return { send, ses: { send } as unknown as SESv2Client };
  };

  it("sends through Amazon SES online", async () => {
    const { send, ses } = fakeSes();
    await createSendEmail(settings, ses)(email);
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0][0].input).toMatchObject({
      FromEmailAddress: "pawprint@example.com",
      Destination: { ToAddresses: ["sam@example.com"] },
      Content: {
        Simple: {
          Subject: { Data: email.subject },
          Body: { Text: { Data: email.text }, Html: { Data: email.html } },
        },
      },
    });
  });

  it("prints the link in the terminal in development, and sends nothing", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const { send, ses } = fakeSes();
    await createSendEmail({ ...settings, online: false }, ses)(email);
    await createSendEmail({ ...settings, online: false })(email);
    expect(log).toHaveBeenCalledTimes(2);
    expect(log.mock.calls[0][0]).toContain(link);
    expect(send).not.toHaveBeenCalled();
  });
});

describe("a failing email", () => {
  it("is logged, and doesn't change the answer", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const auth = createAuth(openDatabase(":memory:"), settings, async () => {
      throw new Error("SES is down");
    });
    const answer = await auth.api.signInMagicLink({
      body: { email: "sam@example.com" },
      headers: new Headers(),
    });
    expect(answer).toEqual({ status: true });
    await vi.waitFor(() =>
      expect(error).toHaveBeenCalledWith("Could not send a sign-in email:", expect.any(Error)),
    );
  });
});
