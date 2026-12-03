import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { Product } from '@/types/product';
import { StoreId, normalizeStoreId } from '@/lib/stores';

export interface VtexStoreConfig {
  id: StoreId;
  storeName: string;
  baseUrl: string;
}

export const VTEX_STORES: Record<string, VtexStoreConfig> = {
  maxipali: { id: 'maxipali', storeName: 'Maxi Palí', baseUrl: 'https://www.maxipali.co.cr' },
  masxmenos: { id: 'masxmenos', storeName: 'Más x Menos', baseUrl: 'https://www.masxmenos.cr' },
  walmart: { id: 'walmart', storeName: 'Walmart', baseUrl: 'https://www.walmart.co.cr' },
};

const ALGOLIA_APP_ID = 'FU5XFX7KNL';
const ALGOLIA_INDEX = 'Product_CatalogueV2';
const ALGOLIA_FALLBACK_KEY = '335287091ff4a66858e0ad021ca45b76';
let cachedAlgoliaKey: { key: string; fetchedAt: number } | null = null;

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

// Common English <-> Spanish grocery terms so English searches match Costa Rica store catalogs
const EN_TO_ES_TERMS: Record<string, string> = {
  milk: 'leche',
  rice: 'arroz',
  eggs: 'huevos',
  egg: 'huevo',
  bread: 'pan',
  coffee: 'cafe',
  chicken: 'pollo',
  cheese: 'queso',
  butter: 'mantequilla',
  avocado: 'aguacate',
  apple: 'manzana',
  apples: 'manzana',
  banana: 'banano',
  bananas: 'banano',
  tomato: 'tomate',
  tomatoes: 'tomate',
  onion: 'cebolla',
  potato: 'papa',
  potatoes: 'papa',
  carrot: 'zanahoria',
  broccoli: 'brocoli',
  sugar: 'azucar',
  salt: 'sal',
  oil: 'aceite',
  water: 'agua',
  juice: 'jugo',
  beans: 'frijoles',
  beef: 'res',
  pork: 'cerdo',
  fish: 'pescado',
  tuna: 'atun',
  ham: 'jamon',
  bacon: 'tocino',
  cookies: 'galletas',
  ice: 'hielo',
  'ice cream': 'helado',
  yogurt: 'yogurt',
  cereal: 'cereal',
  pasta: 'pasta',
  flour: 'harina',
  beer: 'cerveza',
  wine: 'vino',
};

const MATCH_STOP_WORDS = new Set([
  'de',
  'la',
  'el',
  'los',
  'las',
  'y',
  'en',
  'con',
  'sin',
  'para',
  'por',
  'un',
  'una',
  'caja',
  'bolsa',
  'botella',
  'paquete',
  'frasco',
  'lata',
  'unidad',
  'und',
  'u',
  'x',
]);

/** Strips HTML tags and decodes basic HTML entities into clean single-spaced text. */
export function stripHtml(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6])>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function expandSearchQueries(query: string): string[] {
  const clean = query.trim();
  const lower = clean.toLowerCase();
  const queries = new Set<string>([clean]);

  if (EN_TO_ES_TERMS[lower]) {
    queries.add(EN_TO_ES_TERMS[lower]);
  } else {
    const words = lower.split(/\s+/);
    const translated = words.map((w) => EN_TO_ES_TERMS[w] || w).join(' ');
    if (translated !== lower) {
      queries.add(translated);
    }
  }

  return Array.from(queries);
}

export async function getAutoMercadoAlgoliaKey(): Promise<string> {
  const now = Date.now();
  if (cachedAlgoliaKey && now - cachedAlgoliaKey.fetchedAt < 3600 * 1000) {
    return cachedAlgoliaKey.key;
  }

  try {
    const res = await axios.get<string>('https://automercado.cr/', {
      timeout: 8000,
      headers: { 'User-Agent': BROWSER_UA },
      responseType: 'text',
    });
    const match = typeof res.data === 'string' ? res.data.match(/"algoliaApiKey":"([^"]+)"/) : null;
    if (match?.[1]) {
      cachedAlgoliaKey = { key: match[1], fetchedAt: now };
      return match[1];
    }
  } catch {
    // Fall back to known public search-only key
  }

  return cachedAlgoliaKey?.key || ALGOLIA_FALLBACK_KEY;
}

