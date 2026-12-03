export type StoreId = 'maxipali' | 'automercado' | 'masxmenos' | 'pricesmart' | 'walmart';

export interface StoreInfo {
  id: StoreId;
  name: string;
  shortCode: string;
  monoClass: string;
  description: string;
  descriptionEs: string;
  itemCount: string;
  updatedLabel: string;
  updatedLabelEs: string;
  website: string;
}

export const STORES: StoreInfo[] = [
  {
    id: 'maxipali',
    name: 'Maxi Palí',
    shortCode: 'MP',
    monoClass: 'mono-mp',
    description: 'Low-price warehouse',
    descriptionEs: 'Bodega de precios bajos',
    itemCount: '4,812',
    updatedLabel: 'Today',
    updatedLabelEs: 'Hoy',
    website: 'https://www.maxipali.co.cr',
  },
  {
    id: 'automercado',
    name: 'Auto Mercado',
    shortCode: 'AM',
    monoClass: 'mono-am',
    description: 'Premium & imported',
    descriptionEs: 'Premium e importados',
    itemCount: '6,240',
    updatedLabel: 'Today',
    updatedLabelEs: 'Hoy',
    website: 'https://automercado.cr',
  },
  {
    id: 'masxmenos',
    name: 'Más x Menos',
    shortCode: 'MM',
    monoClass: 'mono-mm',
    description: 'Neighborhood supermarket',
    descriptionEs: 'Supermercado de cercanía',
    itemCount: '5,105',
    updatedLabel: 'Today',
    updatedLabelEs: 'Hoy',
    website: 'https://www.masxmenos.cr',
  },
  {
    id: 'pricesmart',
    name: 'PriceSmart',
    shortCode: 'PS',
    monoClass: 'mono-ps',
    description: 'Membership warehouse',
    descriptionEs: 'Club de compras',
    itemCount: '2,930',
    updatedLabel: 'Today',
    updatedLabelEs: 'Hoy',
    website: 'https://www.pricesmart.com',
  },
  {
    id: 'walmart',
    name: 'Walmart',
    shortCode: 'WM',
    monoClass: 'mono-wm',
    description: 'Hypermarket',
    descriptionEs: 'Hipermercado',
    itemCount: '7,418',
    updatedLabel: 'Today',
    updatedLabelEs: 'Hoy',
    website: 'https://www.walmart.co.cr',
  },
];

export function normalizeStoreId(storeName?: string | null): StoreId {
  const s = (storeName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  if (s.includes('automercado')) return 'automercado';
  if (s.includes('masxmenos')) return 'masxmenos';
  if (s.includes('pricesmart')) return 'pricesmart';
  if (s.includes('walmart')) return 'walmart';
  return 'maxipali';
}

export function getStoreInfo(storeNameOrId?: string | null): StoreInfo {
  const id = normalizeStoreId(storeNameOrId);
  return STORES.find((s) => s.id === id) || STORES[0];
}

export function getFallbackProductImage(name?: string, category?: string): string {
  const text = `${name || ''} ${category || ''}`.toLowerCase();
  if (text.includes('aguacate') || text.includes('avocado')) return '/images/products/avocado.svg';
  if (text.includes('leche') || text.includes('milk') || text.includes('yogurt')) return '/images/products/milk.svg';
  if (text.includes('pan') || text.includes('bread') || text.includes('bimbo')) return '/images/products/bread.svg';
  if (text.includes('banano') || text.includes('banana') || text.includes('plátano')) return '/images/products/banana.svg';
  if (text.includes('manzana') || text.includes('apple')) return '/images/products/apple.svg';
  if (text.includes('café') || text.includes('cafe') || text.includes('coffee')) return '/images/products/coffee.svg';
  if (text.includes('queso') || text.includes('cheese')) return '/images/products/cheese.svg';
  if (text.includes('huevo') || text.includes('egg')) return '/images/products/eggs.svg';
  if (text.includes('arroz') || text.includes('rice')) return '/images/products/rice.svg';
  if (text.includes('tomate') || text.includes('tomato')) return '/images/products/tomato.svg';
  if (text.includes('zanahoria') || text.includes('carrot')) return '/images/products/carrot.svg';
  if (text.includes('brócoli') || text.includes('brocoli') || text.includes('broccoli')) return '/images/products/broccoli.svg';
  return '/images/products/apple.svg';
}

export const POPULAR_PRODUCTS_FALLBACK = [
  {
    id: '4069680',
    name: 'Hass Avocado (1 kg)',
    nameEs: 'Aguacate Hass (1 kg)',
    brand: 'Hortifruti',
    description: 'Aguacate Hortifruti Hass Kilo · Produce',
    price: 2200,
    oldPrice: 2550,
    discountLabel: '14% OFF',
    badgeType: 'off' as const,
    imageUrl:
      'https://walmartcr.vteximg.com.br/arquivos/ids/1065195/aguacate-hortifruti-hass-kilo-precio-indicado-por-kilo-2676990000009.jpg?v=639063509099970000',
    store: 'Maxi Palí',
    category: 'Produce',
    url: 'https://www.maxipali.co.cr/aguacate-hass-kilo/p',
    ean: '2676990000009',
  },
  {
    id: '4017386',
    name: 'Semi-Skim Milk 1 L',
    nameEs: 'Leche Semidescremada 1 L',
    brand: 'Dos Pinos',
    description: 'Leche Semidescremada Dos Pinos 1 L · Dairy & Eggs',
    price: 1050,
    badgeType: 'best' as const,
    imageUrl:
      'https://walmartcr.vteximg.com.br/arquivos/ids/752338/8969_01.jpg?v=638654984467830000',
    store: 'Más x Menos',
    category: 'Dairy & Eggs',
    url: 'https://www.masxmenos.cr/leche-dos-pinos-semidescremada-1-l-4/p',
    ean: '7441001601064',
  },
  {
    id: '4068118',
    name: 'Ground Coffee 1820 (125 g)',
    nameEs: 'Café Molido 1820 (125 g)',
    brand: 'Café 1820',
    description: 'Café molido 1820 clásico · Pantry',
    price: 1200,
    oldPrice: 1350,
    discountLabel: '11% OFF',
    badgeType: 'off' as const,
    imageUrl:
      'https://walmartcr.vteximg.com.br/arquivos/ids/453320/Caf-1820-Puro-Molido-125gr-1-84194.jpg?v=638315557393000000',
    store: 'Maxi Palí',
    category: 'Pantry',
    url: 'https://www.maxipali.co.cr/cafe-1820-puro-molido-125gr/p',
    ean: '7441006818290',
  },
  {
    id: '4011172',
    name: 'Omega Eggs, 15 pack',
    nameEs: 'Huevos Omega, 15 uds',
    brand: 'Marketside',
    description: 'Huevo Gallina Omega Cartón de 15 Uds · Dairy & Eggs',
    price: 2110,
    badgeType: 'best' as const,
    imageUrl:
      'https://walmartcr.vteximg.com.br/arquivos/ids/1108789/huevo-gallina-precio-indicado-por-kilo-marketside-omega-carton-de-15-uds-2618380000008.jpg?v=639147360900930000',
    store: 'Walmart',
    category: 'Dairy & Eggs',
    url: 'https://www.walmart.co.cr/huevo-gallina-don-cristobal-omega-15unidades-kilo/p',
    ean: '2618380000008',
  },
];
