# Koinonia Experience — subdomain site

The annual family conference of Christ Connect Family Church. Intended for `koinonia.<church-domain>`.

    node build.js                 # index.html + k24.html + k25.html + k26.html
    python3 -m http.server 8526   # or the registered preview `koinonia-site`

Light "poster paper" theme taken from the Koinonia posters: warm grey ground `#EEEDF0`, orange `#F15A29` headline, navy `#0E0077` script and type; hero, edition cards and closing band stay photographic and dark. Site title: Koinonia Experience.
Type: Bricolage Grotesque (KOINONIA wordmark, 800) + Newsreader italic ("Experience" script, as on the posters) + Instrument Sans.
Assets are copies from `../ccfc-site/assets` (fonts, logo cut-outs, Koinonia 25 stills, hero loop).

## Editions (edit `EDITIONS` in build.js)
- **K24**: 21 to 22 December 2024, Ibex Hill opposite Chainda Legacy Academy (from the church's registration form). 99 curated photos at `/k24-photos` (from the info@ccfczambia.org Drive folder "Koinonia 24' Pictures"); videos still to be supplied.
- **K25**: 19 to 21 December 2025, Grace Exploits Event Center, Chainama; "Going Deep and Multiplying"; 5 speakers; 2 Worship Connect videos; K200 / USD 10.
- **K26**: 18 to 20 December 2026, Lusaka. Theme: The RESET (Psalm 51:10-12, Isaiah 43:18-19, 2 Corinthians 5:17); the live text comes from the `k26_*` site settings. Registration form mirrors the church's Google Form (same questions, entry IDs in `GFORM`), submits to Google Forms via a hidden iframe and to Supabase `registrations` when the main site's config is filled. Swap `GFORM.action` and `entry` for the K26 form once the church creates it.

`?cap=1&y=<px>` capture mode and `./shot.sh` work as on the main site. `k25.html?lb=<videoId>` opens a video.
Set `MAIN` in build.js to the church's main domain once registered (currently a placeholder).

## Brand kit (2026-09-13)
Colours: Koinonia Orange #FB7624, Fellowship Blue #013E87, Covenant Gold #886C2B (lighter #C9A54A on dark), Deep Navy #0A203D, Warm Stone #EEECE6, Pure White. Type: Bebas Neue (display, all caps), Montserrat (supporting), Great Vibes (accent script), self-hosted in assets/fonts. Logo lockups are vector SVGs rebuilt from the brand kit: `assets/logo/koinonia-stacked.svg` (primary, hero and next edition) and `koinonia-horizontal.svg` (nav and menu), each with a `-light` variant for light grounds. The crescent is geometric, KOINONIA is Bebas Neue outlines, and the Experience script is traced from the brand kit artwork. Emblem favicon rendered from the K mark. Tagline "Deep in Christ. One in Fellowship. Sent to Multiply." on the hero and footer; four pillars and purpose sections on the home page; annual lockup (year + theme) on the next edition page; Koi 26' theme "Abide and Bear Fruit" lives in site_settings k26_theme.

## Photo galleries (k24, k25)
- `tools-k25-photos.py <edition> stage <zip|folder>...`: EXIF/GPS strip, max 2000px, sharpness and look-alike data in `assets/src/<ed>/stage.json`.
- `... <edition> sheets`: numbered contact sheets for picking.
- `... <edition> publish-list names.json`: writes `assets/<ed>/{photo,mid,thumb}` and `<ed>-photos.json`. names.json can be a list, or `{"Section": [names]}` for story sections.
- Without an edition the tool runs k25, as before.
- `build.js` `EDITIONS.<ed>.photos` configures the photos page, the Moments tiles and the download prefix. `js/site.js` `photos()` reads its settings from data attributes.
- Source zips, staging and sheets live in git-ignored `assets/src/`.

## Program interactions
The program uses a React component in `src/program.jsx` for Day 1–3 navigation and the Simplified/Detailed toggle. Scrolling down or up automatically updates the highlighted day while all three schedules remain in a continuous flow. It preserves the selected day when changing detail level and supports arrow keys, Home and End. The existing site styles provide the visual theme; transitions respect reduced motion.

After editing the component, run `npm ci` then `npm run build:program`. Commit the generated `program-page.js` and program HTML alongside the source so static hosting can serve the page without a runtime build.

## Koi 26 day stories

Open /live or /live?day=2. The cover uses the K26 dates from the site build. The database independently checks 18 to 20 December 2026 in Africa/Lusaka. Keep both in sync if dates move.

The migration in supabase/migrations targets the existing CCFC project with profiles, member_cards and current_role. It creates a private k26-stories bucket and k26_stories table. Apply through the approved release process before enabling the page. Public access starts on 18 December 2026 at 00:00 Lusaka time. From 21 through 27 December only replay is available. At 00:00 on 28 December /live redirects to /k26-archive with the selected day preserved. The archive requires an authenticated member or staff profile. Both story and object reads use database policies. Verify storage.allow_only_operation support and existing bucket policies on staging before release. Anyone can watch and post during the current day without creating an account, signing in, paying or checking in. There is no identity or attendance verification. Official Updates remain separate.

The gallery shows the full day grouped by programme session and refreshes every 15 seconds. Replay follows programme order. The live day puts the latest sessions first. Attendee stories remain available for replay. A private key stored in the posting browser allows withdrawal. Clearing browser data loses that ability. Leaders and admins can also withdraw posts. Withdrawn IDs stay reserved. Private downloads use the Storage API directly. The site cannot recall files people have already saved. Staff should clean up unused, withdrawn and incomplete media through the Storage API. Files are limited to 25 MiB each. There is no scheduled purge or overall storage quota in this migration. Check storage capacity, abuse controls and retention before launch. Public uploads can consume the free storage allowance.

On localhost and 127.0.0.1 only, the preview stores stories in IndexedDB in the current browser and never sends them to Supabase. Gallery uses the system file picker. Camera requests browser camera access on mobile and desktop and provides Photo and Video modes. Recording requests microphone access and stops after 60 seconds or near the existing 25 MiB file limit. Browsers without live camera access can use the native photo or video picker. Gallery accepts existing photos and videos. Hosting permissions permit camera and microphone access only on the Live page; verify on iOS, Android and desktop before release.

Run node supabase/tests/day.cjs with @electric-sql/pglite available on NODE_PATH for isolated policy checks against a disposable database. No hosted credentials are required.

The Live page uses the Koinonia 26 Program at a Glance in LIVE_PROGRAM in build.js. Times are scheduled in Lusaka. The composer suggests the current slot and lets the poster choose when the media was captured. The viewer shows the scheduled range, not an invented capture time. Unassigned items appear under Around the conference.

Keep real media in private Storage. Never include story files in static assets. Local replay during Koi 26 offers a browser-only preview where a batch of files can be assigned to a past session without publishing.

The Live composer, filter controls, camera controls, download controls and interaction motion are built from src/live-ui.jsx. Run npm ci, npm run build:live, then node build.js after editing the React source. Commit the generated js/live-ui.js and HTML.
