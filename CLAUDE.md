# Sicily Manganaro — Portfolio (2026 redesign)

Rebuild of sicilymanganaro.com. Designs live in Figma; code implements them.

## Stack
- Plain HTML / CSS / JS, no build step. Hosted on GitHub Pages.
- One `.html` file per page at the root; shared styles in `css/style.css`, scripts in `js/main.js`.
- Assets in `assets/images`, `assets/videos`, `assets/fonts`.
- Preview: `python3 serve.py` → http://localhost:8080 (GitHub-Pages-like: missing pages get `404.html`, no caching). Opening files directly (`file://`) can't show the custom 404.

## Favicon
- The tab icon is the SM logo (`assets/images/logo-sm.svg`): `favicon.svg`, `favicon.ico` and `apple-touch-icon.png` (on #fcfcfc) at the root, linked right after `<title>` on every page (in `404.html`, after its `<base>` script). New pages need the same three `<link>` tags.

## Link previews
- Every page but `404.html` has Open Graph / Twitter tags right after its description (or after the favicon links on the lock pages): its own title and description, and the same image, `assets/images/og-image.png` (1200×630, the hero desk illustration and doodles composed at their hero positions on #fcfcfc). New pages need the same block with absolute `https://www.sicilymanganaro.com/` URLs.

## Rules
- Header nav (2026-12-18, Figma 834:9796): `.site-header` runs 1226 wide (x 110 at 1440), wider than the 1022 content column, on every page that has it; everything else keeps the 1022 column.
- Match the Figma frames closely (spacing, type, color). Pull tokens into `:root` in `style.css`.
- Never create original art, icons, or fonts — Sicily provides all assets. Use a clear placeholder and ask if something is missing.
- Ask before inventing interactions/animations the designs don't specify.

## Publishing
- Every page links `css/style.css?v=…` and `js/main.js?v=…`. GitHub Pages lets browsers cache files for 10 minutes, so a push that changes the CSS or JS must bump that number on every page (e.g. `sed` it to the current `date +%Y%m%d%H%M`), or visitors can get the new HTML with the old CSS and the page breaks.
- Launched 2026-10-12: this project is the live site. `origin` is `sicilyrose4/SicilyManganaroPortfolio` (GitHub Pages from `main`, custom domain via `CNAME` → `www.sicilymanganaro.com`). Pushing `main` publishes.
- The previous site's history is kept in the repo (merged in at launch); `~/Documents/sicily` is the old working copy.

## Password-protected projects
- `workshop-locked.html` is the gate for the Workshop project (password stored base64 in `PROJECT_PASSWORDS` in `js/main.js`; not written here because this repo is public). A correct entry sets `sessionStorage['unlocked:workshop']` and goes to `workshop.html`.
- When `workshop.html` is built, put this first in its `<head>` so it can't be opened without unlocking, and point the Workshop card on the home page at `workshop.html`:
  `<script>try { if (!sessionStorage.getItem('unlocked:workshop')) location.replace('workshop-locked.html'); } catch (e) { location.replace('workshop-locked.html'); }</script>`
- This is a light gate only (static hosting): don't publish anything that must stay truly private.
- Lock pages follow Figma 783:9796: "Reveal password", a plain text link under the form (`.lock__reveal`; moved from a dark pill under the padlock that looked busy, no underline, Sicily's call), bursts into particles on click (a canvas drawn by `burst()` in `js/main.js`) and "Password: …" fades in where it was; the password is read from `PROJECT_PASSWORDS`, never written in the HTML. The home cards carry no "Password protected" pill (removed so the gate doesn't scare visitors off).

## Bone Dry case study
- `bone-dry.html` (Figma 340:2951) is a light page on pure white with full-width dark/gray bands. All its styles are the `.bd-*` block at the end of `style.css`; comments there give the Figma y positions.
- Copy is real text. Illustrations and game screens are PNGs cut from the Figma frame at 2x (`assets/images/bone-dry/`); if the Figma changes, re-export the frame at 2x and re-crop.
- Game logic has the same hover magnifier as Workshop's flow (`game-logic-large.jpg`, a 3.6x Figma export of 483:5426 padded to line up with `game-logic.png`; re-make both if the chart changes). On phones it scrolls sideways from the left margin to the screen edge; the recipe cards are hidden, and the Round 2 mood board is cropped to drop its arrow.
- The playable game is embedded in an iframe from `https://sicilyrose4.github.io/bone-dry/` (repo `sicilyrose4/bone-dry`, source in `~/Documents/IXD 432/bone dry`). Updating the game there updates the embed.

## Work page and Bull Stock
- **On hold (2026-10-21):** the Work page is out of the navigation. The home page shows Workshop, Whim, Bone Dry, Social Block, Luna, Drop (in that order; Social Block moved between Bone Dry and Luna 2026-12-21, Bone Dry moved under Whim and Bull Stock removed 2026-12-18, no SEE MORE), and every back link reads BACK TO HOME → `index.html#work`. `work.html` still exists but nothing links to it.
- `work.html` (Figma 200:1898): a grid of 501×276 tiles in `assets/images/work-page/`, cut whole from the Figma frame at 2x. Rebound, Depop and Fizz have no case study pages yet, so their tiles link to `in-progress.html`.
- **Bull Stock is off the live site (2026-12-18):** `bull-stock.html` is kept on this computer only (untracked, in `.gitignore`; last published version in git history at 8a498d8). Its home card and every `.more` / Work-page tile were removed. If it comes back, re-add those (the card markup is in git history).
- `bull-stock.html` has no Figma frame: its layout was approved from a mockup. It shares the Bone Dry `.bd-*` styles plus `.bs-*`. Images come from the group project's Figma file (`ny9fhUlVOT652zelldNh02`), read-only. Home card (Figma 717:8596, last on the page): background gradient, the logo (`assets/images/work/bull-stock-logo.svg`, Figma group 717:8962 with the export's backgrounds stripped) and two phone screens (`bull-stock-home.png` in front, `bull-stock-details.png` behind; 2x crops with their corners rounded, shadows in CSS). Its Try It section has the group's Figma prototype, then the coded prototype (`sicilyrose4.github.io/bull-stock`) with a note under it that Sicily rebuilt it on her own with Claude Code after the group project. Phones: the user journey (`.bs-journey__map`) is a sideways scroller at 1370px that runs edge to edge, starting lined up with the text, with a Swipe hint; the home card's two screens are sized to reach the card's bottom edge. From research to design puts each quote and text above its screen. Wireframes and Initial prototype swap their wide boards (`.bs-wide`) for the three screen groups cut from them (`wires-1..3.png`, `lofi-1..3.png` in `.bs-split`), stacked full width; re-cut both if the boards change.

## In-progress page
- `in-progress.html` (Figma 483:7596) is where any project without a case study leads: the Rebound, Depop and Fizz tiles.
- When a real case study is built, point its tile (and for Workshop, `data-next`) at the new page instead.
- It reuses the home hero doodles (`.doodle`, bobbed by `js/main.js`); the title's three dots type in on a CSS loop (`.wip__dots`).

## Workshop case study
- `workshop.html` is built from Figma 537:5547 ("workshop — expanded draft"); the gate script is first in its `<head>`, and `workshop-locked.html` sends a correct password there (`data-next`). Home card and Work tile still point at the gate.
- Light page on Figma's #faf8f7 (exports have it baked in around their shadows). Styles are the `.ws-*` block at the end of `style.css`.
- Screens are 2x exports in `assets/images/workshop/`. Step rows (`.ws-comp`) place each screen at its Figma position as percentages of the 1022px column; the numbered labels below are real text (`.ws-steps`).
- Spacing is one scale, not Figma's exact y positions (Sicily asked for equal gaps): 120px above and below every divider (measured to the visible screen, not its baked-in shadow), 160px before each sub-heading, 56px from text to its visuals, 64px between step rows.
- Phones (approved 2026-10-21): images stay inside the margins except the hero and the solution calendar, which run off the right edge, and the user flow, which scrolls sideways from the left margin to the screen edge. Step labels sit above their screens (`--o` order), 80px between flows, Before/After labels on top, Cici above the phases, explorations (`.ws-comp--ex`) restacked two-up then one per row.
- The user-flow image has a hover magnifier (`.magnify`, `js/main.js`): a round lens at 3x from `flow-large.jpg`, mouse/trackpad only.

## Phones
- The "Grab your laptop!" screen is gone (removed 2026-10-22 at Sicily's request): every page shows on phones. What's left of it is the `.mgate` bar, which is the phone header below 768px (logo + menu; the approved line→X animation, links About / Contact / Resume) while the desktop header hides. On the dark pages (`.page-dark`: Luna, Drop) the menu button and links are #bbc0cc. Every `<body>` still carries `m-ok`; some phone rules key off it, so keep it on new pages.
- Phone layouts designed so far: `index.html`, `about.html`, `workshop-locked.html`, `workshop.html`, `luna.html`, `bone-dry.html`, `drop.html`, `social-block.html`; the rest (Bull Stock, Work, In progress) show their basic responsive layout until they get one.
- Phone layout follows Figma 300:8611: an 8-column grid (20 gutter, no margin), so content runs from column 2 to 7, `max(20px, 13.141vw)` each side (51.25 at 390). Home hero (Figma 871:9668, Sicily's own edit, 2026-12-29), under 600px: the whole drawing centered on top (247.6 wide at 390), then the headline and note, left-aligned in a centered block; the drawing and gaps shrink on shorter screens so the note stays above the fold. The first project's name must not show on the first screen (her call): the text fits above Safari's bottom bar (`svh`), but the page also shows behind that bar, so the paper starts 36px above the full screen's bottom (`lvh`) and only the torn edge peeks in. The note no longer says "starting in 2027" anywhere (her call). 600–767 keeps text left, drawing right like the larger tablets. Up to 1023px the note always breaks into the frame's three lines (`width: 19.2em`; recheck if its words change). Cards: 287-wide images shortened to 287×360, logo centered on top, screen below running off the right.
- Every page starts with the `.mgate` block (bar + menu); if you add a page, copy it in right after `<body>`.
- About uses the road footer with its email line kept invisible (`.site-footer__contact--spacer`): the road and car are measured from that line, so don't delete it.

## Home page (Figma 855:11816, 2026-12-21)
- Header logo hover (every page with `.site-header`): the SM turns into Sicily's snail (`assets/images/logo-snail.svg`, her own file): `js/main.js` draws both marks in one inline SVG and `.sm-snail` in `style.css` moves the parts (the S becomes the S in the shell). Mouse only; phones keep the SM.
- Hero: the headline is 39.6px (scales down under 1100px wide); on load its words fade in one by one, drifting up slightly (`word-in`, split in `js/main.js`; letters falling in one by one felt too fast and abrupt, her call), then a squiggle draws under "interaction", then a loop around "memorable" (`.mark`). The marks are in Sicily's drawing style, not the frame's smooth lines (her call): grainy pencil pictures in the SM logo's blue (`hero/mark-squiggle.png`, `mark-loop.png`) uncovered by an SVG mask path along them (they loop: draw, hold, undraw; `ink-squiggle` / `ink-loop`). With a mouse, as soon as the headline loads, the pointer over it grows into a pencil (a picture following the mouse, since a real cursor swap was too stark: `hero/pencil-cursor@2x.png`, drawn by Claude in her style at her request) that leaves a grainy blue line that crumbles away after about a second; blue DM Mono Light note with a thin arrow links to `#work`; light blue laptop (`laptop-tint.svg`, multiplied over the lid). Drawing 523.6 wide in the frame. The hero's height (`--h`) and drawing (`--art`) shrink on shorter windows so ~40px of the first project always shows below. Hero and Featured work share the header's 1226 column and left edge.
- The note's arrow bobs down (`note-bob`). Torn paper (2026-12-28, replaced the star row, which is in git history): the hero stays pinned while Featured work slides up over it as a torn sheet (`.has-paper`, `.fw-tear`; edge drawn on a canvas in `js/main.js`, light grain in `style.css`), tilted 1.1deg until it settles (mouse devices only). On touch the sheet doesn't tilt and the hero is `position: fixed` (`.is-held`) with its loops paused while scrolling, because the sticky hero shook in iPhone Safari; she wants the projects to slide over the heading there, so don't just unpin it. From 900px up the first project's panel color runs all the way up to the tear (`--lead` / `--lead-end` on `.has-paper .fw`: change them if the first project changes); below that the tear is plain paper because the text comes first. Tried and rejected: falling doodles (looked like bugs), laptop zoom, one pencil line, a straight cut sheet, a sketchbook page.
- Featured work (`.fw`, `#work`): from 900px up, "Featured work" and the current project's text are sticky in the left column while full-bleed panels scroll on the right; `js/main.js` copies each `.fw-item__head` into the column and fades to whichever panel crosses the middle of the window. Below 900px the "Featured work" heading is hidden (Sicily's call) and each project's text sits above its full-width panel. Panel pieces are placed with `--x/--y/--w` in Figma px of a 1043-wide panel (287-wide on phones, where the panels are 287×260 rounded cards inside the page margins; full-bleed was too big there, Sicily's call). With a mouse, the pointer over a panel becomes Sicily's own cursor doodle in navy with a thin white edge (`.fw-cursor`, `work/cursor-arrow@2x.png`, made from `hero/cursor.png`; 2026-12-29); it turns on its tip to face the way the mouse is moving. Tried and taken out, her call: the word VIEW, colored circles, marker scribbles. Screens: `assets/images/work/featured/`.
- The Whim and Drop panels are not in the Figma frame; they were made from existing assets in the same style and may be replaced by Sicily's own designs. Whim's, Bone Dry's and Luna's screens are clips (`assets/videos/work/`, `data-cover-video`) that play only on screen. Bone Dry's two (`bone-dry-bar`, `bone-dry-pour`) were recorded from the real game run locally in headless Chrome; Luna's three (`luna-buds/stats/plan`) are cropped inside the phone frames of the app walk-throughs, with no shadow; the turtle was taken off Whim's panel (Sicily's call).
- Every page's header, phone menu and footer has a Work link (`index.html#work`), in capitals in the header and footer (same type and spacing; the footer has the LinkedIn icon where the header has Resume); Resume there is plain text with a thin arrow (the About page button keeps the outline pill).

