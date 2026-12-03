import { StoreId } from '@/lib/stores';

export interface Product {
  id: string;
  name: string;
  translatedName?: string; // Name in the other language (English/Spanish)
  brand: string;
  description: string;
  price: number;
  imageUrl: string;
  store: string;
  ean?: string; // EAN barcode (optional since not all products may have it)
  category: string;
  subcategory?: string;
  unit?: string;
  quantity?: number;
  isAdded?: boolean;
  url: string;
  isMockProduct?: boolean;
  created_at?: string;
}

export interface BarcodeStoreOffer {
  store: string;
  storeId: StoreId;
  price: number;
  listPrice?: number;
  productName: string;
  description: string;
  imageUrl: string;
  url: string;
  matchType: 'exact_ean' | 'matched_name';
  isCheapest: boolean;
}

export interface BarcodeLookupResult extends Product {
  listPrice?: number;
  source: 'store_catalog' | 'open_food_facts';
  cheapestStore: BarcodeStoreOffer | null;
  highestPrice: number;
  savings: number;
  storeComparisons: BarcodeStoreOffer[];
}
