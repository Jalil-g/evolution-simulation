---
name: DNA Evolution Simulator
description: Explore how allele frequencies drift, fix, or vanish across generations.
colors:
  ink-body: "#1b1b1b"
  ink-surface: "#262626"
  text-primary: "#ffffff"
  text-secondary: "#9e9e9e"
  hairline: "#ffffff1A"
  border-emphasized: "#525252"
  accent-chalk: "#f1f1f1"
  selection-pink: "#fd92bd"
  fixed-green: "#90ca90"
  lost-coral: "#ffaea7"
  backdrop-teal: "#28413c"
typography:
  display:
    fontFamily: "Figtree, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif"
    fontSize: "2.1875rem"
    fontWeight: 400
    lineHeight: 1.2571
  headline:
    fontFamily: "Figtree, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.4
  title:
    fontFamily: "Figtree, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.4118
  body:
    fontFamily: "Figtree, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.4286
  label:
    fontFamily: "Figtree, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4286
  supporting:
    fontFamily: "Figtree, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.6667
  chart-tick:
    fontFamily: "Figtree, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    fontFeature: "tnum"
rounded:
  inner: "0.375rem"
  element: "0.625rem"
  container: "0.75rem"
  full: "9999px"
spacing:
  "1": "0.25rem"
  "1-5": "0.375rem"
  "2": "0.5rem"
  "3": "0.75rem"
  "4": "1rem"
  "5": "1.25rem"
  "6": "1.5rem"
  "8": "2rem"
  "10": "2.5rem"
components:
  button-primary:
    backgroundColor: "{colors.accent-chalk}"
    textColor: "{colors.ink-body}"
    rounded: "{rounded.element}"
    width: "100%"
  button-secondary:
    backgroundColor: "{colors.ink-surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.element}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.element}"
  card:
    backgroundColor: "{colors.ink-body}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.container}"
    padding: "{spacing.5}"
  input:
    backgroundColor: "{colors.ink-body}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.element}"
---

# Design System: DNA Evolution Simulator

## Overview

**Creative North Star: "The Lab Bench at Night"**

A single-page Operate tool built on the Astryx neutral theme in dark mode. The interface is quiet warm-grey ink: opaque Astryx Cards sit over a full-screen Spline 3D DNA helix, and a left-to-right shade darkens the scene where the interface lives so the helix reads only on the right. Everything around the data is grey; colour is spent only on what the data means.

The run reads back as a sentence rather than a dashboard of tiles. The primary button names the run ("Run 200 generations") with a caption beneath it restating the setup, and the results open with a sentence headline ("snp_001 fixed (started at 13%) in 200 generations of beneficial selection") followed by outcome counts, the trajectory chart, a run metadata list, and a sortable table. The chart is the product and is the one custom-drawn component; everything else is stock Astryx.

The 3D scene is atmosphere and never a dependency. When it is skipped (reduced motion, viewport at or below 720px, no WebGL) a static teal radial glow on the body colour stands in, and the tool reads the same.

**Key Characteristics:**
- Astryx neutral theme, dark mode, Figtree throughout.
- One near-white primary action per view; everything else ghost, secondary or plain text.
- Colour reserved for data meaning: pink for the SNP under selection, low-alpha green/coral for lines that ended fixed/lost, grey for drift.
- Opaque cards over a shaded 3D backdrop; no decorative colour, no tiles of big numbers.
- Sentence-shaped feedback: button caption and results headline.

## Colors

A warm-grey dark neutral with one chalk-white action colour and three data hues that appear only in the chart, its legend, status dots and the table.

### Primary
- **Chalk Accent** (accent-chalk): fill of the single primary button (Run, and "Run the sample" in the empty state). Nothing else uses it.

### Secondary
- **Selection Pink** (selection-pink, Astryx `--color-icon-pink`): the SNP under selection, drawn at 3px on top of all other lines, its legend/table swatch, and the text-selection highlight (45% alpha) and native `accent-color`. Never used for chrome.

### Tertiary
- **Fixed Green** (fixed-green, via `--color-icon-success`): lines that ended at 100% (50% alpha in the chart, 70% in swatches) and the "fixed" status dot.
- **Lost Coral** (lost-coral, via `--color-icon-error`): lines that ended at 0% (45% alpha in the chart, 70% in swatches), the "lost" status dot, and error banners.
- **Backdrop Teal** (backdrop-teal, `--color-background-teal`): only in the static fallback backdrop, a 60vmax x 50vmax radial at 78% 62%, 70% strength, fading to transparent.

