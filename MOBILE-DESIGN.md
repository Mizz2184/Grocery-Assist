# MOBILE-DESIGN.md — Shop Assist Design Commitments

> Durable design specification generated using the installed mobile UI skills (`mobile-taste`, `mobile-design-system`, `mobile-design-review`, `platform-android`, `mobile-android-design`, `mobile-app-design`, `mobile-app-ui-design`, `hig-foundations`).

## App Read
- **App Read:** Consumer grocery price-comparison & collaborative family list utility for Costa Rica shoppers (Maxi Palí, Auto Mercado, Más x Menos, Walmart, PriceSmart); clean, organic, money-minded visual language on Next.js + Tailwind + Capacitor 8 Android shell.
- **Platforms:** Android first-class (API 36, edge-to-edge `SystemBars`), Web responsive (`max-w-[480px]` phone frame), iOS-ready.
- **Posture:** `unified-brand` with Android Material 3 navigation indicators, 48dp touch targets, and hardware back-button support.

## Three Dials
- `DESIGN_EXPRESSION: 5` (Branded-native: custom forest-green + tangerine palette, Plus Jakarta Sans typography, clean surfaces, conventional mobile navigation)
- `MOTION_INTENSITY: 4` (Subtle tactile press scales, bottom-sheet slide-up, `prefers-reduced-motion` honored)
- `VISUAL_DENSITY: 4` (Airy consumer spacing: 16px screen margins, 12px card gutters, scannable 2-column Home grid & single-column Search/List stacks)

## Nav Read
- **Auth Group (no TabBar):** `/` (Welcome) -> `/login`, `/register`, `/forgot-password`, `/reset-password`
- **Primary Tabs (5-item TabBar):**
  1. **Home** (`/dashboard`, plus `/stores`)
  2. **Search** (`/product-search`)
  3. **Scan** (`/barcode-scanner` — raised center green action, fullscreen camera modal)
  4. **My List** (`/grocery-list`)
  5. **Profile** (`/profile`, plus `/family`, `/notifications`)
- **Compliance & Legal Routes (no TabBar):** `/privacy`, `/terms`, `/delete-account`

## Design Tokens & WCAG Contrast
- `--canvas`: `#f6f7f9` (screen backdrop)
- `--surface`: `#ffffff` (cards, rows, inputs, bars)
- `--brand-green`: `#165b33` (8.14:1 on white — primary CTAs, active states, prices)
- `--brand-green-600`: `#1e824c` (4.50:1 on canvas — hero emphasis)
- `--action`: `#ff6b00` (icon-only quick-add `+`, scan line, filter icon button)
- `--action-cta`: `#cf4a00` (4.53:1 with white text — text-carrying orange CTAs)
- `--action-ink`: `#c2410c` (5.18:1 on white & under white — badges, orange labels)
- `--ink`: `#1a1d1e` (primary copy)
- `--ink-muted`: `#5b636b` (5.69:1 on canvas — WCAG AA compliant secondary copy)
- `--mint`: `#e8f5e9` / `--coral`: `#ffebee` / `--discount`: `#c62828` (4.92:1 on coral)

## Touch Target & Motion Floors
- Every interactive control meets >= 44×44px / 48×48dp hit target (via visual size or `.sa-hit-48` hit-area expansion).
- Skeleton shimmer placeholders (`animate-pulse`) on Search and My List prevent layout shift.
- `@media (prefers-reduced-motion: reduce)` disables non-essential animations.
