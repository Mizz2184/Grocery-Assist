# Shop-Assist

Shop-Assist helps people in Costa Rica find the cheapest groceries across Maxi Palí, Auto Mercado, Más x Menos, PriceSmart and Walmart, build one shopping list, and share it with their family. This system is the mobile app’s look: clean, organic, approachable — a cool off-white canvas, crisp white cards, forest green for trust and the main flow, tangerine orange for quick actions.

Derived from the grocery-app reference screens (Home, Product List, Product Details, My Cart) and adapted to Shop-Assist’s features: store search, barcode scan, price comparison, the shopping list, family sharing, and EN/ES + ₡/$ settings.

## Screens

Sixteen screens live under **Screens** in Components, in flow order:

1. Welcome → 2. Login → 3. Sign Up → 4. Forgot Password
5. Home → 6. Stores → 7. Search Results → 8. Filters (sheet)
9. Product Details → 10. Barcode Scanner
11. My List → 12. Empty List
13. Family → 14. Invite Member (sheet) → 15. Notifications → 16. Profile & Settings

Tab bar: **Home · Search · Scan · My List · Profile**. Scan is the raised green center button.

## Content fundamentals

- **Voice:** short, helpful, money-minded. Lead with the saving: “Cheapest at Maxi Palí — save ₡2,140”.
- **Bilingual:** every string ships in English and Spanish; the language toggle lives on Welcome, Sign Up and Profile. Keep labels short enough to survive Spanish (≈30% longer).
- **Prices:** colones by default, symbol first, thousands comma, no decimals — `₡1,095`. USD shows two decimals — `$2.15`. Always tabular numerals.
- **Product lines:** name (`card-title`), then `size · store` or `brand · store` in `meta`.
- **Stores** are always named in full with their accents: Maxi Palí, Más x Menos.
- **Estimates:** totals on My List are “Estimated” — prices come from store websites and can differ in-store.

## Visual foundations

- **Surfaces:** `canvas` (#F6F7F9) behind everything; `surface` white for cards, rows, inputs and bars. Depth comes from white-on-canvas, not shadows — only the tab bar and sticky bottom bars carry `shadow-bar`.
- **Green** (`brand-green`) means the main path and trust: primary CTAs, active pill and tab, prices, toggles, “Lowest” badges.
- **Orange** (`action`) means “add this now”: quick-add `+`, filter button, Add to List. It never carries small text — white on orange is 2.9:1. Use `action-ink` when orange must be text.
- **Tints:** `mint` for positive info (in stock, savings, focus halo); `coral` behind discounts and destructive actions.
- **Promo crimson** is for store deal banners only. **Badge blue** marks “Best price” flags.
- **Type:** Plus Jakarta Sans (Google Fonts) — hero 26/700, screen title 18/600, product title 22/700, price 28/800, card title 15/600, body 14/400 at 1.45, meta 12/500, badges 11/600.
- **Layout:** 16px (`space-4`) side padding; 12px (`space-3`) between cards and rows; two-column grid on Home; single-column stacks elsewhere.
- **Radii:** pills (`radius-pill`) for CTAs, search, store pills, badges, steppers; `radius-lg` 20px for cards and rows; `radius-md` 16px for inputs and image wells; `radius-sm` 12px for the filter button and tiles; `radius-xl` 24px for the Product Details hero.
- **Sheets:** filters and invites open as bottom sheets on `canvas` with a grab handle over a `scrim`.

## Iconography

Outline icons, 24px grid, 2px stroke with round caps and joins (Lucide-style), drawn in `currentColor`. 20–22px in bars and inputs, 16–18px inside chips and steppers. Active tab icons use a heavier 2.2px stroke. Store “logos” are monograms — initials on a store color — not the supermarkets’ real marks.

## Imagery

Product images sit centered on a `canvas` well (cards, rows) or a `mint` well (Product Details). The Products asset group holds flat placeholder illustrations until real product photos from the store catalogs are connected.

## Accessibility notes

- `ink-muted` on `canvas` is 4.4:1 — keep muted text on white cards where possible.
- `action` orange with white is a known shortfall kept from the reference design; it is limited to icons and 16px+ semibold labels.
- Touch targets: icon buttons 44px, quick-add 32px visual inside a 44px hit area, CTAs 56px.
