import { NextRequest, NextResponse } from 'next/server';
import { Product } from '@/types/product';
import { expandSearchQueries, searchStoreWithQueries } from '@/lib/storeCatalog';

const ALLOWED_STORES = new Set([
  'maxipali',
  'masxmenos',
  'automercado',
  'walmart',
  'pricesmart',
]);

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const rawQuery = (searchParams.get('query') || '').trim();
    const query = rawQuery.slice(0, 120);
    const requestedStores = (
      searchParams.get('stores') || 'maxipali,masxmenos,automercado,walmart'
    )
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => ALLOWED_STORES.has(s));
    const stores =
      requestedStores.length > 0
        ? Array.from(new Set(requestedStores))
        : ['maxipali', 'masxmenos', 'automercado', 'walmart'];
    const category = (searchParams.get('category') || '').trim().slice(0, 60);

    if (!query) {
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
