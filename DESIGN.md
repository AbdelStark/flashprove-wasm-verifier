---
name: FlashProve verifier, the marking desk
description: Hand in a proof; the verifier marks it. Neobrutalist paper, ink and one highlighter.
colors:
  ink: "#0b0b0f"
  paper: "#ffffff"
  desk: "#e7eaf2"
  desk-grid: "#cfd5e3"
  marker: "#ffe14d"
  pass: "#12b76a"
  pass-ink: "#05603a"
  pass-wash: "#ecfdf3"
  fail: "#f04438"
  fail-ink: "#b42318"
  fail-wash: "#fef3f2"
  warn-ink: "#93370d"
  warn: "#f79009"
  warn-wash: "#fffaeb"
  pass-chip: "#d1fadf"
  fail-chip: "#fee4e2"
  marker-hover: "#ffd60a"
  marker-pressed: "#ffcc00"
  marker-wash: "#fffbe0"
  paper-shade: "#fafbfd"
  paper-stripe: "#f6f7fb"
  disabled: "#f1f2f6"
  disabled-ink: "#8a8f9e"
  terminal-ink: "#e8eaf0"
  rule: "#2d5bff"
  soft: "#565b6b"
typography:
  display:
    fontFamily: "Bricolage, Arial Narrow, system-ui, sans-serif"
    fontSize: "clamp(46px, 6.2vw, 88px)"
    fontWeight: 800
    lineHeight: 0.92
    letterSpacing: "-0.018em"
    fontVariation: "'wdth' 86"
  headline:
    fontFamily: "Bricolage, Arial Narrow, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Bricolage, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.55
  data:
    fontFamily: "JetBrains Mono, ui-monospace, Menlo, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.45
rounded:
  none: "0px"
spacing:
  gutter: "24px"
  section: "48px"
components:
  verify-bar:
    backgroundColor: "{colors.marker}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "18px 24px"
  button:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "10px 14px"
  tab-selected:
    backgroundColor: "{colors.marker}"
    textColor: "{colors.ink}"
  terminal:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.terminal-ink}"
---

# Design

## Overview

The marking desk. A proof is handed in on a sheet of paper; the verifier marks it. Everything sits on a pale grid desk: white paper, 3px ink-black rules, hard block shadows, and one highlighter. The verdict lands as a rubber stamp, and the eight acceptance points are ticked or crossed like a rubric. Light only: it is paper.

## Colors

Colour is rationed by role, never decoration. **Marker** yellow is the one action (the verify bar, the selected tab, the open section) and the headline's highlight. **Pass** and **fail** carry only outcomes: stamp ink, rubric marks, expectation chips, and pale washes behind a graded panel. **Warn** ink marks `NOT CHECKED` and other non-verdicts. **Rule** blue is focus and the caret. Secondary text is **soft** on paper only.

## Typography

Bricolage Grotesque (variable, self-hosted) carries every voice, condensed with `font-stretch` for display and the stamp. JetBrains Mono is reserved for data: hashes, paths, byte offsets, verdict lines, raw output and tabular numbers (`tabular-nums`). Headings are large and tight; nothing sits above a heading.

## Layout

A 1240px desk with 24px gutters (16px on phones). The first viewport is headline beside the proof sheet; under 1080px they stack. Results form a three-part sheet (grade, what was checked, acceptance) that becomes two, then one column. Content is ruled with 1.5px lines between rows rather than boxed.

## Elevation & Depth

Depth is a hard ink block, never a blur: 10px on the two primary sheets, 6px on secondary blocks, 4px on buttons. Pressing a button moves it into its shadow. See `.impeccable/design.json`.

## Shapes

Square corners everywhere. Borders are 3px ink for containers and controls, 1.5px for row rules, 2px for chips. The drop zone is a dashed 3px border over diagonal paper stripes.

## Components

- **Proof sheet:** tab strip (one radio group), body, a full-width marker verify bar with a square arrow key, and a mono status line with a load meter.
- **Stamp:** uppercase condensed verdict in a double ink frame, rotated -7deg, with a grain mask; it slams in once per verdict.
- **Rubric:** eight rows with drawn tick or cross marks that stroke in sequence after the stamp.
- **Working:** expandable sections that turn marker yellow when open; output renders on an ink terminal.

## Do's and Don'ts

- Do keep colour tied to role: one marker action per view, outcomes only in pass and fail.
- Do keep every asset self-hosted, fonts included.
- Do respect reduced motion: stamp and marks appear at rest.
- Don't add rounded corners, soft shadows or gradients outside the drop-zone stripes and desk grid.
- Don't use mono for prose, or labels above headings.
