import { NextRequest, NextResponse } from 'next/server';
import { getStoreInfo, normalizeStoreId } from '@/lib/stores';
import { ParsedReceiptData, ReceiptLineItem } from '@/types/receipt';

const RECEIPT_EXTRACTION_PROMPT = `You are an expert Costa Rica grocery receipt reader. Read EVERY single item on this receipt image with 100% precision.

Important Costa Rica receipt rules:
1. Maxi Pali / Mas x Menos / Walmart (Corporacion Supermercados Unidos):
   - Items often appear as: "<NAME> <11-12 DIGIT BARCODE> <LINE_TOTAL> G"
   - Multi-quantity items appear across 2 lines: line 1 has "<NAME> <BARCODE>", line 2 has "<QTY> X ¢<UNIT_PRICE> <LINE_TOTAL> G".
   - Weighted items appear across 2 lines: line 1 has "<NAME> <CODE>", line 2 has "<WEIGHT_KG>Kg A <PRICE_PER_KG>/Kg <LINE_TOTAL> G".
   - Discount lines right below an item like "PROMO AC06 -1,170" belong to that previous item: subtract the discount from that item's lineTotal and put the positive discount amount in "discount".
2. Auto Mercado:
   - Items appear as: "<QTY_OR_WEIGHT> <PRODUCT_NAME> <LINE_TOTAL.00> [G/E/M/C/O]".
   - Duplicate lines are separate purchases—keep every line item!
3. Never include Subtotal, Total, IVA tax breakdown rows, Tarjeta payment rows, Clave Numerica, or Tiquete Electronico lines as items.
4. Preserve all numbers accurately in Costa Rican colones (integers or decimals as printed; e.g. "2,900" is 2900, "3,145.00" is 3145).

Return ONLY valid JSON matching this exact shape:
{
  "store": "Maxi Palí" | "Auto Mercado" | "Más x Menos" | "Walmart" | "PriceSmart" | string,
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

function extractJsonObject(text: string): any {
  const cleaned = text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  const slice = start !== -1 && end > start ? cleaned.slice(start, end + 1) : cleaned;
  return JSON.parse(slice);
}

function parseBase64Payload(input: string): { mimeType: string; base64: string } | null {
  if (!input) return null;
  const match = input.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], base64: match[2] };
  }
  return { mimeType: 'image/jpeg', base64: input };
}

function normalizeVisionResponse(raw: any): ParsedReceiptData {
  const storeId = normalizeStoreId(raw?.store);
  const storeInfo = getStoreInfo(storeId);
  const rawItems = Array.isArray(raw?.items) ? raw.items : [];

  const items: ReceiptLineItem[] = rawItems
    .filter((it: any) => it && (it.name || it.rawName))
    .map((it: any, idx: number) => {
      const qty = Number(it.quantity) > 0 ? Number(it.quantity) : 1;
      const lineTotal = Math.max(0, Number(it.lineTotal) || 0);
      const unitPrice =
        Number(it.unitPrice) > 0
          ? Number(it.unitPrice)
          : qty > 0
          ? Math.round(lineTotal / qty)
          : lineTotal;
      const barcode = it.barcode ? String(it.barcode).replace(/\D/g, '') : undefined;

      return {
        id: `rcpt-ai-${Date.now()}-${idx}`,
        rawName: String(it.rawName || it.name).trim(),
        name: String(it.name || it.rawName).trim(),
        barcode: barcode && barcode.length >= 8 ? barcode : undefined,
        quantity: qty,
        unit: it.unit === 'kg' || qty % 1 !== 0 ? 'kg' : 'u',
        unitPrice,
        lineTotal,
        discount: Number(it.discount) > 0 ? Number(it.discount) : undefined,
        matchConfidence: 'receipt_only',
      };
    });

  const itemsSum = items.reduce((s, it) => s + (it.lineTotal || 0), 0);
  const total = Number(raw?.total) > 0 ? Number(raw.total) : Number(raw?.subtotal) || itemsSum;

  return {
    store: storeInfo.name,
    storeId,
    branch: raw?.branch ? String(raw.branch).trim() : undefined,
    purchaseDate: raw?.purchaseDate ? String(raw.purchaseDate).trim() : undefined,
    subtotal: Number(raw?.subtotal) > 0 ? Number(raw.subtotal) : undefined,
    total,
    currency: 'CRC',
    items,
    rawText: `[AI Vision] Extracted ${items.length} items from ${storeInfo.name}`,
  };
}

async function scanWithGemini(
  apiKey: string,
  mimeType: string,
  base64: string
): Promise<any> {
  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  let lastError = 'Gemini request failed';

  for (const model of models) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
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
      if (text) return extractJsonObject(text);
    } else {
      const errBody = await res.text();
      lastError = `Gemini (${model}) ${res.status}: ${errBody.slice(0, 180)}`;
      if (res.status === 400 || res.status === 401 || res.status === 403) break;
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

export async function GET() {
  const configuredProvider = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY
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
    const body = await req.json();
    const parsedImage = parseBase64Payload(body?.imageBase64 || '');
    if (!parsedImage) {
      return NextResponse.json({ error: 'Missing receipt image' }, { status: 400 });
    }

    const customKey =
      (req.headers.get('x-receipt-ai-key') || body?.clientApiKey || '').trim();
    const geminiKey =
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_AI_API_KEY ||
      (customKey.startsWith('AIza') ? customKey : '');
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
      provider = 'gemini';
      rawJson = await scanWithGemini(geminiKey, parsedImage.mimeType, parsedImage.base64);
    } else if (openaiKey) {
      provider = 'openai';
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
        error: error?.message || 'Vision scan failed',
      },
      { status: 502 }
    );
  }
}
