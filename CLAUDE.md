@AGENTS.md

# Split Bill: project notes

- Product spec: `docs/REQUIREMENTS.md`. Build plan and decisions: `docs/DEVELOPMENT_PHASES.md`.
- **Money is always integer minor units** (`number` of the smallest currency unit). Never use floats for amounts (FR-39).
- All split math lives in `src/lib/calc/`: pure TypeScript, no React/Next imports, fully unit tested (NFR-9).
- All UI text goes in `src/i18n/en.ts` (NFR-13).
- Mobile-first: design for 360–430 px, tap targets ≥ 44 px, main action in `StickyActionBar`.
- Before committing, run `npm run check`.
