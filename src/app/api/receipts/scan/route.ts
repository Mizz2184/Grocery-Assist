import { NextRequest, NextResponse } from 'next/server';
import { getStoreInfo, normalizeStoreId } from '@/lib/stores';
import { parseReceiptNumber } from '@/lib/receiptParser';
import { checkRateLimit, getAuthenticatedSupabase } from '@/lib/serverSecurity';
import { ParsedReceiptData, ReceiptLineItem } from '@/types/receipt';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);
const MAX_BASE64_LENGTH = 8 * 1024 * 1024; // ~6MB binary image cap

export const maxDuration = 60;

const RECEIPT_EXTRACTION_PROMPT = `You are an expert Costa Rica grocery receipt reader. Read EVERY single item on this receipt image with 100% accuracy.

Costa Rica receipt rules:
1. Maxi Pali / Mas x Menos / Walmart (Corporacion Supermercados Unidos):
   - Single items: "<NAME> <11-12 DIGIT BARCODE> <LINE_TOTAL> G"
   - Multi-qty items span 2 lines: line 1 "<NAME> <BARCODE>", line 2 "<QTY> X ¢<UNIT_PRICE> <LINE_TOTAL> G".
   - Weighted items span 2 lines: line 1 "<NAME> <CODE>", line 2 "<WEIGHT_KG>Kg A <PRICE_PER_KG>/Kg <LINE_TOTAL> G".
   - Discount lines right below an item like "PROMO AC06 -1,170" belong to that previous item: put the positive discount amount in "discount" and the net paid amount (after discount) in "lineTotal".
2. Auto Mercado:
   - Items appear as: "<QTY_OR_WEIGHT> <PRODUCT_NAME> <LINE_TOTAL.00> [G/E/M/C/O]".
   - Duplicate lines are separate purchases — include EVERY line!
3. Never include Subtotal, Total, IVA tax breakdown rows, Tarjeta payment lines, Clave Numerica, or Tiquete Electronico lines as items.
4. Use clean plain numbers (no commas) for quantities and prices (e.g. 2900 not "2,900", 3145 not "3,145.00").

Return ONLY a valid JSON object matching this exact schema:
{
  "store": "Maxi Palí" | "Auto Mercado" | "Más x Menos" | "Walmart" | "PriceSmart",
  "branch": string | null,
  "purchaseDate": string | null,
  "subtotal": number | null,
  "total": number,
  "items": [
    {
      "rawName": string,
      "name": string,
      "barcode": string | null,
      "quantity": number,
      "unit": "u" | "kg",
      "unitPrice": number,
      "lineTotal": number,
      "discount": number | null
    }
  ]
}`;

const GEMINI_VISION_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-flash-lite-latest',
  'gemini-flash-latest',
];

function extractJsonObject(text: string): any {
  const cleaned = text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const objStart = cleaned.indexOf('{');
  const arrStart = cleaned.indexOf('[');
  if (arrStart !== -1 && (objStart === -1 || arrStart < objStart)) {
    const arrEnd = cleaned.lastIndexOf(']');
    const slice = arrEnd > arrStart ? cleaned.slice(arrStart, arrEnd + 1) : cleaned;
    return { items: JSON.parse(slice) };
  }
  const objEnd = cleaned.lastIndexOf('}');
  const slice = objStart !== -1 && objEnd > objStart ? cleaned.slice(objStart, objEnd + 1) : cleaned;
  const parsed = JSON.parse(slice);
  if (Array.isArray(parsed)) return { items: parsed };
  return parsed?.receipt || parsed;
}

function parseBase64Payload(input: string): { mimeType: string; base64: string } | null {
  if (!input || typeof input !== 'string') return null;
  if (input.length > MAX_BASE64_LENGTH) return null;
  const match = input.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (match) {
    const mimeType = match[1].toLowerCase();
    if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) return null;
    return { mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType, base64: match[2].replace(/\s+/g, '') };
  }
  if (!/^[A-Za-z0-9+/=\s]+$/.test(input)) return null;
  return { mimeType: 'image/jpeg', base64: input.replace(/\s+/g, '') };
}

function toNumber(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string') return parseReceiptNumber(val);
  return 0;
}

