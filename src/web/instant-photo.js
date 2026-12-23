// Builds a dog's instant photo: a white frame with the dog's name as a
// handwritten caption. Used by both pages. There are no photos yet, so every
// dog gets the same paw print. The colours come from styles.css.

/* global document -- this file runs in the browser, not in Node.js */

import { keepTranslated, text } from "./language.js";

const pawPrint = `
  <svg viewBox="0 0 100 100" role="img">
    <rect class="paw-background" width="100" height="100" />
    <g class="paw">
      <ellipse cx="27" cy="47" rx="8" ry="11" transform="rotate(-24 27 47)" />
      <ellipse cx="42" cy="32" rx="8.5" ry="12" transform="rotate(-7 42 32)" />
      <ellipse cx="59" cy="32" rx="8.5" ry="12" transform="rotate(7 59 32)" />
      <ellipse cx="74" cy="47" rx="8" ry="11" transform="rotate(24 74 47)" />
      <path d="M50.5 48C39 48 27 63 29 73C31 82 41 79 50.5 79C60 79 70 82 72 73C74 63 62 48 50.5 48Z" />
    </g>
  </svg>`;

/**
 * @param {string} name the dog's name
 * @returns {HTMLElement}
 */
export function instantPhoto(name) {
  const photo = document.createElement("div");
  photo.className = "photo";
  const frame = document.createElement("div");
  frame.className = "frame";
  frame.innerHTML = pawPrint;
  const drawing = frame.children[0];
  keepTranslated(drawing, () => drawing.setAttribute("aria-label", text("no_photo")));
  const caption = document.createElement("div");
  caption.className = "caption";
  caption.textContent = name;
  // The name is also next to the photo, so screen readers skip this copy.
  caption.setAttribute("aria-hidden", "true");
  photo.append(frame, caption);
  return photo;
}
