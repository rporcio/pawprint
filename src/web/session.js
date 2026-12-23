// What the pages need to know about being signed in. Used by the home page and
// the dog page; the sign-in page itself is sign-in.html.

/* global document, location, alert -- this file runs in the browser */

import { text } from "./language.js";

/**
 * Like the browser's own fetch, but goes to the sign-in page if the server says
 * nobody is signed in (any more).
 *
 * @param {string} url
 * @param {RequestInit} [options]
 * @returns {Promise<Response>}
 */
export async function fetchDogs(url, options) {
  const response = await fetch(url, options);
  if (response.status === 401) {
    location.assign("/sign-in");
    // Never finishes, so no error flashes by while the sign-in page opens.
    return new Promise(() => {});
  }
  return response;
}

// Makes the page's "Sign out" button work.
export function startSignOut() {
  document.getElementById("sign-out")?.addEventListener("click", async () => {
    try {
      const response = await fetch("/api/auth/sign-out", { method: "POST" });
      if (!response.ok) throw new Error("Server said " + response.status);
      location.assign("/sign-in");
    } catch (error) {
      alert(text("could_not_sign_out"));
      console.error(error);
    }
  });
}
