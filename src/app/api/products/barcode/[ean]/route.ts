import { NextRequest, NextResponse } from 'next/server';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { BarcodeLookupResult, BarcodeStoreOffer, Product } from '@/types/product';
import { getStoreInfo, StoreId } from '@/lib/stores';
import {
  VTEX_STORES,
  searchVtexByEan,
  searchVtexStore,
  searchAutoMercado,
  findBestCrossStoreMatch,
  stripHtml,
} from '@/lib/storeCatalog';

function buildEanCandidates(rawEan: string): string[] {
  const candidates = new Set<string>([rawEan]);
  if (rawEan.length === 12) {
    candidates.add(`0${rawEan}`);
  } else if (rawEan.length === 13 && rawEan.startsWith('0')) {
    candidates.add(rawEan.slice(1));
  }
  return Array.from(candidates);
}

function buildSearchQueryFromProduct(name: string, brand: string): string {
  const cleanName = name
    .replace(/[()]/g, ' ')
    .replace(/\s*[-–|]\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const brandClean = (brand || '').trim();
  if (brandClean && !cleanName.toLowerCase().includes(brandClean.toLowerCase())) {
    return `${brandClean} ${cleanName}`.trim();
  }
  return cleanName;
}

interface OpenFoodFactsProduct {
  name: string;
  brand: string;
  description: string;
  imageUrl: string;
  category: string;
}

async function lookupOpenFoodFacts(ean: string): Promise<OpenFoodFactsProduct | null> {
  try {
    const res = await axios.get(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(ean)}.json`, {
      timeout: 7000,
      validateStatus: (s) => s >= 200 && s < 500,
    });
    if (res.data?.status !== 1 || !res.data?.product) return null;

    const p = res.data.product;
    const baseName = (p.product_name_es || p.product_name || p.product_name_en || p.generic_name || '').trim();
    if (!baseName) return null;

    const quantity = (p.quantity || '').replace(/\s*\be\b/gi, '').trim();
    const fullName = quantity && !baseName.toLowerCase().includes(quantity.toLowerCase())
      ? `${baseName} (${quantity})`
      : baseName;

    const brand = (p.brands || '').split(',')[0]?.trim() || '';
    const rawDesc =
      p.generic_name_es ||
      p.generic_name ||
      p.ingredients_text_es ||
      p.ingredients_text ||
      (p.categories ? String(p.categories).split(',').slice(0, 3).join(', ') : '');

    return {
      name: fullName,
      brand,
      description: stripHtml(rawDesc),
      imageUrl: p.image_front_url || p.image_url || '',
      category: (p.categories ? String(p.categories).split(',')[0] : '')?.trim() || 'Abarrotes',
    };
  } catch (error: any) {
    console.error('OpenFoodFacts lookup error:', error?.message || error);
    return null;
  }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ ean: string }> }
) {
  try {
    const { ean: rawParam } = await params;
    const ean = (rawParam || '').trim().replace(/\s+/g, '');

    if (!/^\d{8,14}$/.test(ean)) {
      return NextResponse.json(
        { error: 'Invalid barcode. Enter 8 to 14 digits.' },
        { status: 400 }
      );
    }

    const eanCandidates = buildEanCandidates(ean);
    const vtexConfigs = Object.values(VTEX_STORES);

    // 1. Query all VTEX stores directly by exact EAN in parallel
    const vtexResults = await Promise.allSettled(
      vtexConfigs.map((cfg) => searchVtexByEan(cfg, eanCandidates))
    );

    const matchedByStore = new Map<StoreId, { product: Product & { listPrice?: number }; matchType: 'exact_ean' | 'matched_name' }>();

    vtexResults.forEach((res, idx) => {
      if (res.status === 'fulfilled' && res.value) {
        const cfg = vtexConfigs[idx];
        matchedByStore.set(cfg.id, { product: res.value, matchType: 'exact_ean' });
      }
    });

    let primaryProduct: (Product & { listPrice?: number }) | null =
      Array.from(matchedByStore.values())[0]?.product || null;
    let source: 'store_catalog' | 'open_food_facts' = 'store_catalog';
    let offFallback: OpenFoodFactsProduct | null = null;

    // 2. If no CR store matched the exact EAN, query Open Food Facts for product identity
    if (!primaryProduct) {
      offFallback = await lookupOpenFoodFacts(ean);
      if (offFallback) {
        source = 'open_food_facts';
      }
    }

    const lookupName = primaryProduct?.name || offFallback?.name || '';
    const lookupBrand = primaryProduct?.brand || offFallback?.brand || '';

    // 3. Find prices in remaining CR stores (always Auto Mercado + any VTEX store without exact EAN hit)
    if (lookupName) {
      const searchQuery = buildSearchQueryFromProduct(lookupName, lookupBrand);
      const missingVtexStores = vtexConfigs.filter((cfg) => !matchedByStore.has(cfg.id));

      const crossStoreTasks: Array<{ storeId: StoreId; promise: Promise<(Product & { listPrice?: number })[]> }> = [
        { storeId: 'automercado', promise: searchAutoMercado(searchQuery) },
        ...missingVtexStores.map((cfg) => ({
          storeId: cfg.id,
          promise: searchVtexStore(cfg, searchQuery),
        })),
      ];

      const crossResults = await Promise.allSettled(crossStoreTasks.map((t) => t.promise));
      crossResults.forEach((res, idx) => {
        if (res.status !== 'fulfilled' || !res.value.length) return;
        const { storeId } = crossStoreTasks[idx];
        const match = findBestCrossStoreMatch(lookupName, lookupBrand, res.value);
        if (match) {
          matchedByStore.set(storeId, { product: match, matchType: 'matched_name' });
        }
      });
    }

    if (matchedByStore.size === 0 && !offFallback) {
      return NextResponse.json(
        { error: `No product found for barcode ${ean}` },
        { status: 404 }
      );
    }

    // 4. Sort store offers lowest-to-highest price, preferring exact EAN hits on ties
    const sortedEntries = Array.from(matchedByStore.values())
      .filter((entry) => Number(entry.product.price) > 0)
      .sort((a, b) => {
        if (a.product.price !== b.product.price) {
          return a.product.price - b.product.price;
        }
        if (a.matchType === b.matchType) return 0;
        return a.matchType === 'exact_ean' ? -1 : 1;
      });

    const lowestPrice = sortedEntries[0]?.product.price ?? 0;
    const storeComparisons: BarcodeStoreOffer[] = sortedEntries.map(({ product: p, matchType }) => {
      const info = getStoreInfo(p.store);
      return {
        store: info.name,
        storeId: info.id,
        price: p.price,
        listPrice: p.listPrice,
        productName: p.name,
        description: p.description,
        imageUrl: p.imageUrl,
        url: p.url,
        matchType,
        isCheapest: p.price === lowestPrice && lowestPrice > 0,
      };
    });

    const richestDesc =
      sortedEntries.find((e) => e.product.description?.trim())?.product.description ||
      offFallback?.description ||
      '';

    const richestImage =
      sortedEntries.find((e) => e.product.imageUrl?.trim())?.product.imageUrl ||
      offFallback?.imageUrl ||
      '';

    const winner = sortedEntries[0]?.product;
    const cheapestStore = storeComparisons[0] || null;
    const highestPrice =
      storeComparisons.length > 0
        ? Math.max(...storeComparisons.map((c) => c.price))
        : lowestPrice;
    const savings = Math.max(0, highestPrice - lowestPrice);

    const baseInfo = getStoreInfo(winner?.store);

    const payload: BarcodeLookupResult = {
      id: winner?.id || uuidv4(),
      name: winner?.name || offFallback?.name || `Product ${ean}`,
      brand: winner?.brand || offFallback?.brand || '',
      description:
        richestDesc ||
        [winner?.brand || offFallback?.brand, winner?.category || offFallback?.category]
          .filter(Boolean)
          .join(' · '),
      price: lowestPrice,
      listPrice: winner?.listPrice,
      imageUrl: richestImage,
      store: cheapestStore?.store || baseInfo.name,
      url: winner?.url || '',
      category: winner?.category || offFallback?.category || 'Abarrotes',
      ean,
      source,
      cheapestStore,
      highestPrice,
      savings,
      storeComparisons,
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error('Error in barcode search:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