### Neutral
- **Ink Body** (ink-body): page background and Card fill. The backdrop shade mixes it at 88% / 55% / 0% across the viewport (left to right); at 720px and below it becomes a flat 70% wash.
- **Ink Surface** (ink-surface): raised controls inside cards (dropzone, segmented track, secondary button).
- **Text Primary** (text-primary): headings, values, focused chart line (2px).
- **Text Secondary** (text-secondary): supporting copy, axis ticks, legend labels. Drift lines use it at 45% alpha.
- **Hairline** (hairline): chart gridlines and Astryx borders. **Border Emphasized** (border-emphasized) colours the scrollbar thumb.

### Named Rules
**The Data-Only Colour Rule.** Hue appears only where it encodes a result: selected SNP, fixed, lost. Chrome, headings and controls stay neutral.

**The One Chalk Button Rule.** At most one primary (chalk) button is visible per state; secondary actions are ghost or secondary.

## Typography

**Display Font:** Figtree (with system sans fallbacks)
**Body Font:** Figtree
**Label/Mono Font:** Figtree for labels; Astryx code font (ui-monospace stack) only inside inline Code in the server-down banner.

**Character:** A single humanist geometric sans at Astryx's roles; hierarchy comes from size and weight, not from a second face. Sizes are Astryx's scaled ramp: values in the frontmatter are the default (fine-pointer) scale; on coarse pointers under 1024px Astryx steps each role up (body 1rem, display 2.25rem).

### Hierarchy
- **Display** (400, display-2): the masthead title only, `text-wrap: balance`.
- **Large** (600, 1.0625rem): the masthead deck, secondary colour, `text-wrap: pretty`, max 40rem.
- **Headline** (600, heading level 2): the results sentence headline and the empty-state title.
- **Title** (600, heading level 3): "Run" and "Every SNP" sub-sections.
- **Body** (400): values, table cells (tabular numbers for all numeric cells, counts and seed).
- **Label** (500): field labels.
- **Supporting** (400, secondary colour): hints under fields, the Run caption, legend, colophon.
- **Chart tick** (12px, tabular numerals): axis values and axis titles inside the SVG, at real pixel size at every width.

### Named Rules
**The Sentence Rule.** Results and run state are stated as plain sentences (headline, button label, caption), never as unlabeled big numbers.

**The Tabular Numbers Rule.** Every number that can be compared across rows uses tabular figures.

## Layout

- **Shell:** max-width 1280px, left-aligned, padding spacing-10 / spacing-8 / spacing-6 (top / sides / bottom), vertical gap spacing-8. Masthead max 40rem; colophon max 44rem.
- **Workspace above 1080px:** two columns, form `minmax(360px, 440px)` and results `minmax(0, 1fr)`, gap spacing-6, top-aligned; the form column is sticky at spacing-6 from the top.
- **1080px and below:** single column; the form is static, max 40rem.
- **720px and below:** shell padding spacing-6 / spacing-4 / spacing-5, gap spacing-5; the 3D scene is not loaded.
- **600px and below:** the SNP table collapses to two columns, SNP and Result (start to final frequency over a status dot and outcome label); "selected" text tag drops, the pink swatch stays.
- **480px and below:** the selection segmented control hugs its labels instead of filling.
- **Chart:** full card width; 300px tall, 220px below 520px measured width with 3 x-ticks instead of 5.
- **Rhythm:** Astryx spacing steps only. Card padding spacing-5; results card stacks sections at spacing-5, sub-groups at spacing-2; form fields via FormLayout with spacing-1 between label, control and hint.
- **Table:** compact density inside a scroll region capped at 26rem tall.

## Elevation & Depth

Depth comes from layering, not shadows. Three planes: the fixed backdrop (scene or static teal glow), the shade gradient over it, and opaque Astryx Cards on top. The app adds no box-shadows of its own; cards use Astryx's container treatment. The one translucent surface is the pre-run empty hint, a 72% body-colour wash with a 12px backdrop blur so the helix shows through before the first run.

### Named Rules
**The Opaque Card Rule.** Anything carrying form controls or data sits on an opaque Card; translucency is reserved for the empty state.

**The Shade-Left Rule.** The backdrop is always darkened under the interface column; the helix is only allowed to read where no text sits.

## Shapes

