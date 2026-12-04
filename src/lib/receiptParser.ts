import { getStoreInfo, StoreId } from '@/lib/stores';
import { ParsedReceiptData, ReceiptLineItem } from '@/types/receipt';

const FOOTER_START_RE =
  /^(SUBTOTAL|TOTAL\b|TARJETAS?|REFERENCIA\s+INTERNA|IVA\s*COBRADO|DESGLOCE|INDICATIVOS|IVA%|PRECIO\s+IVA|#\s*ARTS|ARTS\.?\s*VENDIDOS|TIQUETE\s+ELECTRONICO|CLAVE:|PARA\s+CONOCER)/i;

const IGNORE_LINE_RE =
  /^(CED\.?\s*JUR|TDA#|OP#|TE#|TR#|CAJA:|CAJERO:|GRACIAS|SERVICIO\s*AL|AUT\s*MEDIANTE|CONSULTE|COBRA\s*AQUI|PARA\s*CAMBIOS|VISITE\s*LA|REGISTRO|EMITIDA|LA\s*RESOLUCION|VERSION|CODIGO:|HTTP|WWW\.|SAC@|TEL\s*:|FECHA\s+Y\s+HORA|CORPORACION\s+SUPERMERCADOS|G\s*1%|G\s*13%|G=\d+%)/i;

const MULTI_QTY_RE =
  /^\s*(\d+(?:[.,]\d+)?)\s*[xX×]\s*[¢c£€eE$]?\s*([\d.,]+)/;

const WEIGHT_RATE_RE =
  /^\s*(\d+(?:[.,]\d+)?)\s*(?:KG|Kg|kg|G|g)\s+[aA]\s+[¢c$]?\s*([\d.,]+)\s*\/?\s*(?:KG|Kg|kg)?\s+([\d.,]+)/;

const PROMO_RE =
  /(?:PROMO|DESC|DESCUENTO|AHORRO)\b.*?(-\s*[\d.,]+|\s[\d.,]+)\s*$/i;

/** Parses CR price strings like "2,900", "3,145.00", "1.786,00", or "900". */
export function parseReceiptNumber(raw: string): number {
  let clean = raw.replace(/[^\d.,-]/g, '').trim();
  if (!clean) return 0;

  const negative = clean.startsWith('-');
  if (negative) clean = clean.slice(1);

  if (/^\d{1,3}(?:,\d{3})+\.\d{2}$/.test(clean)) {
    const val = parseFloat(clean.replace(/,/g, ''));
    return negative ? -val : val;
  }
  if (/^\d{1,3}(?:\.\d{3})+,\d{2}$/.test(clean)) {
    const val = parseFloat(clean.replace(/\./g, '').replace(',', '.'));
    return negative ? -val : val;
  }
  if (/^\d{1,3}(?:,\d{3})+$/.test(clean)) {
    const val = parseInt(clean.replace(/,/g, ''), 10);
    return negative ? -val : val;
  }
  if (/^\d{1,3}(?:\.\d{3})+$/.test(clean)) {
    const val = parseInt(clean.replace(/\./g, ''), 10);
    return negative ? -val : val;
  }

  const normalized = clean.replace(/,/g, '');
  const val = parseFloat(normalized);
  if (Number.isNaN(val)) return 0;
  return negative ? -val : val;
}

export function detectReceiptStore(text: string): {
  store: string;
  storeId: StoreId;
  branch?: string;
} {
  const upper = text.toUpperCase();

  let storeId: StoreId = 'maxipali';
  if (
    /AUTO\s*MERCADO|AUTOMERCADO|800-800-AUTO|AUTOMERCADO\.CR|RIO\s*ORO|DESGLOCE\s+IVA|INDICATIVOS\s+IVA/i.test(
      upper
    )
  ) {
    storeId = 'automercado';
  } else if (/MAXI\s*PALI|MAXIPALI/i.test(upper)) {
    storeId = 'maxipali';
  } else if (/MAS\s*[X×]\s*MENOS|MASXMENOS/i.test(upper)) {
    storeId = 'masxmenos';
  } else if (/WAL[-\s]*MART/i.test(upper)) {
    storeId = 'walmart';
  } else if (/PRICESMART|PRICE\s*SMART/i.test(upper)) {
    storeId = 'pricesmart';
  } else if (/CORPORACION\s+SUPERMERCADOS\s+UNIDOS/i.test(upper)) {
    storeId = 'maxipali';
  }

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let branch: string | undefined;
  for (let i = 0; i < Math.min(lines.length, 8); i++) {
    const line = lines[i];
    if (/MAXI\s*PALI\s+([A-Z\s]{3,})/i.test(line)) {
      const m = line.match(/MAXI\s*PALI\s+([A-Z\s]{3,})/i);
      if (m?.[1]) branch = m[1].trim();
      break;
    }
    if (storeId === 'automercado' && /\(\s*([A-Z\s]{3,})\s*\)/i.test(line)) {
      const m = line.match(/\(\s*([A-Z\s]{3,})\s*\)/i);
      if (m?.[1]) branch = m[1].trim();
      break;
    }
  }

  const info = getStoreInfo(storeId);
  return { store: info.name, storeId, branch };
}

function stripOcrLineNoise(line: string): string {
  return line
    .replace(/^[|\\/\[\](){}.•·"'`~_*=—–-]+\s*/g, '')
    .replace(/^(?:[a-z]{1,3}|[A-Z][a-z]{1,3})\s+(?=[A-Z]{3,})/g, '')
    .replace(/\s*[|\\/\[\]{}~_*—–]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanProductName(raw: string): string {
  return stripOcrLineNoise(raw)
    .replace(/\b\d{8,14}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9.%]+$/g, '')
    .trim();
}

function makeItemId(idx: number): string {
  return `rcpt-item-${Date.now()}-${idx}`;
}

export function parseReceiptText(rawText: string): ParsedReceiptData {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => stripOcrLineNoise(l))
    .filter(Boolean);

  const { store, storeId, branch } = detectReceiptStore(rawText);

  let purchaseDate: string | undefined;
  let subtotal: number | undefined;
  let total = 0;
  let itemCountLabel: number | undefined;
  let inFooter = false;

  const items: ReceiptLineItem[] = [];
  let pendingItem: ReceiptLineItem | null = null;

  const flushPending = () => {
    if (pendingItem && (pendingItem.lineTotal > 0 || pendingItem.barcode)) {
      items.push(pendingItem);
    }
    pendingItem = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Extract purchase date (e.g., 28/11/26 or 21/11/2026)
    const dateMatch = line.match(/\b(\d{2}\/\d{2}\/(?:20)?\d{2})\b/);
    if (dateMatch && !purchaseDate) {
      purchaseDate = dateMatch[1];
    }

    const subMatch = line.match(/SUBTOTAL\s*[¢c$€]?\s*([\d.,]+)/i);
    if (subMatch) {
      flushPending();
      inFooter = true;
      const val = parseReceiptNumber(subMatch[1]);
      if (val > 0) subtotal = val;
      continue;
    }

    const totMatch = line.match(/(?:^|\s)TOTAL\s*:?\s*[¢c$€]?\s*([\d.,]+)/i);
    if (totMatch && !/SUBTOTAL|PRECIO\s+IVA/i.test(line)) {
      flushPending();
      inFooter = true;
      const val = parseReceiptNumber(totMatch[1]);
      if (val > 0) total = val;
      continue;
    }

    const artsMatch = line.match(/ARTS\.?\s*VENDIDOS\s*:?\s*(\d+)/i);
    if (artsMatch) {
      flushPending();
      inFooter = true;
      itemCountLabel = parseInt(artsMatch[1], 10);
      continue;
    }

    if (FOOTER_START_RE.test(line)) {
      flushPending();
      inFooter = true;
      continue;
    }

    // Never parse tax tables / payment lines / receipt keys after Subtotal/Total as products
    if (inFooter || IGNORE_LINE_RE.test(line)) {
      continue;
    }

    // Discount / promo line belonging to previous item
    if (PROMO_RE.test(line)) {
      const m = line.match(PROMO_RE);
      const disc = Math.abs(parseReceiptNumber(m?.[1] || '0'));
      if (disc > 0 && (pendingItem || items.length > 0)) {
        const target = pendingItem || items[items.length - 1];
        target.discount = (target.discount || 0) + disc;
        target.lineTotal = Math.max(0, target.lineTotal - disc);
        if (target.quantity > 0) {
          target.unitPrice = Math.round(target.lineTotal / target.quantity);
        }
      }
      continue;
    }

    // Weighted continuation line: e.g. "0.450Kg A 740/Kg 333 G"
    const weightMatch = line.match(WEIGHT_RATE_RE);
    if (weightMatch && pendingItem) {
      const weight = parseFloat(weightMatch[1].replace(',', '.')) || 1;
      const unitRate = parseReceiptNumber(weightMatch[2]);
      const lineTotal = parseReceiptNumber(weightMatch[3]);
      pendingItem.quantity = weight;
      pendingItem.unit = 'kg';
      pendingItem.unitPrice = unitRate || Math.round(lineTotal / weight);
      pendingItem.lineTotal = lineTotal;
      flushPending();
      continue;
    }

    // Multi-quantity continuation line: e.g. "2 X ¢400 800 G" or "6 X ¢570 3,420 G"
    const qtyMatch = line.match(MULTI_QTY_RE);
    if (qtyMatch && pendingItem) {
      const qty = parseFloat(qtyMatch[1].replace(',', '.')) || 1;
      const unitPrice = parseReceiptNumber(qtyMatch[2]);
      const afterUnit = line.slice(qtyMatch[0].length).trim();
      const tailPriceMatch = afterUnit.match(/([\d.,]+)\s*[GE6&€X]?$/i);
      const lineTotal = tailPriceMatch
        ? parseReceiptNumber(tailPriceMatch[1])
        : Math.round(qty * unitPrice);

      pendingItem.quantity = qty;
      pendingItem.unitPrice = unitPrice;
      pendingItem.lineTotal = lineTotal > 0 ? lineTotal : Math.round(qty * unitPrice);
      flushPending();
      continue;
    }

    // Auto Mercado format (or any qty-prefixed line): "<qty> <NAME> <PRICE> [G|E|M|C|O]"
    const autoMatch = line.match(
      /^(\d+(?:[.,]\d+)?)\s+([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9\s./-]{2,}?)\s+([\d]{1,3}(?:[.,]\d{3})*(?:\.\d{2})?|\d{3,6}\.\d{2})\s*[GEMCO6&€]?$/i
    );
    if (autoMatch) {
      const qty = parseFloat(autoMatch[1].replace(',', '.')) || 1;
      const isWeight = /\bkg\b/i.test(autoMatch[2]) || qty % 1 !== 0;
      const name = cleanProductName(autoMatch[2]);
      const lineTotal = parseReceiptNumber(autoMatch[3]);
      if (name.length >= 3 && lineTotal >= 50 && lineTotal < 500000) {
        flushPending();
        items.push({
          id: makeItemId(items.length),
          rawName: name,
          name,
          quantity: qty,
          unit: isWeight ? 'kg' : 'u',
          unitPrice: qty > 0 ? Math.round(lineTotal / qty) : lineTotal,
          lineTotal,
          matchConfidence: 'receipt_only',
        });
        continue;
      }
    }

    // Maxi Palí / Más x Menos / Walmart line WITH barcode + optional price
    const csuMatch = line.match(
      /^([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9\s./-]{1,34}?)\s+(\d{8,14}|4\d{3}K)\s*(?:([\d.,]+)\s*[GE6&€X]?)?$/i
    );
    if (csuMatch) {
      flushPending();
      const rawName = cleanProductName(csuMatch[1]);
      const code = csuMatch[2];
      const barcode = /^\d{8,14}$/.test(code) ? code : undefined;
      const parsedPrice = csuMatch[3] ? parseReceiptNumber(csuMatch[3]) : 0;

      if (rawName.length >= 2) {
        pendingItem = {
          id: makeItemId(items.length),
          rawName,
          name: rawName,
          barcode,
          quantity: 1,
          unit: 'u',
          unitPrice: parsedPrice,
          lineTotal: parsedPrice,
          matchConfidence: 'receipt_only',
        };
        continue;
      }
    }

    // General fallback item line: "<NAME> <PRICE> [G|E|6]"
    const generalMatch = line.match(
      /^([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9\s./-]{3,}?)\s+([\d]{1,3}(?:[.,]\d{3})+(?:\.\d{2})?|\d{3,6}(?:\.\d{2})?)\s*[GEMCO6&€]?$/i
    );
    if (generalMatch && !/\d{2}\/\d{2}\/\d{2}/.test(line)) {
      const name = cleanProductName(generalMatch[1]);
      const lineTotal = parseReceiptNumber(generalMatch[2]);
      if (
        name.length >= 3 &&
        !/^(CED|TDA|IVA|SUBTOTAL|TOTAL|TARJETA|CLAVE|TIQUETE|SERVICIO|CAJA|PRECIO|REFERENCIA|FECHA|TEL)/i.test(
          name
        ) &&
        lineTotal >= 50 &&
        lineTotal < 500000
      ) {
        flushPending();
        pendingItem = {
          id: makeItemId(items.length),
          rawName: name,
          name,
          quantity: 1,
          unit: 'u',
          unitPrice: lineTotal,
          lineTotal,
          matchConfidence: 'receipt_only',
        };
      }
    }
  }

  flushPending();

  const itemsSum = items.reduce((sum, it) => sum + (it.lineTotal || 0), 0);
  if (total <= 0) {
    total = subtotal || itemsSum;
  }

  return {
    store,
    storeId,
    branch,
    purchaseDate,
    subtotal,
    total,
    itemCountLabel,
    currency: 'CRC',
    items,
    rawText,
  };
}