function normalizeVisionResponse(raw: any): ParsedReceiptData {
  const storeId = normalizeStoreId(raw?.store);
  const storeInfo = getStoreInfo(storeId);
  const rawItems = Array.isArray(raw?.items) ? raw.items : [];

  const items: ReceiptLineItem[] = rawItems
    .filter((it: any) => it && (it.name || it.rawName))
    .map((it: any, idx: number) => {
      const qtyRaw = toNumber(it.quantity);
      const qty = qtyRaw > 0 ? qtyRaw : 1;
      const lineTotal = Math.max(0, toNumber(it.lineTotal));
      const unitPriceRaw = toNumber(it.unitPrice);
      const discountRaw = Math.max(0, toNumber(it.discount));
      const barcode = it.barcode ? String(it.barcode).replace(/\D/g, '') : undefined;

      return {
        id: `rcpt-ai-${Date.now()}-${idx}`,
        rawName: String(it.rawName || it.name).trim(),
        name: String(it.name || it.rawName).trim(),
        barcode: barcode && barcode.length >= 8 ? barcode : undefined,
        quantity: qty,
        unit: it.unit === 'kg' || qty % 1 !== 0 ? 'kg' : 'u',
        unitPrice:
          unitPriceRaw > 0
            ? unitPriceRaw
            : qty > 0
            ? Math.round(lineTotal / qty)
            : lineTotal,
        lineTotal,
        discount: discountRaw > 0 ? discountRaw : undefined,
        matchConfidence: 'receipt_only',
      };
    });

  const subtotalVal = toNumber(raw?.subtotal);
  const parsedTotal = toNumber(raw?.total);

  // If the vision model returned gross lineTotal + separate discount, align net lineTotals to receipt total
  if (parsedTotal > 0) {
    const grossSum = items.reduce((s, it) => s + it.lineTotal, 0);
    const netSum = items.reduce(
      (s, it) => s + Math.max(0, it.lineTotal - (it.discount || 0)),
      0
    );
    const hasDiscounts = items.some((it) => (it.discount || 0) > 0);
    if (
      hasDiscounts &&
      Math.abs(netSum - parsedTotal) + 50 < Math.abs(grossSum - parsedTotal)
    ) {
      for (const it of items) {
        if (it.discount && it.lineTotal > it.discount) {
          it.lineTotal = Math.max(0, it.lineTotal - it.discount);
          if (it.quantity > 0) {
            it.unitPrice = Math.round(it.lineTotal / it.quantity);
          }
        }
      }
    }
  }

  const finalItemsSum = items.reduce((s, it) => s + (it.lineTotal || 0), 0);
  const total = parsedTotal > 0 ? parsedTotal : subtotalVal > 0 ? subtotalVal : finalItemsSum;

  return {
    store: storeInfo.name,
    storeId,
    branch: raw?.branch ? String(raw.branch).trim() : undefined,
    purchaseDate: raw?.purchaseDate ? String(raw.purchaseDate).trim() : undefined,
    subtotal: subtotalVal > 0 ? subtotalVal : undefined,
    total,
    currency: 'CRC',
    items,
    rawText: `[Gemini Vision] Extracted ${items.length} items from ${storeInfo.name}`,
  };
}

async function scanWithGemini(
  apiKey: string,
  mimeType: string,
  base64: string
): Promise<{ parsed: any; model: string }> {
  let lastError = 'Gemini request failed';

  for (const model of GEMINI_VISION_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: 'POST',
          signal: AbortSignal.timeout(32000),
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: RECEIPT_EXTRACTION_PROMPT },
                  { inline_data: { mime_type: mimeType, data: base64 } },
                ],
              },
            ],
            generationConfig: {
              temperature: 0,
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (text) {
          return { parsed: extractJsonObject(text), model };
        }
      } else {
        const errBody = await res.text();
        lastError = `Gemini (${model}) ${res.status}: ${errBody.slice(0, 180)}`;
        if (res.status === 401 || res.status === 403) break;
      }
    } catch (err: any) {
      lastError = `Gemini (${model}): ${err?.message || 'timeout'}`;
    }
  }

  throw new Error(lastError);
}

