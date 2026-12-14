# CMS implementation and QA
13 December 2026

## Scope
Existing website retained. Add public Resources, article/guides/case-study listing and dynamic detail routes; private CMS; migrate the three industry landing page records into SQLite. Content and research documentation remains a separate pending workstream. No new project claims or invented case studies published.

## Results
- Node syntax checks passed.
- Automated HTTP tests in test-cms.mjs: all 8 pre-existing routes and 4 new listing routes; product API and contact product preselection; unauthenticated access rejection; editor/author permissions; CSRF rejection; private article and industry drafts; escaped script payload; authenticated preview; publish and archive; immutable published slug; home resources, search, sitemap; media access restrictions. Tested in disposable database; no real email or deployment.
- Browser: Resources page rendered at 1440x900 and 375x812; no detected horizontal page overflow, CTA within viewport. Admin setup page visible. Separate synthetic test instance: administrator sign-in, dashboard with 3 existing pages, new article editor rendered, 44 px publishing controls and no detected horizontal overflow at test size. Saved a synthetic draft and opened authenticated preview.
- Remaining: production deployment, HTTPS and proxy security/rate limits, full accessibility and cross-browser audit, backup/restore rehearsal, real mail delivery test. No third-party package download; native structured block editor used instead of React/TipTap. User accounts and database are intentionally excluded from deliverable.

## Run locally
Node 24 LTS; node server.mjs; open /admin; create the initial admin on first local launch. See README.md for configuration and deployment.
