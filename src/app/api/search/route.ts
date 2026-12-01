import { NextRequest, NextResponse } from 'next/server';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { Product } from '@/types/product';

interface VtexStoreConfig {
  storeName: string;
  baseUrl: string;
}

const VTEX_STORES: Record<string, VtexStoreConfig> = {
  maxipali: { storeName: 'Maxi Palí', baseUrl: 'https://www.maxipali.co.cr' },
  masxmenos: { storeName: 'Más x Menos', baseUrl: 'https://www.masxmenos.cr' },
  walmart: { storeName: 'Walmart', baseUrl: 'https://www.walmart.co.cr' },
};

const ALGOLIA_APP_ID = 'FU5XFX7KNL';
const ALGOLIA_INDEX = 'Product_CatalogueV2';
const ALGOLIA_FALLBACK_KEY = '335287091ff4a66858e0ad021ca45b76';
let cachedAlgoliaKey: { key: string; fetchedAt: number } | null = null;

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

function expandSearchQueries(query: string): string[] {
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

async function getAutoMercadoAlgoliaKey(): Promise<string> {
  const now = Date.now();
  if (cachedAlgoliaKey && now - cachedAlgoliaKey.fetchedAt < 3600 * 1000) {
    return cachedAlgoliaKey.key;
  }

  try {
    const res = await axios.get<string>('https://automercado.cr/', {
      timeout: 8000,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      },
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

async function searchVtexStore(
  config: VtexStoreConfig,
  query: string,
  category: string = ''
): Promise<Product[]> {
  try {
    const searchUrl = `${config.baseUrl}/api/catalog_system/pub/products/search/${encodeURIComponent(
      query
    )}?map=ft&_from=0&_to=24`;

    const response = await axios.get(searchUrl, {
      timeout: 15000,
      validateStatus: (status) => status >= 200 && status < 300,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'application/json',
        'Accept-Language': 'es-CR,es;q=0.9,en-US;q=0.8,en;q=0.7',
        Referer: `${config.baseUrl}/buscar?q=${encodeURIComponent(query)}`,
        Origin: config.baseUrl,
      },
    });

    if (!Array.isArray(response.data)) {
      return [];
    }

    const products: Product[] = [];
    for (const item of response.data) {
      const firstSku = item?.items?.[0];
      const offer = firstSku?.sellers?.[0]?.commertialOffer;
      const price = Number(offer?.Price) || 0;
      if (price <= 0) continue;

      const name = (item?.productName || '').trim();
      if (!name) continue;

      products.push({
        id: String(item.productId || uuidv4()),
        name,
        brand: (item.brand || '').trim(),
        description: (item.description || '').trim(),
        price,
        imageUrl: firstSku?.images?.[0]?.imageUrl || '',
        store: config.storeName,
        url: `${config.baseUrl}${item.link || ''}`,
        category: category || item.categories?.[0]?.replace(/^\/|\/$/g, '') || 'Abarrotes',
        ean: firstSku?.ean || '',
      });
    }

    return products;
  } catch (error: any) {
    console.error(`Error searching ${config.storeName}:`, error?.message || error);
    return [];
  }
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

async function searchAutoMercado(query: string, category: string = ''): Promise<Product[]> {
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

    const products: Product[] = [];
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
        description: (hit.descriptiveParagraph || '').trim(),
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

async function searchStoreWithQueries(
  storeKey: string,
  queries: string[],
  category: string
): Promise<Product[]> {
  const key = storeKey.toLowerCase();

  const runForQuery = async (q: string): Promise<Product[]> => {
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
  const merged: Product[] = [];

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

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get('query') || '';
    const stores = (searchParams.get('stores') || 'maxipali,masxmenos,automercado,walmart')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const category = searchParams.get('category') || '';

    if (!query.trim()) {
      return NextResponse.json([], { status: 400 });
    }

    const queries = expandSearchQueries(query);
    const settled = await Promise.allSettled(
      stores.map((store) => searchStoreWithQueries(store, queries, category))
    );

    const allProducts: Product[] = [];
    for (const res of settled) {
      if (res.status === 'fulfilled') {
        allProducts.push(...res.value);
      }
    }

    allProducts.sort((a, b) => (a.price || 0) - (b.price || 0));
    return NextResponse.json(allProducts);
  } catch (error) {
    console.error('Search API error:', error);
    return NextResponse.json([], { status: 500 });
  }
}