## Home hero motion
- Hero motion (2026-12-19, approved from `hero-motion-test.html`, a local-only test page): her upper body is cut from `desk.png` along the desk top and laptop edge (`desk-body.png` / `desk-blink-body.png`; `desk-rest.png` is the rest, `desk-laptop.png` redraws the lid on top filled with the page color, plus hidden dark fill behind it so no seam shows). It breathes, sways and leans toward the mouse by slanting (skewX) from the desk line; keep it at 1.1deg (2.8 was tried and warped the drawing). The doodles keep their circle: it sways, swells with her breath and shifts toward the mouse as one piece; each doodle wiggles in place and turns accent blue on hover (a mask tint added by `js/main.js`). Doodle positions follow Figma 855:11802. Hero doodles are left out of the one-at-a-time bob (other pages keep it).

## Home hero on tablets
- 768–900px: text left, drawing right (46% wide), heading scaled down; Sicily didn't want the text above the drawing or a stacked layout with empty space. Phones: drawing first, see Phones.

## Home header
- On the home page (`body.page-home`) the header, or the phone bar on phones, is sticky: scrolling down tucks it above the window and scrolling up brings it back (`js/main.js`, `.page-home` rules in `style.css`).

## About page
- `about.html` follows Figma 631:8730. Styles are the `.about*` block at the end of `style.css` (comments give Figma y). The portrait is `assets/images/about/portrait.png` (2x, transparent), with no card or outline. The home hero's doodles float in the empty spaces around the content (`.about-doodles`, positions in px from the 1022 column; side-margin ones hide below 1280px, all hide below 1080px).
- Every About link (header, phone menu, footer) points to `about.html`; on that page the nav marks it with `aria-current="page"` (bold).
- It keeps the site's current header and uses the home page's road footer (email + car).

