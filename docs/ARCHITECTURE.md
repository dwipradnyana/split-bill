# Split Bill: architecture and flow

Rules behind the diagrams: `REQUIREMENTS.md`. For the interactive versions, download the `.html` files and open them in a browser.

## Architecture

![Split Bill architecture: the app on the bill maker's phone, its server code on Vercel, and the services it uses](diagrams/architecture.svg)

Interactive: [architecture.html](diagrams/architecture.html)

- Bills stay in the maker's browser. A bill reaches the server only when the maker creates a link.
- The bill page (`/b/...`) never loads analytics.
- Daily totals are one number per day, on the live site only (NFR-12c).

## User flow

![Split Bill user flow: scan or type a bill, then Setup, Items, Extras, Summary and Share](diagrams/user-flow.svg)

Interactive: [user-flow.html](diagrams/user-flow.html)

## Changing a diagram

The diagrams are made with [Archify](https://github.com/tt-a1i/archify) 3.4.0 from the `.json` files in `diagrams/`. Edit the `.json`, then run Archify's `finalize` and `export-svg` again.