function mapVtexItemToProduct(
  item: any,
  config: VtexStoreConfig,
  category: string = '',
  fallbackEan: string = ''
): (Product & { listPrice?: number }) | null {
  const firstSku = item?.items?.[0];
  const offer = firstSku?.sellers?.[0]?.commertialOffer;
  const price = Number(offer?.Price) || Number(offer?.ListPrice) || 0;
  if (price <= 0) return null;

  const listPrice = Number(offer?.ListPrice) || undefined;
  const name = (item?.productName || '').trim();
  if (!name) return null;

  const rawDesc = item?.description || item?.metaTagDescription || '';

  return {
    id: String(item.productId || uuidv4()),
    name,
    brand: (item.brand || '').trim(),
    description: stripHtml(rawDesc),
    price,
    listPrice: listPrice && listPrice > price ? listPrice : undefined,
    imageUrl: firstSku?.images?.[0]?.imageUrl || '',
    store: config.storeName,
    url: item.link?.startsWith('http') ? item.link : `${config.baseUrl}${item.link || ''}`,
    category: category || item.categories?.[0]?.replace(/^\/|\/$/g, '') || 'Abarrotes',
    ean: firstSku?.ean || fallbackEan || '',
  };
}

export async function searchVtexStore(
  config: VtexStoreConfig,
  query: string,
  category: string = ''
): Promise<(Product & { listPrice?: number })[]> {
  try {
    const searchUrl = `${config.baseUrl}/api/catalog_system/pub/products/search/${encodeURIComponent(
      query
    )}?map=ft&_from=0&_to=24`;

    const response = await axios.get(searchUrl, {
      timeout: 15000,
      validateStatus: (status) => status >= 200 && status < 300,
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: 'application/json',
        'Accept-Language': 'es-CR,es;q=0.9,en-US;q=0.8,en;q=0.7',
        Referer: `${config.baseUrl}/buscar?q=${encodeURIComponent(query)}`,
        Origin: config.baseUrl,
      },
    });

    if (!Array.isArray(response.data)) {
      return [];
    }

    const products: (Product & { listPrice?: number })[] = [];
    for (const item of response.data) {
      const mapped = mapVtexItemToProduct(item, config, category);
      if (mapped) products.push(mapped);
    }
    return products;
  } catch (error: any) {
    console.error(`Error searching ${config.storeName}:`, error?.message || error);
    return [];
  }
}

/** Queries a VTEX store catalog directly by barcode (`fq=alternateIds_Ean:<ean>`). */
export async function searchVtexByEan(
  config: VtexStoreConfig,
  eanCandidates: string[]
): Promise<(Product & { listPrice?: number }) | null> {
  for (const candidate of eanCandidates) {
    try {
      const url = `${config.baseUrl}/api/catalog_system/pub/products/search?fq=alternateIds_Ean:${encodeURIComponent(
        candidate
      )}`;
      const response = await axios.get(url, {
        timeout: 12000,
        validateStatus: (status) => status >= 200 && status < 300,
        headers: {
          'User-Agent': BROWSER_UA,
          Accept: 'application/json',
          'Accept-Language': 'es-CR,es;q=0.9,en-US;q=0.8,en;q=0.7',
          Referer: `${config.baseUrl}/`,
          Origin: config.baseUrl,
        },
      });

      if (Array.isArray(response.data) && response.data.length > 0) {
        for (const item of response.data) {
          const mapped = mapVtexItemToProduct(item, config, '', candidate);
          if (mapped) return mapped;
        }
      }
    } catch (error: any) {
      console.error(`Error EAN lookup on ${config.storeName}:`, error?.message || error);
    }
  }
  return null;
}

function slugifyAutoMercadoName(name: string): string {
  return encodeURIComponent(
    name
      .toLowerCase()
      .replace(/\s+/g, '-')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
  );
}

export async function searchAutoMercado(
  query: string,
  category: string = ''
): Promise<(Product & { listPrice?: number })[]> {
  try {
    const apiKey = await getAutoMercadoAlgoliaKey();
    const response = await axios.post(
      `https://${ALGOLIA_APP_ID}-dsn.algolia.net/1/indexes/${ALGOLIA_INDEX}/query`,
      {
        query,
        hitsPerPage: 25,
        filters: 'isCollectable:false',
      },
      {
        timeout: 12000,
        headers: {
          'X-Algolia-Application-Id': ALGOLIA_APP_ID,
          'X-Algolia-API-Key': apiKey,
          'Content-Type': 'application/json',
        },
      }
    );

    const hits = response.data?.hits;
    if (!Array.isArray(hits)) return [];

    const products: (Product & { listPrice?: number })[] = [];
    for (const hit of hits) {
      const storeEntries = Object.values(hit?.storeDetail || {}) as any[];
      const availableEntry =
        storeEntries.find((e) => e?.productAvailable && Number(e?.amount) > 0) ||
        storeEntries.find((e) => Number(e?.amount) > 0);
      const price = Number(availableEntry?.amount) || 0;
      if (price <= 0) continue;

      const name = (hit?.ecomDescription || hit?.parentProductid || '').trim();
      if (!name) continue;

      const productId = String(hit.productID || hit.objectID || hit.productNumber || uuidv4());
      const slug = slugifyAutoMercadoName(name);

      products.push({
        id: productId,
        name,
        brand: (hit.marca || hit.productPresentation || '').trim(),
        description: stripHtml(hit.descriptiveParagraph || hit.descriptionForSEO || ''),
        price,
        imageUrl: hit.imageUrl || '',
        store: 'Auto Mercado',
        url: `https://automercado.cr/p/${slug}/id/${productId}`,
        category: category || hit.parentProductid2 || 'Abarrotes',
        ean: String(hit.productNumber || ''),
      });
    }

    return products;
  } catch (error: any) {
    console.error('Error searching Auto Mercado:', error?.message || error);
    return [];
  }
}

