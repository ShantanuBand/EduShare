# 11. UI/UX Testing Report

## Scope & Browsers Tested
- **Google Chrome**: `PASS` (all E2E journeys, responsive checks, screenshots captured)
- **Microsoft Edge**: `PASS` (cross-browser login smoke verified)
- **Mozilla Firefox / Safari WebKit**: `BLOCKED` (not installed on Windows host)

## Responsive Viewport Matrix (`tests/master-e2e-audit.mjs`)
All 10 requested viewports verified with zero horizontal overflow (`scrollWidth === innerWidth`):
- `320px`, `360px`, `375px`, `390px`, `414px` (Mobile)
- `768px`, `1024px` (Tablet / Small Laptop)
- `1280px`, `1440px`, `1920px` (Desktop)

## Functional UI Checks
- All 15 named routes render cleanly without `404` or blank screens (`tests/e2e-playwright.mjs`).
- GitHub Dark Dimmed palette (`rgb(28, 33, 40)`) consistent across app; light-themed `/login` & `/register`; light/dark toggle inside AI Chat Studio & Floating Widget.
- EN ↔ मराठी i18n switcher translates navigation & hero into Devanagari (`tests/e2e-playwright.mjs`).
- Single global floating AI launcher (`[data-testid="ai-floating-launcher"]`) expands on desktop and goes full-screen on mobile (`tests/ai-e2e-playwright.mjs`).
- Resource Detail in-app PDF preview, zoom, fullscreen, download, ratings, comments, bookmarks, and PYQ Analyzer verified.
