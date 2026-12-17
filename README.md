# Snap Stories booking site

React + Vite booking site. Booking details are prepared in the browser and opened in WhatsApp for the customer to review and send to the Snap Stories team. No booking backend or booking API is required.

## Run locally

Install dependencies and start Vite:

```sh
npm install
npm run dev
```

Open `http://localhost:3000`.

## WhatsApp booking flow

1. Complete the booking form and select **Confirm Booking Request**.
2. The site synchronously opens WhatsApp to `+91 8247432669` with a prefilled message containing the booking ID, customer contact details, event, package, date and time, guest count, venue, address, Google Maps link, and notes.
3. Review the message and tap **Send** in WhatsApp. The site cannot send the message on the customer's behalf.
4. Step 6 has **Send via WhatsApp** to reopen the same prefilled message, **Call Snap Stories**, and **Return to Home**.

The message uses WhatsApp bold formatting and is limited to 1,500 characters. Long values are shortened to fit.

## App environment values

Copy `.env.example` to `.env` only if you need to configure the existing Gemini or AI Studio app values. WhatsApp booking does not require a token, server, or environment variables.

## Static content while CMS editing is paused

The public site reads its site-owned catalog from the repository. Booking still opens a prefilled WhatsApp message. The admin route shows a maintenance notice instead of accepting logins or uploads. Monthly Gallery stays accessible, but previously uploaded albums, edits, and media are not automatically copied to the public site.

Before switching production, compare the bundled catalog with the approved live content and export the existing records and media references for migration. Keep existing private media private. No hosted data or media should be deleted during this transition.

Run `npm run lint && npm run build` to check TypeScript and build the site. For the browser checks, install Playwright in your test environment and run `tests/public-static.e2e.cjs` and `scripts/test-booking-mobile.cjs` against a local preview.