export async function searchStoreWithQueries(
  storeKey: string,
  queries: string[],
  category: string
): Promise<(Product & { listPrice?: number })[]> {
  const key = normalizeStoreId(storeKey);

  const runForQuery = async (q: string): Promise<(Product & { listPrice?: number })[]> => {
    if (VTEX_STORES[key]) {
      return searchVtexStore(VTEX_STORES[key], q, category);
    }
    if (key === 'automercado') {
      return searchAutoMercado(q, category);
    }
    return [];
  };

  const settled = await Promise.allSettled(queries.map(runForQuery));
  const seen = new Set<string>();
  const merged: (Product & { listPrice?: number })[] = [];

  for (const res of settled) {
    if (res.status !== 'fulfilled') continue;
    for (const item of res.value) {
      const dedupeKey = `${item.store}:${item.id}`;
      if (!seen.has(dedupeKey)) {
        seen.add(dedupeKey);
        merged.push(item);
      }
    }
  }

  return merged;
}

function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/** Extracts canonical product weight/volume in grams or milliliters for size-aware matching. */
function extractCanonicalMeasure(text: string): { kind: 'mass' | 'vol'; value: number } | null {
  const clean = normalizeText(text);
  const volMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(ml|l|lt|lts|litros?|cc)\b/);
  if (volMatch) {
    const num = parseFloat(volMatch[1].replace(',', '.'));
    const unit = volMatch[2];
    const value = unit.startsWith('l') ? num * 1000 : num;
    return { kind: 'vol', value };
  }
  const massMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(kg|kilo|kilos|g|gr|gramos?)\b/);
  if (massMatch) {
    const num = parseFloat(massMatch[1].replace(',', '.'));
    const unit = massMatch[2];
    const value = unit.startsWith('k') ? num * 1000 : num;
    return { kind: 'mass', value };
  }
  return null;
}

function hasMultipackToken(text: string): boolean {
  return /\b(\d+\s*u|paquete|pack|sixpack|caja\s*x)\b/.test(normalizeText(text));
}

function tokenizeForMatch(text: string): string[] {
  return normalizeText(text)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !MATCH_STOP_WORDS.has(w) && !/^\d+(ml|l|g|gr|kg)$/.test(w));
}

/** Picks the closest matching product from another store while preventing size/pack mismatches. */
export function findBestCrossStoreMatch(
  targetName: string,
  targetBrand: string,
  candidates: (Product & { listPrice?: number })[]
): (Product & { listPrice?: number }) | null {
  if (!candidates.length) return null;

  const targetTokens = new Set(tokenizeForMatch(`${targetName} ${targetBrand}`));
  if (targetTokens.size === 0) return null;

  const targetMeasure = extractCanonicalMeasure(targetName);
  const targetIsMulti = hasMultipackToken(targetName);
  const normTargetBrand = normalizeText(targetBrand || '').trim();

  let best: (Product & { listPrice?: number }) | null = null;
  let bestScore = 0;

  for (const cand of candidates) {
    const candIsMulti = hasMultipackToken(cand.name);
    if (targetIsMulti !== candIsMulti) continue;

    if (targetMeasure) {
      const candMeasure = extractCanonicalMeasure(cand.name);
      if (candMeasure && candMeasure.kind === targetMeasure.kind) {
        const ratio = Math.abs(candMeasure.value - targetMeasure.value) / Math.max(targetMeasure.value, 1);
        if (ratio > 0.2) continue;
      }
    }

    const candTokens = new Set(tokenizeForMatch(`${cand.name} ${cand.brand}`));
    let overlap = 0;
    for (const tok of targetTokens) {
      if (candTokens.has(tok)) overlap++;
    }

    const ratio = overlap / Math.max(Math.min(targetTokens.size, candTokens.size), 1);
    let score = ratio;
    if (normTargetBrand && normalizeText(`${cand.brand} ${cand.name}`).includes(normTargetBrand)) {
      score += 0.2;
    }
    if (targetMeasure) {
      const candMeasure = extractCanonicalMeasure(cand.name);
      if (candMeasure && candMeasure.kind === targetMeasure.kind) {
        const diff = Math.abs(candMeasure.value - targetMeasure.value) / Math.max(targetMeasure.value, 1);
        if (diff <= 0.05) score += 0.15;
      }
    }

    if (overlap >= 2 && score > bestScore && ratio >= 0.45) {
      bestScore = score;
      best = cand;
    }
  }

  return best;
}
