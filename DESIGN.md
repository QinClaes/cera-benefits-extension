---
name: Cera-voordelen
description: The current Cera identity applied to the existing compact, independent benefits extension.
colors:
  accent: "#246b45"
  brand: "#61c089"
  brand-hover: "#7bdca4"
  ink: "#1b1b1b"
  muted: "#595b55"
  line: "#deded5"
  control: "#7b8078"
  wash: "#f7f5f0"
  warning: "#705400"
  surface: "white"
typography:
  title:
    fontFamily: "Mulish, Helvetica, Arial, sans-serif"
    fontSize: "19px"
    fontWeight: 800
    lineHeight: 1.3
  headline:
    fontFamily: "Mulish, Helvetica, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 650
    lineHeight: 1.5
  body:
    fontFamily: "Mulish, Helvetica, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  body-small:
    fontFamily: "Mulish, Helvetica, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.5
  button:
    fontFamily: "Mulish, Helvetica, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.5
  label:
    fontFamily: "Mulish, Helvetica, Arial, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1.5
  metadata:
    fontFamily: "Mulish, Helvetica, Arial, sans-serif"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: 1.5
  footnote:
    fontFamily: "Mulish, Helvetica, Arial, sans-serif"
    fontSize: "10px"
    fontWeight: 400
    lineHeight: 1.5
  toast-body:
    fontFamily: "system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  toast-title:
    fontFamily: "system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: 1.5
rounded:
  control: "6px"
  toast: "12px"
  pill: "999px"
spacing:
  step-4: "4px"
  step-6: "6px"
  step-8: "8px"
  step-10: "10px"
  step-12: "12px"
  step-16: "16px"
components:
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  button-save:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  input-search:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "6px 8px"
    width: "100%"
  select-scope:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "4px 6px"
    width: "100%"
  offer-row:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "10px 0"
  disclosure-coverage:
    textColor: "{colors.muted}"
    typography: "{typography.metadata}"
  toast:
    backgroundColor: "{colors.wash}"
    textColor: "{colors.ink}"
    typography: "{typography.toast-body}"
    rounded: "{rounded.toast}"
    padding: "16px"
---

# Design System: Cera-voordelen

## Overview

**Creative North Star: "Current Cera identity, kept compact"**

Use the exact current Cera website identity confirmed by the user on 3 December 2026: the original circular logo, mint green, off-white and Mulish. This is an identity application to an existing practical extension, not a new interpretation of Cera or a marketing-page redesign. Keep the compact composition and existing behavior.

The popup is a restrained utility: near-black text, flat separated sections, native form controls and rounded action buttons. The retailer reminder shares the palette and button shape but deliberately uses a self-contained system-font implementation. Branding must not imply that this independent aid is an official Cera product or that an unconfirmed offer is available.

**Key Characteristics:**
- Original circular Cera mark and locally bundled identity assets.
- Mint action fills, off-white surfaces and dark-green readable links and focus.
- Definite 340px popup width with the existing compact section order.
- Mulish in the popup; isolated system typography in the retailer reminder.
- Written uncertainty, visible focus and native interactions; no added animation or dark theme.

