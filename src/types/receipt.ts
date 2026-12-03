import { StoreId } from '@/lib/stores';

export interface ReceiptLineItem {
  id: string;
  rawName: string;
  name: string;
  barcode?: string;
  brand?: string;
  category?: string;
  imageUrl?: string;
  quantity: number;
  unit?: string;
  unitPrice: number;
  lineTotal: number;
  discount?: number;
  storeUrl?: string;
  matchConfidence?: 'barcode' | 'name' | 'receipt_only';
}

export interface ParsedReceiptData {
  store: string;
  storeId: StoreId;
  branch?: string;
  purchaseDate?: string;
  subtotal?: number;
  total: number;
  itemCountLabel?: number;
  currency: 'CRC';
  items: ReceiptLineItem[];
  rawText: string;
}

export interface SavedReceipt {
  id: string;
  user_id?: string;
  store: string;
  store_id: StoreId;
  branch?: string;
  purchase_date?: string;
  subtotal?: number;
  total: number;
  item_count: number;
  items: ReceiptLineItem[];
  raw_text?: string;
  created_at: string;
}
