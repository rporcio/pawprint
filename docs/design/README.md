# Pawprint design guide

How Pawprint should look: a warm scrapbook about your dog. Use this guide for any
change to a page, and reuse the building blocks below before inventing new ones.

The images show the look. The small web pages next to them, with their shared
[scrapbook.css](scrapbook/scrapbook.css), hold the exact sizes, spacing and
colours; open one in a browser to see it at any width. They are drawings for
reference, not part of the app, and all dogs in them are made up.

## Colours

| Use                                 | Colour    |
| ----------------------------------- | --------- |
| Page background, pink               | `#ffd3cb` |
| Text                                | `#3a1822` |
| Main accent: buttons, links, labels | `#a81f45` |
| Placeholder and highlights, yellow  | `#ffe27a` |
| Tape                                | `#ffeb9c` |
| Form field borders                  | `#b98a90` |
| Panels                              | `#ffffff` |
| Errors                              | `#b00020` |

## Fonts

- **Baloo 2**, bold: headings and dog names
- **Nunito**: everything else
- **Patrick Hand**: photo captions only

The reference pages load these from Google Fonts. The app itself should keep its
own copies, so it loads nothing from other websites.

## Building blocks

- **Instant photo**: white frame, soft shadow, slight tilt, a strip of yellow tape
  on top and the dog's name as a handwritten caption. Without a photo it shows the
  paw print.
- **Panel**: white with large rounded corners. Holds forms and messages.
- **Buttons**: pill-shaped. Filled for the main action, outlined for a secondary
  one, underlined text for Delete.
- **Form**: labels above the fields; short fields side by side when there is room.
- **Error**: red bold text in a red outline, on white.
- **Message**: a centred sentence in a panel, for loading, empty and "not found".
- **Language switcher**: a white pill with EN and HU, the current one filled. Every
  page has it at the top right; on a phone, the home page puts it above the title.

- **Taped card**: white with square corners and a strip of tape, with the paw print
  and "Pawprint" on yellow at the top. Only for the sign-in page.
- **Sign out**: underlined text to the left of the language switcher, on every page
  except the sign-in page. On a phone, the two get a row of their own at the top.

## Rules for every page

- Works at 390px wide without scrolling sideways, and up to about 1120px wide
- Buttons and form fields are at least 44px high
- Text has a contrast of at least 4.5:1, and keyboard focus is clearly visible

## Screens

### Home page

![Home page with two dogs shown as instant photos](scrapbook/home-desktop.png)

![Home page on a phone, one dog below another](scrapbook/home-phone.png)

### Home page with the add form, a form error and a delete error

![Add form open in a white panel, with errors shown](scrapbook/home-form-desktop.png)

### Home page without dogs

![Message saying there are no dogs yet](scrapbook/home-empty-desktop.png)

### Dog page

![Dog page with the photo on the left and details on the right](scrapbook/dog-desktop.png)

![Dog page on a phone, photo above the details](scrapbook/dog-phone.png)

### Editing a dog

![Edit form in a white panel](scrapbook/dog-edit-desktop.png)

### Dog not found

![Message saying the dog was not found](scrapbook/dog-not-found-desktop.png)

### Language switcher

Every page has the switcher. The images above were made before it was added, so
they don't show it.

![Home page in Hungarian, with the switcher next to the add button](scrapbook/home-hungarian-desktop.png)

![Home page in Hungarian on a phone, with the switcher above the title](scrapbook/home-hungarian-phone.png)

![Dog page in Hungarian, with the switcher at the right of the first row](scrapbook/dog-hungarian-desktop.png)

![Dog page in Hungarian on a phone](scrapbook/dog-hungarian-phone.png)

### Sign-in page

![Sign-in page: a taped card asking for an email address](scrapbook/sign-in-desktop.png)

![Sign-in page on a phone](scrapbook/sign-in-phone.png)

The card after asking for a link, after opening the link, and when the link is no
good. The page shows only one at a time.

![The three other states of the sign-in card](scrapbook/sign-in-states-desktop.png)

### Sign out button

The images further up were made before it was added, so they don't show it.

![Home page in Hungarian, with Sign out left of the switcher](scrapbook/home-sign-out-desktop.png)

![Home page on a phone, with Sign out and the switcher above the title](scrapbook/home-sign-out-phone.png)

![Dog page in Hungarian, with Sign out left of the switcher](scrapbook/dog-sign-out-desktop.png)

![Dog page on a phone, with the way back on its own row](scrapbook/dog-sign-out-phone.png)

### Sign-in email

Many email apps show a standard font instead of ours.

![Email with a button to sign in, in a white panel on pink](scrapbook/sign-in-email-desktop.png)