async function scanWithOpenAiCompatible(
  endpoint: string,
  apiKey: string,
  model: string,
  mimeType: string,
  base64: string
): Promise<any> {
  const res = await fetch(endpoint, {
    method: 'POST',
    signal: AbortSignal.timeout(32000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: RECEIPT_EXTRACTION_PROMPT },
            {
              type: 'image_url',
              image_url: { url: `data:${mimeType};base64,${base64}`, detail: 'high' },
            },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Vision API ${res.status}: ${errText.slice(0, 180)}`);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content || '';
  return extractJsonObject(content);
}

function isGeminiKey(key: string): boolean {
  return key.startsWith('AIza') || key.startsWith('AQ.');
}

export async function GET() {
  const configuredProvider =
    process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY
      ? 'gemini'
      : process.env.OPENAI_API_KEY
      ? 'openai'
      : process.env.OPENROUTER_API_KEY
      ? 'openrouter'
      : process.env.GROQ_API_KEY
      ? 'groq'
      : null;

  return NextResponse.json({
    aiConfigured: Boolean(configuredProvider),
    provider: configuredProvider,
  });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedSupabase(req);
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const limit = checkRateLimit(`receipt-scan:${auth.user.id}`, 15, 5 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Too many scan requests. Please try again shortly.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const rawImage = typeof body?.imageBase64 === 'string' ? body.imageBase64 : '';
    if (rawImage.length > MAX_BASE64_LENGTH) {
      return NextResponse.json(
        { error: 'Receipt image is too large (max 6 MB).' },
        { status: 413 }
      );
    }
    const parsedImage = parseBase64Payload(rawImage);
    if (!parsedImage) {
      return NextResponse.json({ error: 'Missing or invalid receipt image' }, { status: 400 });
    }

    const customKey =
      (req.headers.get('x-receipt-ai-key') || body?.clientApiKey || '').trim();
    const geminiKey =
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_AI_API_KEY ||
      (isGeminiKey(customKey) ? customKey : '');
    const openaiKey =
      process.env.OPENAI_API_KEY ||
      (customKey.startsWith('sk-') && !customKey.startsWith('sk-or-') ? customKey : '');
    const openrouterKey =
      process.env.OPENROUTER_API_KEY ||
      (customKey.startsWith('sk-or-') ? customKey : '');
    const groqKey =
      process.env.GROQ_API_KEY ||
      (customKey.startsWith('gsk_') ? customKey : '');

    if (!geminiKey && !openaiKey && !openrouterKey && !groqKey) {
      return NextResponse.json({ aiAvailable: false }, { status: 200 });
    }

    let rawJson: any;
    let provider = 'gemini';

    if (geminiKey) {
      const res = await scanWithGemini(geminiKey, parsedImage.mimeType, parsedImage.base64);
      rawJson = res.parsed;
      provider = res.model;
    } else if (openaiKey) {
      provider = 'gpt-4o-mini';
      rawJson = await scanWithOpenAiCompatible(
        'https://api.openai.com/v1/chat/completions',
        openaiKey,
        'gpt-4o-mini',
        parsedImage.mimeType,
        parsedImage.base64
      );
    } else if (openrouterKey) {
      provider = 'openrouter';
      rawJson = await scanWithOpenAiCompatible(
        'https://openrouter.ai/api/v1/chat/completions',
        openrouterKey,
        'google/gemini-2.0-flash-001',
        parsedImage.mimeType,
        parsedImage.base64
      );
    } else {
      provider = 'groq';
      rawJson = await scanWithOpenAiCompatible(
        'https://api.groq.com/openai/v1/chat/completions',
        groqKey,
        'meta-llama/llama-4-scout-17b-16e-instruct',
        parsedImage.mimeType,
        parsedImage.base64
      );
    }

    const parsed = normalizeVisionResponse(rawJson);
    return NextResponse.json({
      aiAvailable: true,
      provider,
      receipt: parsed,
    });
  } catch (error: any) {
    console.error('Receipt AI scan error:', error?.message || error);
    return NextResponse.json(
      {
        aiAvailable: true,
        error: 'Vision scan failed. Falling back to local OCR.',
      },
      { status: 502 }
    );
  }
}
