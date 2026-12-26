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
- **Multi-store price comparison:** Search once to compare everyday grocery prices across Maxi Palí, Auto Mercado, Más x Menos, and Walmart and find the lowest option.
- **In-store barcode scanner:** Point your phone camera at any EAN/UPC barcode to view product details, description, and which store has it cheapest.
- **Receipt photo scanner:** Snap a photo of your supermarket receipt to automatically extract items, quantities, discounts, and prices and store your purchase history.
- **Smart shopping list:** Track quantities, check off items as you shop, estimate your total in Colones (₡) or USD ($), and see estimated savings.
- **Family sharing:** Create a family group, invite household members with Editor or Viewer permissions, and share grocery lists together.
- **Light & Dark mode, bilingual:** Switch between Light, Dark, or Auto theme and English or Español at any time.

*Note: Product prices are gathered from supermarket websites and may vary in-store.*

### Full description (ES)
Encuentra los mejores precios en los principales supermercados de Costa Rica en un solo lugar.

Shop Assist te ayuda a buscar productos, escanear códigos de barras en tienda, escanear fotos de recibos para guardar compras, comparar precios entre Maxi Palí, Auto Mercado, Más x Menos, PriceSmart y Walmart, y armar una lista de compras compartida con tu familia.

**Funciones principales**
- **Comparación de precios:** Busca una vez para comparar precios y encontrar la opción más barata.
- **Escáner de códigos de barras:** Apunta la cámara a cualquier código EAN/UPC para ver detalles, descripción y qué tienda lo tiene más barato.
- **Escáner de recibos:** Toma una foto de tu tiquete de compra para extraer productos, descuentos y precios y guardar tu historial.
- **Lista de compras inteligente:** Ajusta cantidades, marca artículos mientras compras, estima tu total en colones (₡) o dólares ($) y visualiza tu ahorro.
- **Listas familiares:** Crea un grupo familiar, invita miembros como Editor o Lector y mantén la lista sincronizada.
- **Modo Claro y Oscuro, bilingüe:** Cambia entre Modo Claro, Oscuro o Automático y Español o Inglés cuando quieras.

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
  - **Personal info → Name, Email address & User IDs:** Collected for Account management & App functionality via Supabase / optional Google Sign-In (encrypted in transit via HTTPS; not sold or shared for ads).
  - **App activity / User-generated content:** Grocery lists, saved receipt item summaries, & family group memberships stored for app functionality (plus transactional family invite emails via Loops).
  - **Photos / Videos → Photos (Optional, Ephemeral):** Barcode frames are decoded locally on-device. When a user explicitly scans a store receipt, the resized photo is processed ephemerally over HTTPS via Google Gemini API solely to extract product names and prices and is not permanently retained.
- **Is all user data encrypted in transit?** `Yes` (HTTPS / TLS)
- **Do you provide a way for users to request that their data is deleted?** `Yes` (`https://shop-assist.vercel.app/delete-account` and in-app `Profile → Delete my account`)

### Ads & Target Audience
- **Ads:** `No, my app does not contain ads`
- **Target audience:** `13+` or `18+` (recommended to avoid extra Families Policy requirements)
- **Content rating:** Complete IARC questionnaire (no violence, gambling, or user-generated public feeds → `Everyone` / `E`).
