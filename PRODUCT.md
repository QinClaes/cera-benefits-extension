# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

Shared Chrome/Chromium 120+ and Firefox desktop 140+ Manifest V3 extension. Firefox runtime changes and packaging are implemented; real Firefox lifecycle verification remains incomplete. See `docs/firefox.md`.

## Stack

User confirmed on 3 December 2026: lightweight JavaScript/HTML/CSS in the separate `cera-benefits-extension` project. n8n provides fixed ingestion and feed workflows. No frontend framework or new hosting dependency is needed. Repository/runtime layout and release documentation follow Benefits@Work without modifying it.

## Users

Cera members browsing retailers and providers, or deliberately exploring the complete benefit inventory.

## Product Purpose

Make all publicly discoverable benefits findable, including physical-store offers, and explain how and when to use them. Surface store-only benefits on the retailer's website without implying online redemption.

## Positioning

Combines contextual website assistance with a complete browsable inventory. Uses catalogue, sitemap and supplemental magazine evidence rather than assuming one listing contains every offer.

## Source and Refresh Policy

Confirmed: webshop weekly; CeraSelect on **31 March and 30 September**; ENJOY on **31 May**, in `Europe/Brussels`. No other magazines. A first local run can bootstrap the approved sources and a missed slot remains due until successful. Each source has independent refresh state; cached observations keep their original dates. Cera ingestion/feed production activation was approved and completed; the daily 04:00 Brussels trigger checks those independent due states.

Only CeraSelect/ENJOY magazine provenance is retained in the active inventory. Records supported solely by excluded magazines are removed from it, while historical diagnostic artifacts remain unchanged. The conservative 48-hour positive-alert verification limit is not extended to a week: after that limit a record remains browsable but cannot generate a positive availability alert. Feed download freshness is separate from source age.

## Operating Context

Separate from the existing Benefits@Work extension and n8n resources. Ordering and Cera login remain on Cera's own website. This is an independent aid, not an official Cera product.

## Visual Identity

User-confirmed 3 December 2026: adopt the current Cera website identity, including its original circular logo for the extension icon, green actions, off-white surfaces and Mulish typography. Preserve the existing compact 340px layout and behavior; apply matching colors to the retailer reminder. Bundle assets locally and retain the visible “Onafhankelijke hulp · niet van Cera” disclosure. This private branding request does not authorize public distribution or imply official affiliation. See `docs/branding.md` for source attribution and verification boundaries.

## Capabilities and Constraints

- Multiple promotions per brand; include shopping, stores, restaurants, events, leisure, travel, services, competitions and other benefits.
- Domain-unresolved offers remain browsable. Unconfirmed offers remain visible with explicit uncertainty.
- Preserve redemption restrictions, membership/age eligibility, ordering dates and separate voucher expiry.
- No credentials, purchases, personal voucher wallet, checkout automation or browsing analytics.
- Public-page retrieval from n8n must be proven before a production feed is claimed to be complete.
- Implemented: Dutch-first UI, dismissible neutral reminders, local saved offers and last-good offline cache.
- User authorized a GitHub push; private repository is the conservative default. Public visibility, store submission, Mozilla signing and paid services are not authorized by that push.

## Evidence on Hand

Implementation architecture and verification: `README.md`, `docs/ingestion.md`, `docs/n8n.md` and `docs/extension-verification.md`.

3 December 2026: real n8n ingestion found 91 category / 93 public-search products, including bol, and retained 63 unresolved approved-magazine references. Detail/sitemap HTML remains server-blocked; that does not prove expiry. Airbnb's stock flag is false; Foot Locker terms restrict use to Belgian stores. All current records remain unconfirmed. See `docs/n8n.md`; these are time-bound observations, not permanent availability claims.

## Product Principles

1. Discover broadly; state availability conservatively.
2. Never hide an offer just because its domain could not be resolved.
3. Explain redemption restrictions before sending a member to order.
4. Keep matching and personal preferences on the device.
5. Protect the last valid inventory when upstream sources fail.

## Accessibility & Inclusion

Implementation target: keyboard-operable interfaces, visible focus, meaningful status labels, adequate contrast, zoom support, reduced motion and non-disruptive reminders. No specialised user accessibility needs have been specified.
