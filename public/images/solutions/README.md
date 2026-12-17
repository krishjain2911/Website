# Solutions Image Convention

Drop media files into `public/images/solutions/<slug>/` and they are picked up automatically at build time — no code or `.md` edits required.

## Folder Convention (`public/images/solutions/<slug>/`)

| File / Folder | Purpose | Notes |
| --- | --- | --- |
| `card.(webp\|png\|jpg\|svg)` | Thumbnail everywhere (Solutions menu, home rail/grid, OG image fallback) | Preferred order: `.webp`, `.png`, `.jpg`, `.jpeg`, `.svg`. Falls back to the neutral placeholder if missing. (Non-SVG `card.*` is used for `og:image` fallback.) |
| `hero/NN-name.(webp\|png\|jpg\|gif)` | Right-side hero image or auto-rotating slideshow | Optional. Sorted naturally by file name. 1 image renders centered in the hero card; 2+ images auto-rotate every 4s (crossfade, arrows, dots, touch swipe). Click opens fullscreen in the lightbox. Sonakshi keeps its existing avatar unless a `hero/` folder is added. |
| `workflow.(webp\|png\|jpg\|svg)` | Stage 1 workflow diagram (`How it flows today`) | Optional. Rendered at the end of Stage 1; opens fullscreen in the lightbox. |
| `screenshot-1..3.(mp4\|webm\|webp\|png\|jpg\|gif)` | Stage 3 featured viewer (landscape) or phone-frame row (portrait) | Optional. Used when `gallery/` has fewer than 2 files. Matching `<name>.jpg` acts as the video poster rather than a separate slide. |
| `screenshots.json` | Labels for `screenshot-1..3` thumbnails | Optional map `{ "screenshot-1.png": "Label" }`. Defaults to `View 1/2/3`. |
| `gallery/NN-name.(webp\|png\|jpg\|gif\|mp4\|webm)` | Stage 3 3D coverflow carousel | Optional. Wins over `screenshot-1..3` whenever `gallery/` contains 2+ files (sorted naturally). Matching `<name>.jpg` serves as poster for video slides. |
| `gallery/captions.json` | Captions for `gallery/` slides | Optional map `{ "01-name.png": "Caption" }`. |
| `loops/<name>.(mp4\|webm\|gif\|webp)` + `<name>.jpg` | Stage 3 auto-detected looping videos | Optional. Rendered below Stage 3 screenshots/gallery; `<name>.jpg` acts as the video poster. Optional `loops/captions.json`. |

- Demo videos continue to be configured via `stage4.youtubeUrl` in each solution's `.md` file (`src/content/products/<slug>.md`).
- Card crop overrides (such as Sonakshi's portrait framing) use `imagePosition` in frontmatter.

## Current Assets by Solution

| Slug | `card.*` | `workflow.*` | `screenshot-1..3` | `gallery/` | `loops/` | Other |
| --- | --- | --- | --- | --- | --- | --- |
| `ask-me-anything` | `card.webp` | — | — | — | — | — |
| `clm` | `card.webp` | — | — | — | — | `image2.png` |
| `dispatch-operations-management` | `card.jpg` | — | `screenshot-1.png` | — | — | — |
| `dms` | `card.webp` | — | — | — | — | — |
| `enquiry-to-quotation` | `card.jpg` | `workflow.png` | `screenshot-1.png` | `Ambiguity_Resolve.png`, `Dashboard.png`, `Ready_to_send_quotation.png` | — | — |
| `first-minute-lineup` | `card.png` | — | `screenshot-1.mp4`, `screenshot-2.mp4`, `screenshot-3.mp4` | — | — | — |
| `smart-dock` | `card.webp` | — | `screenshot-1.png` | `screenshot-1.png` .. `screenshot-4.png` | — | — |
| `sonakshi` | `card.webp` | — | `screenshot-1.png`, `screenshot-1.webp` | — | `sonakshi-admin-upload.*`, `sonakshi-product-cards.*` | `sonakshi-avatar@2x.png`, `sonakshi-avatar@2x.webp` |
| `sovereign-ai` | `card.webp` | — | — | — | — | — |
| `vernacular-documents` | `card.svg` | — | — | — | — | `hero.png`, `hero.webp` |
| `whatsapp-journeys` | `card.webp` | — | — | — | — | — |
