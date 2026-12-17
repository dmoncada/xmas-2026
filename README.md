# Our Christmas Puzzle · 2026

A small advent calendar for a 1,008-piece Christmas jigsaw. The board is arranged in four rows and six columns, numbered down each column. Each revealed section contains a fine seven-row, six-column grid.

## Preview locally

From the project directory, run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open <http://127.0.0.1:8000/>. The site is configured to use the connected Supabase project. For a local demo, temporarily clear the three values in `docs/config.js` and unlock editing using the password `advent`. Demo progress is saved in the browser's local storage, and the editing session is kept in session storage.

## Supabase setup

The Advent Supabase project is configured. It has a single confirmed admin user (`advent-admin@example.com`) and 24 progress rows. The admin password is managed in Supabase Auth.

For a new Supabase project:

1. Create a Supabase project.
2. In Authentication → Users, create a confirmed email/password user for the shared admin. Copy that user's UUID. Disable public user sign-ups if this project is dedicated to the calendar.
3. In `schema.sql`, replace **both** occurrences of the admin UUID with the new admin user's UUID. Run the SQL in the project's SQL Editor. It creates and seeds the 24 progress rows, grants public read access and admin-only updates, and enables real-time updates.
4. In `docs/config.js`, set `supabaseUrl`, `supabasePublishableKey` and `adminEmail` using the project URL, publishable API key and the admin's email address. These are public configuration values. Keep the admin password in Supabase Auth and the secret API key out of the site.
5. Launch the local preview again to use the connected mode. The latest progress will load from Supabase, and card flips will be saved and synchronized across viewers.

## Publish with GitHub Pages

Push the project to a GitHub repository. In Settings → Pages, select **Deploy from a branch**, the desired branch, and the `/docs` directory. The published site uses the same Supabase configuration as the local preview.

The countdown targets midnight on December 25, 2026 in the America/Los_Angeles time zone.
