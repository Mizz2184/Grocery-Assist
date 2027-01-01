import { NextRequest, NextResponse } from 'next/server';
import pLimit from 'p-limit';
import { normalizeStoreId, StoreId } from '@/lib/stores';
import { checkRateLimit, getAuthenticatedSupabase } from '@/lib/serverSecurity';
import {
  VTEX_STORES,
  searchAutoMercado,
  searchVtexByEan,
  searchVtexStore,
} from '@/lib/storeCatalog';
import { ReceiptLineItem } from '@/types/receipt';

function computeGs1CheckDigit(digits: string): string {
  let sum = 0;
  // Standard GS1 weight alternates x3, x1 from right to left
  for (let i = 0; i < digits.length; i++) {
    const d = parseInt(digits[digits.length - 1 - i], 10);
    sum += d * (i % 2 === 0 ? 3 : 1);
  }
  return String((10 - (sum % 10)) % 10);
}

function buildBarcodeCandidates(barcode: string): string[] {
  const clean = barcode.trim();
  const candidates = new Set<string>([clean]);

  if (clean.length === 12) {
    // Maxi Pali / CSU receipts often drop the final GS1 check digit on EAN-13
    candidates.add(`${clean}${computeGs1CheckDigit(clean)}`);
    candidates.add(`0${clean}`);
  } else if (clean.length === 11) {
    // 11-digit UPC-A without check digit -> compute 12-digit & 13-digit EAN variants
    const upc12 = `${clean}${computeGs1CheckDigit(clean)}`;
    candidates.add(upc12);
    candidates.add(`0${upc12}`);
    const ean13 = `0${clean}${computeGs1CheckDigit(`0${clean}`)}`;
    candidates.add(ean13);
  } else if (clean.length === 13 && clean.startsWith('0')) {
    candidates.add(clean.slice(1));
  }

  return Array.from(candidates);
}

function buildSearchTermFromPosName(rawName: string): string {
  return rawName
    .replace(/\b(\d+\s*(g|gr|ml|l|kg|u)|gnel|imp)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rate = checkRateLimit(`receipt-enrich:${auth.user.id}`, 20, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait a moment.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const storeId: StoreId = normalizeStoreId(body.storeId);
    const items: ReceiptLineItem[] = Array.isArray(body.items) ? body.items : [];

    if (items.length === 0) {
      return NextResponse.json({ items: [] });
    }

    const limit = pLimit(4);
    const vtexConfig = VTEX_STORES[storeId] || VTEX_STORES.maxipali;

    const enriched = await Promise.all(
      items.slice(0, 50).map((item) =>
        limit(async (): Promise<ReceiptLineItem> => {
          // 1. Exact barcode match first (common on Maxi Palí / Más x Menos / Walmart receipts)
          if (item.barcode && /^\d{8,14}$/.test(item.barcode)) {
            const candidates = buildBarcodeCandidates(item.barcode);
            let match = await searchVtexByEan(vtexConfig, candidates);
            if (!match) {
              for (const cfg of Object.values(VTEX_STORES)) {
                if (cfg.id === vtexConfig.id) continue;
                match = await searchVtexByEan(cfg, candidates);
                if (match) break;
              }
            }
            if (match) {
              return {
                ...item,
                name: match.name || item.name,
                brand: match.brand || item.brand,
                category: match.category || item.category,
                imageUrl: match.imageUrl || item.imageUrl,
                storeUrl: match.url || item.storeUrl,
                matchConfidence: 'barcode',
              };
            }
          }

          // 2. Fallback name match (for Auto Mercado receipts or blurry barcodes)
          const searchTerm = buildSearchTermFromPosName(item.rawName || item.name);
          if (searchTerm.length >= 3) {
            const results =
              storeId === 'automercado'
                ? await searchAutoMercado(searchTerm)
                : await searchVtexStore(vtexConfig, searchTerm);
            const first = results[0];
            if (first) {
              return {
                ...item,
                name: first.name || item.name,
                brand: first.brand || item.brand,
                category: first.category || item.category,
                imageUrl: first.imageUrl || item.imageUrl,
                storeUrl: first.url || item.storeUrl,
                matchConfidence: 'name',
              };
            }
          }

          return item;
        })
      )
    );

    return NextResponse.json({ items: enriched });
  } catch (error) {
    console.error('Receipt enrich API error:', error);
    return NextResponse.json({ error: 'Failed to enrich receipt items' }, { status: 500 });
  }
}