## Luna case study
- `luna.html` follows Figma 607:22537 ("Luna phase project page 2"). The top (intro, header + collage videos, problem/solution) is the original build; everything below is the `.lv` block: each element sits at its Figma x/y inside the 1022 column in `--px`, so the whole thing scales as one piece.
- **Redone in code (2026-12-18), no longer at Figma positions:** "The app explained" is one row per feature: title and text, then the sketch → final screen side by side at the same height with the site-process arrow between (Sleep stats uses `sleep-stats-top.jpg`, the top of the long screen, with the four charts in a row under it; Calm at night pairs the two screens). "Goals of the site explained" is the same rhythm: two visuals side by side filling the 814 column at equal height, a rule between goals. 128 from heading to visuals, 96 above and below each rule. If regenerating from Figma, keep these two sections as they are.
- That block is generated by a script from the Figma positions (images are 2x exports in `assets/images/luna/v2/`, text is real HTML). If the frame changes, re-read positions and regenerate rather than hand-nudging.
- Section headings (h2) in the `.lv` block are Afronaut; the smaller feature titles (h3) stay DM Sans SemiBold. Afronaut is from (Adobe Fonts, Sicily's web project "portfolio", kit `wej3vzo`, linked in `luna.html`'s head; Regular only, so no bold). It needs her Creative Cloud subscription: if it lapses the headings fall back to DM Sans. A self-hosting license can be bought from Capitalics.
- Motion (`js/main.js`, `.lv-*` in style.css): the Afronaut h2s drift in word by word; each sketch → arrow → screen row (found from the arrows' positions) plays in order: sketch rises, arrow draws left to right, screen rises.
- Video fills in Figma map to `assets/videos/luna/`: Behance 9/10 → app-walkthrough-1/2, the laptop/phone recordings → website-desktop/mobile (cropped inside `.lv__clip`).
- Phones: the `.lv` block becomes a 6-column stack (CSS only, picked by image `src`); bands and loose arrows are hidden. Two parts keep their desktop arrangement, scaled as one piece, inside `.lv__group` wrappers (`display: contents` on desktop, Figma bounds in `--gx/--gy/--gw/--gh`): the website recordings with the two long site strips, and the earbud rendering rows. The header collage and the two walk-through videos are swapped for clips cut from the same footage (`assets/videos/luna/collage-tiles/`, posters in `assets/images/luna/collage-tiles/`, cut with ffmpeg). They live in `.m-col` / `.m-wt` with `data-phone-videos`, so `js/main.js` loads and plays them on phones only. The generated block's HTML order was hand-edited for phones (desktop unaffected, everything is absolutely placed): the two `.lv__group` wrappers; laptop recording before the phone recording; Sleep stats screen right after its sketch, then the charts, then the "Tap Heart Rate…" caption; plus the added "The app explained:" heading and `.m-wt`. Keep these if the block is regenerated.
- Exports carry the page's #111; the floating product renders use `mix-blend-mode: lighten` so they sit on the navy band. Bands are 30% opacity, as in Figma.

## Social Block case study
- `social-block.html` follows Figma 556:6053 ("social block — draft"). Light Workshop look: it reuses the `.ws-*` styles plus the `.sb-*` block in `style.css` (comments give Figma y). Visuals are 2x exports in `assets/images/social-block/`; the initial flow places its six screens, labels and the four drag arrows (`arrow-*.svg`) at their Figma positions (`.sb-flow`), and stacks label-then-screen on phones.
- It's a Workshop internship project, so it shares Workshop's password and unlock: `social-block-locked.html` (same gate, `data-next="social-block.html"`) and the same `unlocked:workshop` check first in its `<head>`.
- Home card (Figma 595:22182) sits between Bone Dry and Luna, and links to `social-block-locked.html`. Its See more tile is `assets/images/work-page/social-block.png` (Figma 692:8041, exported at 1002×552).

## Drop case study
- `drop.html` follows Figma 651:8736 ("drop — draft"), in the Bone Dry / Workshop format on Drop's dark #1c1c1c with the lime #ebffae accent. Styles are the `.dp-*` block in `style.css` (comments give Figma y).
- Visuals are 2x exports in `assets/images/drop/v2/` (the hero is two overlapping screens; boards keep their annotations). Some come from the Drop working file (`MMF58JIeVYs8L0I16zReIs`, read-only): early wireframes, hover states, the See Details overlay.
- "Try it out" embeds the live Figma prototype. The old board images in `assets/images/drop/` are no longer used.

## See more projects (every project page)
- The `.more` carousel (Figma 552:13726) sits at the end of Luna, Drop, Workshop, Social Block, Bone Dry (inside its dark footer band) and Bull Stock. It holds the Work-page tiles for Luna, Drop, Workshop, Social Block, Bone Dry and Bull Stock, minus the page you're on (Social Block sits right after Workshop; Bull Stock is last).
- The tiles span the full content column (lined up with the title and the rest of the page); the arrows sit just outside it. Below 1140px wide the tiles inset 48px so the arrows stay on screen.
- Two tiles show at a time; the arrows (filled circles that turn to an outline on hover) slide one tile and hide when there's nothing more on that side (`js/main.js`). To add a project, add its tile to each page's `.more__track`.
- The back link sits under the carousel (`.more__back`); every back link is just the arrow and text, no circle. Every `.back-link` reads BACK TO WORK, or BACK TO HOME (→ `index.html#work`) if the visitor came from the home page.

## Play page
- **Off the live site (2026-12-18):** Sicily didn't like it. `play.html` and `assets/images/play/` stay on this computer only (untracked and in `.gitignore`; the last published version is in git history at commit 4b6f186), and no page links it. Its styles and code stay in `style.css` / `main.js` (unused on other pages).
- `play.html` is an "infinite canvas" board of Sicily's miscellaneous pieces (`noindex`). Each piece is an `<li>` with `data-title`, `data-tags`, `data-ratio` (w/h) and its image(s) in `assets/images/play/`; `js/main.js` lays them out in columns, repeats them and wraps them as you drag, scroll or zoom (pinch, or Ctrl/⌘ + scroll). Pieces drop into place on load; failed images retry.
- Placement keeps similar pieces apart (kinds guessed from title/tags/alt in `groupsOf()`, plus same first word of the title) and keeps repeats of the same piece two columns away.
- Extra images on a piece: `canvas__alt` (crossfade), `canvas__cyc--1..3` / `--of3` (cycle), `canvas__seq--2..5` (prototype sequence). A piece with several images opens as a swipe gallery with arrows and indicator bars.
- `play-sphere.html` and `play-desk.html` are rejected local prototypes.

## Project info line
- Every case study's intro ends with one line of project info, no labels: e.g. `SOLO  ·  7 WEEKS  ·  CLASS PROJECT` (Luna/Drop `.case__meta`), `.bd-meta` on Bone Dry, Workshop and Social Block (spans so it wraps cleanly on phones), `.wh-meta` on Whim. 12px, 500, 0.08em tracking.

## Whim
- The "Too much doomscrolling" band has the TikTok/Instagram icons scrolling: vertical columns at the sides on desktop and tablet (`.wh-feed`, `social-column.svg`), two horizontal strips along the top and bottom on phones (`.wh-iconrow`, `social-row.svg` = the same four icons side by side).

## Clique case study
- `clique.html` (built 2026-12-21) follows Sicily's Figma draft `zkuNUAAyXII1YwaqHDpEad` (frame 2:11), itself made from her team presentation (`3266lQQgVa809rNLxiIFsg`, read-only). Dark #121212 with lime #d5f8a0; styles are the `.cq-*` block, motion is the "Clique" block in `js/main.js` (`[data-seq]` groups play in order, `[data-words]` drift in word by word). On the home page it is the fourth Featured work panel (`.fw-item--clique`, between Bone Dry and Social Block, her call: three app clips on the background layer of the presentation’s first slide, `work/featured/clique-bg.webp`; Sicily picked it from `clique-home-options.html`, a local-only test page) and the first See more tile on every other project page (`work-page/clique.jpg`).
- Sicily wants motion instead of stills wherever possible: the hero is three recordings of the app, not the title slide. Clips are in `assets/videos/clique/` (posters `assets/images/clique/poster-*.jpg`), filmed from the real app's front end run locally in headless Chrome with made-up teammates and no live data. Older prototypes stay as images. Hero, Solution and Concept sit close together, so each shows something different: the phone clips, the wake-up list (`wake-list.mp4`), the dial alone (`dial.mp4`). Don’t use the "↗" character anywhere (iPhones draw it as an emoji); inline the arrow SVG.
- Structure: live app button, results row and My role under the hero (her three ideas as text only: clips there were too much, her call); the presentation's opening question in big type before Problem; Prototypes 1 and 2 merged into "What testing changed".
- Facts confirmed by Sicily (2026-12-21): 118 people used the live app (test sessions only, not real mornings); 6 weeks; her role was research, prototyping and testing, UI design (not code); the red 4:45 version was hers, and the scoreboard look (the design system), the schedule and the curved time picker were her ideas; testers are okay with the photos; teammates are not named; the ring stops after 10 minutes.
- "Try it out" embeds the live app, `clique-clock.vercel.app`, on desktop; phones get the link only.