Authority: the [user-confirmed Visual Identity](PRODUCT.md#visual-identity), [surface brief](docs/brand-surface.md), the [current Cera reference](https://www.cera.coop/nl/particulieren) and the user-confirmed screenshot. Extraction sources are [popup styles](popup/popup.css), [popup markup](popup/popup.html), [retailer reminder](content.js) and [manifest](manifest.json). [Asset provenance](assets/sources.json) records the observed reference and original download URLs. This document records the reviewed implementation; it does not propose additional components or token families.

The independent local finish review returned **ship**, with no material fixes; see [branding verification](docs/branding.md). The branding check on 3 December 2026 reported working current-site references, search empty state and store filter; save/unsave restored the original saved IDs and preserved focus. It reported 97 tests and 60 syntax checks passing, zero production-audit findings and no source changes after the screenshot. Later compatibility checks are recorded separately in [Firefox compatibility](docs/firefox.md). These are implementation checks, not evidence of offer availability, public-distribution rights or verification of the updated icon in the actual browser toolbar. Browser captures and the full review remain local, not in the repository.

## Colors

The palette pairs recognizable Cera mint with warm off-white and near-black; dark green provides readable interactive text rather than substituting mint everywhere.

### Primary
- **Brand Mint** (`brand`; CSS `--brand`): refresh action, saved-button fill, reminder close action and text selection. Always paired with Ink text, not white text.
- **Hover Mint** (`brand-hover`; CSS `--brand-hover`): the observed refresh and reminder-button hover fill.
- **Readable Dark Green** (`accent`; CSS `--accent`): links, popup status text, action borders, input caret and keyboard-focus outlines. The implementation's `accent` alias is a contrast role, not the website's mint brand fill.

### Neutral
- **Ink** (`ink`): primary text, including text on mint actions.
- **Muted Text** (`muted`): independence label, synchronization information, metadata, field placeholders and footer.
- **Section Line** (`line`): quiet separators between popup sections and offer rows.
- **Control Edge** (`control`): field and ordinary-button outlines, thin scrollbar thumb and reminder border. It is intentionally stronger than Section Line.
- **Off-white Wash** (`wash`): header, current-site section, footer, disabled controls, ordinary-button hover, scrollbar track and reminder surface.
- **White Surface** (`surface`): popup body and resting native controls. This frontmatter name records the shipped literal `white`; there is no corresponding CSS custom property.
- **Uncertainty Ochre** (`warning`): semantic status text in offer rows, not a second brand accent. Preserve the written label, including “Niet bevestigd” for unconfirmed offers; color is supplementary.

**The Mint Is a Fill Rule.** Use Brand Mint for the shipped action and selection fills, Ink for their text, and Readable Dark Green for links and focus. Do not collapse `brand` and `accent` into one alias.

Only these observed colors are specified. There is no additional secondary/tertiary palette or synthesized tonal ramp. Forced-colors mode uses the shipped system-color substitutions; it is an accessibility override, not a new theme.

## Typography

**Popup Font:** Mulish, with Helvetica, Arial and sans-serif fallbacks. The three local WOFF2 files declare regular (400), medium (500–600) and bold (650–900), with `font-display: swap`.

Supplied browser verification confirmed all three local FontFaces had loaded and the original logo decoded; fallback fonts are resilience, not an unverified substitute for the approved identity.

**Retailer Reminder Font:** system-ui, sans-serif. This is intentional: the injected reminder is self-contained, loads no font or image assets and does not depend on the retailer's typography. Do not inject popup font-loading rules into retailer pages.

### Hierarchy
- **Title:** popup name, the strongest local heading; the `title` token records the shipped size and weight.
- **Headline:** section headings. Offer titles stay at body size with the native bold heading weight, rather than introducing another large heading tier.
- **Body:** compact popup copy and form values. Offer paragraph text and action links use `body-small`.
- **Button / Label:** refresh uses `button`; form labels, redemption summaries and save controls use `label`. Status text uses the same compact size with the observed heavier weight (650).
- **Metadata / Footnote:** metadata and the independence label use `metadata`; the privacy footer uses `footnote`. These inherited compact sizes (11px and 10px) describe this existing popup, not a generalized recommendation for new interfaces or longer reading surfaces.
- **Toast Body / Toast Title:** the reminder has its own system-font body and heading roles. Its close button inherits its body font rather than the popup's semibold button role.

The base line-height is spacious relative to the compact type (1.5); only the popup title tightens it (1.3). There is no display face, uppercase label treatment, tracking scale or new type-scale ratio.

**The Isolated Reminder Rule.** Keep Mulish local to the extension popup and system typography local to the injected reminder; share identity colors, not font-loading dependencies.

## Layout

Preserve the definite action-popup sizing: the root has both `inline-size` and `min-inline-size` set to (340px), and the body retains its minimum inline size (340px) and minimum block size (360px). This is Chrome action-popup measurement behavior, not a responsive website container. Do not replace the definite root width with viewport-relative sizing.

Supplied browser measurements confirm root width and document scroll width both remained (340px) at the target viewport (340 × 600px); the root also remained (340px) with an initial viewport width of (64px). Preserve that sizing contract rather than interpreting the narrow initial viewport as a responsive breakpoint.

The header is a horizontal flex row with an original-logo footprint (48 × 48px), gap (12px) and padding (14px 16px). Preserve the existing order: branded header and independence label; synchronization; current-site matches; searchable complete inventory; sources/limitations disclosure; privacy footer. Sections retain padding (12px 16px), and the current-site section uses Off-white Wash. No navigation system is added.

Search controls form a single-column grid with gap (4px) and top margin (8px). The inventory list has a maximum height (280px) and its own vertical scroll. Its small inline padding (3px) and negative margins preserve room for focus outlines. Offer rows use vertical padding (10px); their action row uses gap (10px), top margin (8px) and space-between alignment. Long strings wrap rather than force a wider popup.

Spacing tokens list only reused observed steps; they are not a new universal scale. Keep one-off measurements tied to their existing roles. There are no viewport-width breakpoints. The coarse-pointer query raises button, input, select and summary minimum heights from the existing control baseline (32px; summaries 24px) to (44px); it does not change popup width.

The retailer reminder stays fixed at the lower right, inset (20px), with width `min(320px, calc(100vw - 40px))` and host stacking order (2147483647). Its surface has padding (16px), maximum height (50vh) and internal scrolling. It remains an isolated closed-shadow-root surface, not a modal, and does not take focus on arrival.

## Elevation & Depth

The popup is flat: white and off-white planes, fine section lines and control outlines provide separation without card shadows. Only the retailer reminder is lifted above the visited page.

### Shadow Vocabulary
- **Reminder overlay:** `box-shadow: 0 6px 24px #0003`. This is the only shipped shadow; keep it on the injected reminder rather than spreading elevation across popup rows or controls.

No transition, keyframe or animation tokens are present. Hover and focus changes are immediate native interaction feedback; do not add motion as part of this identity documentation.

## Shapes

Preserve the original circular Cera mark, not a redrawn symbol or a lettermark. The popup uses the original local SVG at its declared footprint; toolbar and extension-management icons are distinct transparent PNG rasterizations at the manifest's sizes (16, 32, 48 and 128px). Keep provenance and the Mulish OFL license alongside the local assets. Their inclusion does not assert endorsement or publication rights.

Buttons use the existing pill silhouette (`pill`), native fields are gently rounded (`control`), and the reminder has a larger surface corner (`toast`). Standard borders are fine solid outlines (1px). Popup sections and offer rows are flat, unrounded structural regions, not standalone cards.

## Components

### Buttons

Compact, rounded native controls with readable borders and explicit states.

- **Refresh:** Brand Mint fill, Ink text, dark-green border and `button-primary` geometry. Hover uses Hover Mint. Disabled uses Off-white Wash and Muted Text, not a fabricated loading animation.
- **Save:** White Surface, Control Edge outline and `button-save` geometry. Hover changes to Off-white Wash with a dark-green border. The existing `aria-pressed="true"` state uses Brand Mint, Ink and a dark-green border; retain the written “Bewaard” label as well as color. Preserve the focusable `aria-disabled` saving state.
- **Minimum height:** ordinary controls retain the shipped minimum (32px), increased for coarse pointers (44px); do not reinterpret it as a fixed height.
- **Focus:** popup interactive elements use a dark-green outline (2px) with offset (3px). Forced-colors mode retains system colors and strengthens the pressed save border with Highlight (2px).

### Inputs / Fields

Native, single-column controls rather than custom widgets.

- **Search:** full width, White Surface, Control Edge border and `input-search` padding; Muted Text placeholder and dark-green caret. Keep its visible label.
- **Scope:** native select with `select-scope` padding, the same field outline and a visible “Toon” label. Do not replace it with a new dropdown or chip family.
- **Focus:** the same visible outline as buttons. No new validation, error or disabled-field visual variants are inferred.

### Offer Rows and Disclosures

Flat information rows, not cards.

- Separate rows with Section Line, omitting the first row's top border. Keep title, benefit, written ordering state, redemption information and conditions in their existing hierarchy.
- Uncertainty keeps its ochre text and written “Niet bevestigd” label. Never use brand-green styling as evidence that an offer is confirmed available.
- Preserve distinct ordering and voucher-expiry labels; conditions and source details use native `details`/`summary`. Summaries have the existing minimum height and focus treatment, not a custom animated accordion.
- Action links are dark green and underlined, with underline offset (3px) and thicker hover underline (2px). The paired save control keeps its own pressed state.
- The muted sources/limitations disclosure remains below the inventory. Do not fabricate a navigation, chip or card primitive from these structures.

### Retailer Reminder

A bounded, self-contained notice with shared brand colors.

- Off-white Wash, Control Edge border, `toast` rounding and the sole overlay shadow. The heading, body, safe Cera links and mint close button use the separate system-font roles.
- Close-button hover uses Hover Mint; link and button focus use the existing dark-green outline. Coarse pointers and forced colors have their own shipped accessibility overrides.
- The heading “Cera-verwijzing gevonden” and its conditions/status content do not imply verified availability. Keep status and redemption text visible and the close action available; no automatic focus, added animation, external assets or retailer-page reads.

## Do's and Don'ts

### Do:
- Do use the current user-confirmed Cera identity and original circular logo, with the existing local assets and attribution.
- Do preserve the definite 340px popup sizing, compact section order and existing behavior.
- Do keep mint action fills distinct from readable dark-green links, borders and keyboard focus.
- Do keep the popup in locally bundled Mulish and the retailer reminder self-contained in system fonts.
- Do preserve written uncertainty, independence, redemption restrictions and separate date meanings.
- Do retain visible focus, coarse-pointer minimum heights and forced-colors overrides.

### Don't:
- Don't redraw the Cera mark, imply official endorsement or infer store-publication rights.
- Don't turn the popup into a marketing page or introduce navigation, cards, chips or extra visual variants.
- Don't add synthesized color ramps, new token families, animations or a dark theme.
- Don't treat inherited 10px and 11px compact text as a general recommendation for new interfaces.
- Don't replace definite popup dimensions with viewport-relative root sizing or stretch the compact layout.
- Don't load remote brand assets or fonts, read retailer-page content or touch Benefits@Work as part of this system.
