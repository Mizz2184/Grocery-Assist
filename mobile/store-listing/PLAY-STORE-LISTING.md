# Google Play Store Listing — Shop Assist

Use this content when filling out **Google Play Console → Store listing** and **Policy → App content**.

---

## 1. Main Store Listing

- **App name:** `Shop Assist`
- **Default language:** `English (United States)` (also add Spanish `es-419` localization below)
- **App or game:** `App`
- **Free or paid:** `Free`
- **Category:** `Shopping`

### Short description (max 80 chars)
- **EN:** `Compare Costa Rica supermarket prices, scan barcodes & share family lists.` (73 chars)
- **ES:** `Compara precios en supermercados de Costa Rica, escanea y comparte listas.` (74 chars)

### Full description (EN)
Find the best grocery prices across Costa Rica’s top supermarkets in one place.

Shop Assist helps you search products, scan barcodes in-store, compare prices across Maxi Palí, Auto Mercado, Más x Menos, PriceSmart, and Walmart, and organize one shopping list your whole family can share.

**Key features**
- **Multi-store price comparison:** Search once to compare everyday grocery prices and find the lowest option.
- **In-store barcode scanner:** Point your phone camera at any EAN/UPC barcode to check prices instantly or enter the code manually.
- **Smart shopping list:** Track quantities, check off items as you shop, estimate your total in Colones (₡) or USD ($), and see estimated savings.
- **Family sharing:** Create a family group, invite household members with Editor or Viewer permissions, and share grocery lists together.
- **Bilingual experience:** Switch seamlessly between English and Español at any time.

*Note: Product prices are gathered from supermarket websites and may vary in-store.*

### Full description (ES)
Encuentra los mejores precios en los principales supermercados de Costa Rica en un solo lugar.

Shop Assist te ayuda a buscar productos, escanear códigos de barras en tienda, comparar precios entre Maxi Palí, Auto Mercado, Más x Menos, PriceSmart y Walmart, y armar una lista de compras compartida con tu familia.

**Funciones principales**
- **Comparación de precios:** Busca una vez para comparar precios y encontrar la opción más barata.
- **Escáner de códigos de barras:** Apunta la cámara a cualquier código EAN/UPC para ver el precio al instante o ingrésalo manualmente.
- **Lista de compras inteligente:** Ajusta cantidades, marca artículos mientras compras, estima tu total en colones (₡) o dólares ($) y visualiza tu ahorro.
- **Listas familiares:** Crea un grupo familiar, invita miembros como Editor o Lector y mantén la lista sincronizada.
- **Bilingüe:** Cambia entre Español e Inglés cuando quieras.

*Nota: Los precios provienen de los sitios web de cada supermercado y pueden variar en sucursal.*

---

## 2. Graphics & Screenshots Checklist

- **App icon (512 × 512 PNG):** `mobile/store-listing/play-icon-512.png`
- **Feature graphic (1024 × 500 PNG):** `mobile/store-listing/feature-graphic-1024x500.png`
- **Phone screenshots (at least 2, recommended 4–6):** Take screenshots of Home, Search Results, Barcode Scanner, My List, and Family on a Pixel emulator or Android phone.

---

## 3. Policy & App Content (Play Console)

- **Privacy Policy URL:** `https://shop-assist.vercel.app/privacy`
- **Account Deletion URL (Data safety):** `https://shop-assist.vercel.app/delete-account`
- **In-app Account Deletion:** Available at `Profile → Delete my account`

### Data Safety Answers
- **Does your app collect or share any of the required user data types?** `Yes`
  - **Personal info → Name & Email address:** Collected for Account management & App functionality (encrypted in transit via HTTPS; not sold or shared for ads).
  - **App activity / User-generated content:** Grocery lists & family group memberships stored in Supabase for app functionality.
  - **Camera permission:** Used locally on-device for barcode scanning only; images/video are not collected or uploaded.
- **Is all user data encrypted in transit?** `Yes` (HTTPS / TLS)
- **Do you provide a way for users to request that their data is deleted?** `Yes` (`https://shop-assist.vercel.app/delete-account`)

### Ads & Target Audience
- **Ads:** `No, my app does not contain ads`
- **Target audience:** `13+` or `18+` (recommended to avoid extra Families Policy requirements)
- **Content rating:** Complete IARC questionnaire (no violence, gambling, or user-generated public feeds → `Everyone` / `E`).
