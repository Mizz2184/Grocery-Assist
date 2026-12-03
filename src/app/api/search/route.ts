import { NextRequest, NextResponse } from 'next/server';
import { Product } from '@/types/product';
import { expandSearchQueries, searchStoreWithQueries } from '@/lib/storeCatalog';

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