Astryx's soft-rectangle language throughout: containers at the container radius, controls at the element radius, full radius for slider thumb and status dots. The file input is a dashed-border dropzone. Chart lines use round joins and caps with non-scaling strokes; legend swatches are 14 x 3px bars at full radius (selected: 4px tall), matching the line they label. The translucent empty-state panel uses the container radius; the table's scroll region inside its card uses the inner radius.

## Components

### Buttons
- **Primary:** chalk fill, ink text, Astryx element radius. Used once: the large full-width Run button, whose label carries the generation count ("Run 200 generations", "Simulating…" while running), with a centred supporting caption below that reads the whole run back as a sentence or names what blocks it. In the empty state with no file, "Run the sample" is the primary.
- **Secondary:** "Download CSV" and the banner's "Retry" (small).
- **Ghost:** "Try the sample file", "Reuse seed" (small).
- **States:** Astryx loading spinner (`isLoading`) during file check, sample load and run; disabled while running. Focus ring is Astryx's.

### Cards / Containers
- **Corner Style:** container radius.
- **Background:** ink body, opaque.
- **Shadow Strategy:** none added (see Elevation & Depth).
- **Internal Padding:** spacing-5.

### Inputs / Fields
- **File input:** Astryx dropzone; its description line reports state ("Reading the file…", "100 individuals × 50 SNPs"); errors and dropped-site warnings use the field's status slot, naming the file problem.
- **Generations:** slider (marks at 500/1,000/1,500/2,000, no value bubble) paired with a 104px exact NumberInput.
- **Selection:** three-segment control (Neutral / Beneficial / Deleterious) with a supporting line explaining the fitness values.
- **SNP under selection:** adaptive Selector, searchable past 8 options, each option described with position and starting frequency; disabled with a reason before a file loads or under Neutral.
- **Seed:** optional 160px NumberInput, clearable, "Random" placeholder, tooltip explaining reproducibility.

### Trajectory Chart (signature)
Custom SVG, one path per SNP over generations, y from 0 to 1 (ticks 0, 0.25, 0.50, 0.75, 1), hairline gridlines, secondary-colour ticks. Drift lines 1.25px at 45% secondary; fixed and lost lines tinted green/coral at low alpha; the selected SNP drawn last in pink at 3px; the table row under pointer or keyboard focus drawn at 2px in text-primary. Has an SVG title and desc; the table is its text equivalent. A legend of swatches sits beneath it.

### Results block
Sentence headline, then outcome counts as status dot + bold number + word, chart and legend, one explanatory paragraph, a multi-column MetadataList (File, Population, Model, Seed), and the sortable "Every SNP" table with row hover. While a new run is in flight, or when the shown result belongs to another file, every section after the first fades to 55% opacity (200ms ease-out) and an info banner names the file shown.

### Feedback states
- **Empty:** EmptyState in the translucent hint panel describing what will appear.
- **Loading:** a skeleton (headline, chart, line) only after 250ms, so fast runs never flash.
- **Errors:** Astryx error Banner, non-collapsible; server-unreachable banner gives the exact command to start the backend and a Retry.
- **Announcements:** a visually hidden status region says "Simulating…" / "Run finished"; focus moves to the results column after a run.

### Backdrop
Fixed, pointer-events none, aria-hidden. Spline runtime is lazy-loaded and fades in over 600ms `cubic-bezier(0.16, 1, 0.3, 1)` on load; skipped entirely for reduced motion, 720px and below, or no WebGL. Credited in the colophon.

## Do's and Don'ts

### Do:
- **Do** keep colour for data meaning: pink (`--color-icon-pink`) for the SNP under selection, success/error icon tokens at 45-70% alpha for fixed/lost, secondary text at 45% for drift.
- **Do** use Astryx components and tokens for everything except the chart, backdrop and swatches.
- **Do** state results and run setup as sentences (Run button label + caption, results headline).
- **Do** keep a single chalk primary button per state.
- **Do** put data and controls on opaque Cards and keep the backdrop shaded under the interface.
- **Do** make the tool fully work without the 3D scene and skip the scene under reduced motion, at 720px and below, and without WebGL.
- **Do** use tabular figures for all compared numbers.

### Don't:
- **Don't** build a dashboard of metric tiles or big-number cards; outcome counts stay inline beside status dots.
- **Don't** use the pink, green or coral hues for chrome, headings or decoration.
- **Don't** place text directly on the unshaded helix.
- **Don't** add a second typeface or a display face outside Figtree.
- **Don't** reference radius tokens that the Astryx theme does not define (`--radius-2`, `--radius-4`); use `--radius-inner`, `--radius-element` or `--radius-container`.
