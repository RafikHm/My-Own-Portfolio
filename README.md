# Rafik Hamimi — Petroleum Engineering Portfolio

A cinematic scroll-driven portfolio. The visitor travels from the surface, down
through the geology, into the reservoir, watches hydrocarbons flow to the well,
returns to the surface with production — and arrives at the engineer who builds
the tools.

```
SURFACE → DESCENT → RESERVOIR → FLOW → PRODUCTION
        → ENGINEERING × CODE → RAFIK → PROJECTS → SKILLS → CONTACT
```

## Files

```
index.html              the whole page — one document, ten acts
assets/css/site.css     design tokens + all styling
assets/js/site.js       WebGL journey, scroll score, Z-factor solver, UI
assets/img/logo-rh.svg  the signature, vectorised (inlined as a <symbol>)
assets/img/*.webp       optimised plates (desktop + @m mobile variants)
assets/_src/            original full-size sources (not shipped to the page)
tools/optimize_assets.py  regenerates assets/img from assets/_src
tools/trace_logo.py       re-vectorises the signature from the source artwork
index-original-backup.html  the previous site, kept locally (git-ignored —
                            it is already in git history, and it should not be
                            served publicly alongside the new page)
```

No build step. It is static — open `index.html` or push the folder to GitHub Pages.

## How the journey works

The three subsurface chapters share **one fixed full-screen WebGL canvas**. A
single uniform, `uProg`, is driven by scroll position across `#journey-track`
and blends continuously between three procedural scenes in the fragment shader:

| `uProg` | scene | what it renders |
|---|---|---|
| 0.00 – 0.38 | descent | a perspective shaft — every pixel is a ray down a cylinder, so the casing converges on a vanishing point and the camera physically travels |
| 0.38 – 0.70 | reservoir | two voronoi grain planes plus an fbm haze plane, composited back to front; gas rides high, water sits low, oil between |
| 0.70 – 1.00 | flow | a cased wellbore right of centre with formation either side: drawdown pulls oil and gas through the pore network, into short perforation tunnels, and up the bore |

Because it is one shader with one progress value, the chapters cross-dissolve
instead of cutting — the descent reads as continuous rather than as three
sections. The scene is the subject, not a backdrop. The scrim over it is weighted to the
reading side rather than darkening the whole frame, and each chapter carries a
small instrument — a formation rail, a phase key, a production chain — that
labels what is on screen rather than decorating it.

**Why not scroll-scrubbed video:** video decode does not seek cleanly at
arbitrary scroll offsets, costs megabytes, and stutters on mobile. A procedural
shader is ~4 KB of GLSL, syncs exactly to scroll, and scales its own cost.

### Adaptive quality
The canvas renders below native resolution (0.68× desktop, 0.5× mobile) and
measures real frame cost. If more than half of a 90-frame window lands under
~29 fps it steps the scale down; if it still cannot hold, it removes the canvas
entirely. It is also fully disabled under `prefers-reduced-motion` and only
renders while the descent is actually on screen.

## The signature

The supplied artwork is a 599x360 JPEG whose mark occupies only ~173x140 px —
far too small to scale up for a hero lockup, and with no alpha, so it could not
sit on the dark UI at all. `tools/trace_logo.py` upsamples it 6x, thresholds it
and traces it to beziers with potrace, producing a 7 KB SVG (3 KB gzipped).

It is inlined as an SVG `<symbol>` and referenced with `<use>` rather than
loaded via `<img>`: an `<img>` is an isolated document, so `fill="currentColor"`
would resolve against its own black default instead of inheriting the page's.
Inlined, one asset serves the preloader, the nav and the hero, at any size and
in any colour.

## The Z-factor chart is real

The featured project chart is not a picture of the calculator's output — it
solves the **Dranchuk–Abou-Kassem** correlation live in the browser, the same
correlation behind the Python tool. Drag the slider to change pseudo-reduced
temperature; move the pointer across the plot to read Z at any pseudo-reduced
pressure.

It is solved by **bisection**, not fixed-point iteration: near the critical
region (T<sub>pr</sub> → 1) the fixed point oscillates instead of converging,
which showed up as spikes in the plotted curves.

## Content

Every fact on the page came from the previous site. Nothing was invented — no
qualifications, no experience, no projects, no contact details.

- Hamimi Rafik Abdelmoula · 4th year, Reservoir Engineering
- Faculty of Hydrocarbons and Chemistry, University of Boumerdes
- Bouira, Algeria · lsifer795@gmail.com · instagram.com/ixsusix
- Projects: Z-Factor Calculator, Personal Portfolio (Luma AI and Xios are upcoming)

The porosity / permeability / saturation figures in the reservoir act are
illustrative of a generic sandstone reservoir, not measurements from any real
field.

## Things you should decide

1. **The contact form has no backend.** It currently opens the visitor's mail
   client with the message pre-filled. To collect submissions properly, create a
   free [Formspree](https://formspree.io) form and put the endpoint in
   `ENDPOINT` at the top of the contact section in `assets/js/site.js`. The form
   will POST to it instead.

2. **`rafik.png` is a stylised avatar, not a photograph.** It is framed as a
   profile card so it reads as deliberate. If you want the section to carry more
   authority, replace `assets/_src/rafik.png` with a real photo and re-run
   `tools/optimize_assets.py` — the treatment still works.

   **Luma AI and Xios carry no description or stack** beyond "In development."
   Nothing was invented for them. Send me what they are and they get real copy,
   a tag and a screenshot slot like the other two.

3. **LinkedIn was a dead `#` link** on the old site, so it was left out rather
   than pointed somewhere invented. Send me the URL and it goes back in.

4. **The old chatbot was removed.** It always replied "Rafik will get back to
   you soon" regardless of input, which undercuts a portfolio that is otherwise
   claiming precision. Say the word and it comes back.

## Regenerating images

```bash
python tools/optimize_assets.py
```

Reads `assets/_src/`, writes a desktop and an `@m` mobile WebP for each into
`assets/img/`. Sources are kept out of git; only the optimised output ships.

## Local preview

```bash
npx serve .
```
