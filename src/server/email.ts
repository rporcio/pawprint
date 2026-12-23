import { SendEmailCommand, SESv2Client } from "@aws-sdk/client-sesv2";
import { fillText, texts } from "../web/texts.js";
import type { Settings } from "./settings";

export type Email = { to: string; subject: string; text: string; html: string };
export type SendEmail = (email: Email) => Promise<void>;

// Writes the email with the sign-in link. Email apps ignore stylesheets, so the
// colours from the design guide are repeated in the HTML itself.
export function signInEmail(to: string, link: string, language: string): Email {
  const known = Object.hasOwn(texts, language) ? language : "en";
  const subject = fillText(known, "email_subject");
  const explanation = fillText(known, "email_explanation");
  const button = fillText(known, "email_button");
  const ignore = fillText(known, "email_ignore");
  const font = "font-family: Nunito, system-ui, sans-serif";

  return {
    to,
    subject,
    text: `${explanation}\n\n${link}\n\n${ignore}\n`,
    html: `<!doctype html>
<html lang="${known}">
  <body style="margin: 0; padding: 32px 16px; background: #ffd3cb">
    <div style="max-width: 424px; margin: 0 auto; padding: 28px; border-radius: 28px; background: #ffffff; color: #3a1822; font-size: 17px; line-height: 1.5; ${font}">
      <h1 style="margin: 0 0 18px; font-size: 32px; line-height: 1.05; font-family: 'Baloo 2', Nunito, system-ui, sans-serif">${subject}</h1>
      <p style="margin: 0 0 18px">${explanation}</p>
      <p style="margin: 0 0 18px"><a href="${link}" style="display: inline-block; padding: 12px 26px; border-radius: 999px; background: #a81f45; color: #ffffff; font-weight: 700; text-decoration: none">${button}</a></p>
      <p style="margin: 0">${ignore}</p>
    </div>
  </body>
</html>
`,
  };
}

// Online, emails go out through Amazon SES. The access key comes from the
// AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY environment variables. On your
// own computer nothing is sent: the text is printed in the terminal instead.
export function createSendEmail(
  settings: Settings,
  ses: Pick<SESv2Client, "send"> | undefined = settings.online ? new SESv2Client() : undefined,
): SendEmail {
  if (!settings.online || !ses) {
    return async (email) => {
      console.log(`\nEmail to ${email.to}: ${email.subject}\n\n${email.text}`);
    };
  }
  return async (email) => {
    await ses.send(
      new SendEmailCommand({
        FromEmailAddress: settings.emailFrom,
        Destination: { ToAddresses: [email.to] },
        Content: {
          Simple: {
            Subject: { Data: email.subject, Charset: "UTF-8" },
            Body: {
              Text: { Data: email.text, Charset: "UTF-8" },
              Html: { Data: email.html, Charset: "UTF-8" },
            },
          },
        },
      }),
    );
  };
}
