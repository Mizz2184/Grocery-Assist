import { NextResponse } from 'next/server';
import axios from 'axios';
import { POPULAR_PRODUCTS_FALLBACK } from '@/lib/stores';

interface PopularProduct {
  id: string;
  name: string;
  nameEs: string;
  brand: string;
  description: string;
  price: number;
  oldPrice?: number;
  discountLabel?: string;
  badgeType: 'off' | 'best';
  imageUrl: string;
  store: string;
  category: string;
  url: string;
  ean?: string;
}

const TARGET_STAPLES = [
  {
    query: 'aguacate hass',
    baseUrl: 'https://www.maxipali.co.cr',
    store: 'Maxi Palí',
    category: 'Produce',
    badgeType: 'off' as const,
  },
  {
    query: 'leche dos pinos 1 l',
    baseUrl: 'https://www.masxmenos.cr',
    store: 'Más x Menos',
    category: 'Dairy & Eggs',
    badgeType: 'best' as const,
  },
  {
    query: 'cafe 1820 molido',
    baseUrl: 'https://www.maxipali.co.cr',
    store: 'Maxi Palí',
    category: 'Pantry',
    badgeType: 'off' as const,
  },
  {
    query: 'huevos 15',
    baseUrl: 'https://www.walmart.co.cr',
    store: 'Walmart',
    category: 'Dairy & Eggs',
    badgeType: 'best' as const,
  },
  {
    query: 'arroz tio pelon',
    baseUrl: 'https://www.maxipali.co.cr',
    store: 'Maxi Palí',
    category: 'Pantry',
    badgeType: 'best' as const,
  },
  {
    query: 'tomate cherry',
    baseUrl: 'https://www.masxmenos.cr',
    store: 'Más x Menos',
    category: 'Produce',
    badgeType: 'off' as const,
  },
];

let cache: { items: PopularProduct[]; timestamp: number } | null = null;
const CACHE_TTL_MS = 15 * 60 * 1000;

async function fetchSingleStaple(
  spec: (typeof TARGET_STAPLES)[number]
): Promise<PopularProduct | null> {
  try {
    const url = `${spec.baseUrl}/api/catalog_system/pub/products/search/${encodeURIComponent(
      spec.query
    )}?map=ft&_from=0&_to=3`;
    const res = await axios.get(url, {
      timeout: 8000,
      validateStatus: (s) => s >= 200 && s < 300,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'application/json',
      },
    });
    if (!Array.isArray(res.data)) return null;

    const match = res.data.find(
      (p: any) =>
        p?.items?.[0]?.images?.[0]?.imageUrl &&
        Number(p?.items?.[0]?.sellers?.[0]?.commertialOffer?.Price) > 0
    );
    if (!match) return null;

    const sku = match.items[0];
    const offer = sku.sellers[0].commertialOffer;
    const price = Number(offer.Price);
    const listPrice = Number(offer.ListPrice) || price;
    const hasDiscount = listPrice > price;
    const pctOff = hasDiscount ? Math.round(((listPrice - price) / listPrice) * 100) : 0;

    return {
      id: String(match.productId),
      name: String(match.productName || '').trim(),
      nameEs: String(match.productName || '').trim(),
      brand: String(match.brand || '').trim(),
      description: String(match.description || spec.category).trim(),
      price,
      oldPrice: hasDiscount ? listPrice : undefined,
      discountLabel: pctOff >= 5 ? `${pctOff}% OFF` : undefined,
      badgeType: pctOff >= 5 ? 'off' : spec.badgeType,
      imageUrl: sku.images[0].imageUrl,
      store: spec.store,
      category: spec.category,
      url: `${spec.baseUrl}${match.link || ''}`,
      ean: sku.ean || '',
    };
  } catch {
    return null;
  }
}

export async function GET() {
  const now = Date.now();
  if (cache && now - cache.timestamp < CACHE_TTL_MS && cache.items.length > 0) {
    return NextResponse.json(cache.items);
  }

  const settled = await Promise.allSettled(TARGET_STAPLES.map(fetchSingleStaple));
  const liveItems = settled
    .filter((r): r is PromiseFulfilledResult<PopularProduct | null> => r.status === 'fulfilled')
    .map((r) => r.value)
    .filter((item): item is PopularProduct => item !== null);

  if (liveItems.length >= 4) {
    cache = { items: liveItems, timestamp: now };
    return NextResponse.json(liveItems);
  }

  return NextResponse.json(POPULAR_PRODUCTS_FALLBACK);
}
