// Picks the language, remembers it, and keeps everything on the page in it.
// The texts themselves are in texts.js.

/* global document, window -- this file runs in the browser */

import { fillText, texts } from "./texts.js";

const storageKey = "pawprint-language";

// The names the switcher's buttons have for screen readers.
/** @type {Record<string, string>} */
const buttonNames = { en: "EN – English", hu: "HU – Magyar" };

let language = "en";

// For each element with a text: how to write that text again in another language.
/** @type {Map<Element, () => void>} */
const updates = new Map();

/**
 * The saved choice wins, then the browser's language, otherwise English.
 *
 * @param {string | null} saved the language chosen earlier, if any
 * @param {string} browserLanguage like "hu" or "en-GB"
 */
export function chooseLanguage(saved, browserLanguage) {
  if (saved !== null && Object.hasOwn(texts, saved)) return saved;
  const base = browserLanguage.toLowerCase().split("-")[0];
  return Object.hasOwn(texts, base) ? base : "en";
}

export function currentLanguage() {
  return language;
}

/**
 * A text in the current language.
 *
 * @param {string} key
 * @param {Record<string, string | number>} [values]
 */
export function text(key, values) {
  return fillText(language, key, values);
}

/**
 * Runs `update` now, and again whenever the language changes.
 *
 * @param {Element} element the element that `update` writes to
 * @param {() => void} update
 */
export function keepTranslated(element, update) {
  updates.set(element, update);
  update();
}

/**
 * Shows a text in an element, and keeps it in the current language.
 *
 * @param {Element} element
 * @param {string} key
 */
export function setText(element, key) {
  keepTranslated(element, () => {
    element.textContent = text(key);
  });
}

/** @param {Element} element */
export function clearText(element) {
  updates.delete(element);
  element.textContent = "";
}

/**
 * Shows the error the server sent, or a general one if it sent none we know.
 *
 * @param {Element} element
 * @param {{ code?: string }} body the server's reply
 * @param {string} generalKey
 */
export function setServerError(element, body, generalKey) {
  const known = body.code !== undefined && Object.hasOwn(texts.en, body.code);
  setText(element, known && body.code ? body.code : generalKey);
}

// Browsers can be set to block storage. The switcher then still works, but the
// choice is forgotten when the page closes.
function savedLanguage() {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

/** @param {string} chosen */
function saveLanguage(chosen) {
  try {
    localStorage.setItem(storageKey, chosen);
  } catch {
    // Nothing to do: see above.
  }
}

/** @param {string} chosen */
function showLanguage(chosen) {
  language = chosen;
  document.documentElement.lang = chosen;
  for (const [element, update] of updates) {
    // Forget elements that are gone, like a dog that was deleted.
    if (element.isConnected) update();
    else updates.delete(element);
  }
}

// Fills the empty switcher in the page with one button per language.
function addSwitcher() {
  const switcher = document.querySelector(".languages");
  if (!switcher) return;
  keepTranslated(switcher, () => switcher.setAttribute("aria-label", text("language")));
  for (const code of Object.keys(texts)) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = code.toUpperCase();
    button.setAttribute("aria-label", buttonNames[code]);
    button.addEventListener("click", () => {
      saveLanguage(code);
      showLanguage(code);
    });
    switcher.append(button);
    keepTranslated(button, () =>
      button.setAttribute("aria-pressed", String(code === currentLanguage())),
    );
  }
}

// Called once by each page, before it shows anything else. Elements in the
// page's HTML say which text they hold with data-text="...".
export function startLanguage() {
  language = chooseLanguage(savedLanguage(), navigator.language);
  document.documentElement.lang = language;
  document.querySelectorAll("[data-text]").forEach((element) => {
    setText(element, element.getAttribute("data-text") ?? "");
  });
  addSwitcher();
  // The Back button can bring back a page as it was left, in the old language.
  window.addEventListener("pageshow", () => {
    const chosen = chooseLanguage(savedLanguage(), language);
    if (chosen !== language) showLanguage(chosen);
  });
}
