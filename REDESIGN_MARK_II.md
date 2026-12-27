# SL Mini Golf Association — LUMAROZ Mark II
## Scope and baseline
Client: SL (Super Legends) Mini Golf Association; founder/owner Suyash Lahane.
Design and development: Chaitanya Payghan | LUMAROZ, independent creator studio.
No change of ownership, no claim of LUMAROZ ownership, no DEXTER integration.
Original restore point: `restore/pre-lumaroz-mark-ii-2026-12-27` at `f091165aa6a53b7efd7a81dd3fad2ea76cb15eea`.
Development branch: `redesign/lumaroz-mark-ii`. Main remains the production branch; do not merge or dispatch deployment until reviewed and approved.
## Creative direction
**Course & Chronicle** — an editorial sports platform, with restrained deep forest, obsidian, porcelain, emerald and champagne. Medals and competition levels retain their established semantic colors.
Keep the SL identity, actual photos, verified data, player profile links and accessibility. LUMAROZ is an attribution, using its approved Concept 75 mark on a compact studio credit. Equal owner/developer recognition.
## Work sequence
1. Complete first pass: public design tokens, navigation, button styles, Top 7 heading and footer credit. Status: initial implementation, pending browser review.
2. Reimagine home as readable first paint, cinematic optional experience, event/news discovery, data-derived community scorecard and equally presented credits. Avoid mandatory introduction gate; reduced-motion and low-power fallback.
3. Players: preserve Top 7, search, categories, districts, detail routes and medal data; restructure the directory for fast scanning and accessible filtering. Never synthesize player records.
4. Officials/districts: clear responsibilities, independent branding, real photos. Articles and Updates: editorial hierarchy, readable metadata, feed and event ICS intact. Gallery: real albums, keyboard-accessible lightbox. Social and Contact: clear paths, verified links and existing forms.
5. Admin: preserve roles, authentication, audit log, position locks, CRUD/publish/analytics and D1 data. Any admin redesign is a separate UI pass; do not rewrite authorization or migrations for aesthetic changes.
6. QA: typecheck/build with a local content snapshot; desktop/tablet/mobile at 1440/1024/768/390/320; headings, keyboard, reduced motion, WebGL failure, search/filter, profile links, albums, contact forms, APK links, deployment and admin flows. Verify no change to data. No forced deploy.
## Recovery
Git restore branch preserves repository files/history, not live D1 content or repository/Cloudflare secrets. The existing content export workflow writes an archive to a GitHub release: do not invoke it while the repository is public. Arrange a private backup of live content/photos and preserve existing credentials securely before deployment or ownership migration. Do not copy secrets into source.
## Validation state
Initial changes are intentionally CSS-focused and confined to this development branch. No production deployment, migration, database change or release. Full local checkout could not be completed in the current environment because of a TLS certificate validation failure; visual and runtime validation remain required. 

Static validation: balanced CSS delimiters, valid SVG XML, and sampled foreground/background contrast ratios from 7.21:1 to 17.63:1. This is not a substitute for browser rendering or complete accessibility testing.
