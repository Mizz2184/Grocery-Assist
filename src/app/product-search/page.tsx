'use client';

import { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Search,
  X,
  SlidersHorizontal,
  Plus,
  Check,
  ChevronDown,
  ChevronRight,
  Store,
} from 'lucide-react';
import { useAppContext } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { Product } from '@/types/product';
import {
  STORES,
  StoreId,
  getFallbackProductImage,
  getStoreInfo,
  normalizeStoreId,
} from '@/lib/stores';
import TopBar from '@/components/mobile/TopBar';
import StorePills from '@/components/mobile/StorePills';
import ProductDetailsSheet, { ProductDetailItem } from '@/components/mobile/ProductDetailsSheet';
import LoadingAnimation from '@/components/LoadingAnimation';
import { useToast } from '@/hooks/use-toast';

const CATEGORIES = [
  { id: 'all', en: 'All', es: 'Todo' },
  { id: 'Produce', en: 'Produce', es: 'Frutas y verduras' },
  { id: 'Dairy & Eggs', en: 'Dairy & Eggs', es: 'Lácteos y huevos' },
  { id: 'Bakery', en: 'Bakery', es: 'Panadería' },
  { id: 'Pantry', en: 'Pantry', es: 'Despensa' },
  { id: 'Drinks', en: 'Drinks', es: 'Bebidas' },
  { id: 'Household', en: 'Household', es: 'Hogar' },
];

type SortOption = 'price_asc' | 'name_asc' | 'discount';

function ProductSearchContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('query') || '';
  const initialStore = (searchParams.get('store') as StoreId | 'all') || 'all';
  const openFiltersInitially = searchParams.get('filters') === '1';

  const {
    language,
    formatPrice,
    defaultStore,
    groceryListCount,
    setGroceryListCount,
    t,
  } = useAppContext();
  const { user, getAccessToken } = useAuth();
  const { toast } = useToast();

  const [query, setQuery] = useState(initialQuery);
  const [selectedStore, setSelectedStore] = useState<StoreId | 'all'>(initialStore);
  const [results, setResults] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchPerformed, setSearchPerformed] = useState(false);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [activeProduct, setActiveProduct] = useState<ProductDetailItem | null>(null);

  // Filter sheet state (Screen 08)
  const [showFilters, setShowFilters] = useState(openFiltersInitially);
  const [filterStores, setFilterStores] = useState<StoreId[]>(
    initialStore !== 'all' ? [initialStore] : ['maxipali', 'masxmenos', 'automercado', 'walmart']
  );
  const [filterCategory, setFilterCategory] = useState('all');
  const [maxPrice, setMaxPrice] = useState(25000);
  const [sortBy, setSortBy] = useState<SortOption>('price_asc');
  const [onSaleOnly, setOnSaleOnly] = useState(false);

  const runSearch = async (
    searchTerm: string,
    storeChoice: StoreId | 'all',
    multiStores?: StoreId[]
  ) => {
    const trimmed = searchTerm.trim();
    if (!trimmed) return;

    setIsLoading(true);
    setError(null);
    setSearchPerformed(true);

    try {
      const storeList =
        storeChoice !== 'all'
          ? [storeChoice]
          : multiStores && multiStores.length > 0
          ? multiStores
          : ['maxipali', 'masxmenos', 'automercado', 'walmart'];

      const params = new URLSearchParams({
        query: trimmed,
        stores: storeList.join(','),
        language,
      });

      const res = await fetch(`/api/search?${params.toString()}`);
      if (!res.ok) throw new Error('Search request failed');
      const data = await res.json();
      if (data?.error) throw new Error(data.error);

      setResults(Array.isArray(data) ? data : []);
    } catch {
      setError(
        t(
          'Could not fetch products right now. Please try again.',
          'No se pudieron cargar los productos. Intenta de nuevo.'
        )
      );
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      runSearch(initialQuery, initialStore);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredResults = useMemo(() => {
    let list = [...results];

    if (selectedStore !== 'all') {
      list = list.filter((p) => normalizeStoreId(p.store) === selectedStore);
    } else if (filterStores.length > 0 && showFilters) {
      list = list.filter((p) => filterStores.includes(normalizeStoreId(p.store)));
    }

    if (filterCategory !== 'all') {
      list = list.filter((p) =>
        (p.category || '').toLowerCase().includes(filterCategory.toLowerCase())
      );
    }

    list = list.filter((p) => (Number(p.price) || 0) <= maxPrice);

    if (sortBy === 'price_asc') {
      list.sort((a, b) => (a.price || 0) - (b.price || 0));
    } else if (sortBy === 'name_asc') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }

    return list;
  }, [results, selectedStore, filterStores, showFilters, filterCategory, maxPrice, sortBy]);

  const lowestPrice = useMemo(() => {
    if (filteredResults.length === 0) return 0;
    return Math.min(...filteredResults.map((r) => Number(r.price) || Infinity));
  }, [filteredResults]);

  const handleQuickAdd = async (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    if (!user) {
      toast({
        title: t('Sign in required', 'Inicia sesión'),
        description: t('Log in to save items to your list.', 'Inicia sesión para guardar productos.'),
      });
      return;
    }
    if (addedIds[product.id]) return;

    try {
      const token = await getAccessToken();
      if (!token) throw new Error('Unauthorized');

      const res = await fetch('/api/grocery-list', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(product),
      });
      if (!res.ok) throw new Error('Failed');

      setAddedIds((prev) => ({ ...prev, [product.id]: true }));
      setGroceryListCount(groceryListCount + 1);
      toast({
        title: t('Added to My List', 'Agregado a Mi Lista'),
        description: product.name,
      });
    } catch {
      toast({
        title: t('Could not add item', 'No se pudo agregar'),
        variant: 'destructive',
      });
    }
  };

  const toggleFilterStore = (storeId: StoreId) => {
    setFilterStores((prev) =>
      prev.includes(storeId) ? prev.filter((id) => id !== storeId) : [...prev, storeId]
    );
  };

  return (
    <div className="flex-1 flex flex-col">
      <TopBar
        title={t('Search', 'Buscar')}
        right={
          <Link href="/grocery-list" className="sa-icon-btn" aria-label={t('My List', 'Mi Lista')}>
            <Store size={20} />
            {groceryListCount > 0 && <i className="count">{groceryListCount}</i>}
          </Link>
        }
      />

      <div className="px-4 flex-1 flex flex-col">
        {/* Search Input + Filter Square */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(query, selectedStore);
          }}
          className="flex gap-2.5"
        >
          <div className="flex-1 h-12 rounded-full bg-[var(--surface)] border border-[var(--border)] flex items-center gap-2.5 px-4">
            <Search size={20} className="text-[var(--ink-muted)] flex-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('Search products, brands…', 'Buscar productos, marcas…')}
              className="flex-1 bg-transparent border-0 outline-none text-[14px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-muted)] min-w-0"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setResults([]);
                  setSearchPerformed(false);
                }}
                className="sa-hit-48 w-[22px] h-[22px] rounded-full bg-[var(--border)] grid place-items-center text-[var(--ink)]"
                aria-label={t('Clear search', 'Limpiar búsqueda')}
              >
                <X size={13} strokeWidth={2.4} />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowFilters(true)}
            className="w-12 h-12 rounded-[12px] bg-[var(--action)] text-white grid place-items-center flex-none"
            aria-label={t('Filters', 'Filtros')}
          >
            <SlidersHorizontal size={20} />
          </button>
        </form>

        {/* Store Pills */}
        <div className="mt-3.5">
          <StorePills
            selectedStore={selectedStore}
            onSelect={(store) => {
              setSelectedStore(store);
              if (query.trim()) runSearch(query, store);
            }}
          />
        </div>

        {/* Quick suggestions before search */}
        {!searchPerformed && !isLoading && (
          <div className="mt-6">
            <h2 className="t-section mb-3">{t('Popular searches', 'Búsquedas populares')}</h2>
            <div className="flex flex-wrap gap-2">
              {['Leche', 'Arroz', 'Café', 'Pan Bimbo', 'Huevos', 'Aguacate', 'Pollo', 'Aceite'].map(
                (term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setQuery(term);
                      runSearch(term, selectedStore);
                    }}
                    className="sa-chip"
                  >
                    {term}
                  </button>
                )
              )}
            </div>
          </div>
        )}

        {/* Loading Skeleton */}
        {isLoading && (
          <div className="mt-4 space-y-3" aria-label={t('Searching stores…', 'Buscando en tiendas…')}>
            {[0, 1, 2, 3, 4].map((skeleton) => (
              <div
                key={skeleton}
                className="flex items-center gap-3 bg-[var(--surface)] rounded-[20px] p-2.5 pr-3.5 animate-pulse"
              >
                <div className="w-[72px] h-[72px] rounded-[16px] bg-[var(--canvas)] flex-none" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-3/4 rounded bg-[var(--canvas)]" />
                  <div className="h-3 w-1/2 rounded bg-[var(--canvas)]" />
                  <div className="h-4 w-1/3 rounded bg-[var(--canvas)]" />
                </div>
                <div className="w-8 h-8 rounded-full bg-[var(--canvas)] flex-none" />
              </div>
            ))}
          </div>
        )}

        {/* Error */}
        {error && !isLoading && (
          <div className="mt-4 rounded-[16px] bg-[var(--coral)] text-[var(--discount)] px-4 py-3 text-[13px] font-medium">
            {error}
          </div>
        )}

        {/* Results */}
        {!isLoading && searchPerformed && (
          <>
            <div className="flex items-center justify-between mt-4 mb-3">
              <span className="text-[15px] font-bold text-[var(--ink)]">
                {filteredResults.length} {t('results', 'resultados')}{' '}
                {query && (
                  <span className="t-meta font-medium">
                    {t('for', 'para')} “{query}”
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={() =>
                  setSortBy((prev) => (prev === 'price_asc' ? 'name_asc' : 'price_asc'))
                }
                className="text-[13px] font-medium text-[var(--ink-muted)] inline-flex items-center gap-1"
              >
                <span>
                  {sortBy === 'price_asc'
                    ? t('Price: low to high', 'Precio: menor a mayor')
                    : t('Name: A–Z', 'Nombre: A–Z')}
                </span>
                <ChevronDown size={14} strokeWidth={2.4} />
              </button>
            </div>

            {filteredResults.length === 0 ? (
              <div className="bg-[var(--surface)] rounded-[20px] p-6 text-center mt-2">
                <p className="font-semibold text-[15px] text-[var(--ink)]">
                  {t('No matching products found', 'No encontramos productos')}
                </p>
                <p className="t-body mt-1">
                  {t(
                    'Try searching in Spanish (e.g. "leche", "arroz") or choose All stores.',
                    'Intenta otro término o selecciona Todas las tiendas.'
                  )}
                </p>
              </div>
            ) : (
              <div className="space-y-3 pb-24">
                {filteredResults.map((product) => {
                  const storeInfo = getStoreInfo(product.store);
                  const fallbackImg = getFallbackProductImage(product.name, product.category);
                  const added = !!addedIds[product.id];
                  const isLowest = Number(product.price) === lowestPrice && lowestPrice > 0;

                  return (
                    <div
                      key={`${product.store}-${product.id}`}
                      onClick={() => setActiveProduct(product)}
                      className="flex items-center gap-3 bg-[var(--surface)] rounded-[20px] p-2.5 pr-3.5 cursor-pointer transition-transform active:scale-[0.985]"
                    >
                      <div className="w-[72px] h-[72px] rounded-[16px] bg-white border border-[var(--border)]/40 grid place-items-center flex-none p-1.5 overflow-hidden">
                        <img
                          src={product.imageUrl || fallbackImg}
                          alt={product.name}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = fallbackImg;
                          }}
                          className="w-14 h-14 object-contain"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <h3 className="text-[15px] font-semibold text-[var(--ink)] line-clamp-2 leading-snug">
                          {product.name}
                        </h3>
                        <p className="t-meta mt-0.5 mb-1.5 truncate">
                          {[product.brand, storeInfo.name].filter(Boolean).join(' · ')}
                        </p>
                        <div className="flex items-center gap-2">
                          <span className="text-[16px] font-bold text-[var(--brand-green)] num">
                            {formatPrice(product.price)}
                          </span>
                          <span
                            className={`sa-badge ${
                              isLowest ? 'sa-badge-low' : 'sa-badge-stock'
                            }`}
                          >
                            {isLowest
                              ? t('Lowest', 'Más bajo')
                              : t('In stock', 'Disponible')}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleQuickAdd(e, product)}
                        className={`sa-add-btn ${added ? 'done' : ''}`}
                        aria-label={t('Add to list', 'Agregar a lista')}
                      >
                        {added ? (
                          <Check size={17} strokeWidth={2.6} />
                        ) : (
                          <Plus size={17} strokeWidth={2.6} />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* Floating Store Compare Bar */}
        {filteredResults.length > 0 && (
          <div className="mt-auto mb-3">
            <Link href="/stores" className="sa-mintbar shadow-sm">
              <span className="lead">
                <Store size={18} />
              </span>
              <div className="flex-1 min-w-0">
                <b className="text-[14px] block text-[var(--ink)]">
                  {t('Compare across 5 stores', 'Comparar en 5 supermercados')}
                </b>
                <span className="text-[12px] text-[var(--ink-muted)] truncate block">
                  {filteredResults[0]?.name} {t('starts at', 'desde')}{' '}
                  {formatPrice(lowestPrice)}
                </span>
              </div>
              <ChevronRight size={18} className="text-[var(--brand-green)] flex-none" />
            </Link>
          </div>
        )}
      </div>

      {/* Screen 08: Filters Bottom Sheet */}
      {showFilters && (
        <>
          <div className="sa-scrim" onClick={() => setShowFilters(false)} />
          <div className="sa-sheet">
            <div className="sa-grab" />
            <div className="flex items-center justify-between mb-4">
              <h2 className="t-section text-[19px]">{t('Filters', 'Filtros')}</h2>
            <button
              type="button"
              onClick={() => {
                setFilterStores(['maxipali', 'masxmenos', 'automercado', 'walmart']);
                setFilterCategory('all');
                setMaxPrice(25000);
                setSortBy('price_asc');
                setOnSaleOnly(false);
              }}
              className="text-[14px] font-semibold text-[var(--brand-green)]"
            >
              {t('Reset', 'Reiniciar')}
            </button>
            </div>

            <div className="text-[13px] font-bold text-[var(--ink)] mb-2.5">
              {t('Stores', 'Tiendas')}
            </div>
            <div className="flex flex-wrap gap-2 mb-4">
              {STORES.map((store) => {
                const active = filterStores.includes(store.id);
                return (
                  <button
                    key={store.id}
                    type="button"
                    onClick={() => toggleFilterStore(store.id)}
                    className={`sa-chip ${active ? 'on' : ''}`}
                  >
                    {active && <Check size={14} strokeWidth={3} />}
                    <span>{store.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="text-[13px] font-bold text-[var(--ink)] mb-2.5">
              {t('Category', 'Categoría')}
            </div>
            <div className="flex flex-wrap gap-2 mb-4">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setFilterCategory(cat.id)}
                  className={`sa-chip ${filterCategory === cat.id ? 'on' : ''}`}
                >
                  {language === 'es' ? cat.es : cat.en}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between mb-2">
              <span className="text-[13px] font-bold text-[var(--ink)]">
                {t('Max price', 'Precio máximo')}
              </span>
              <span className="t-meta num">{formatPrice(maxPrice)}</span>
            </div>
            <input
              type="range"
              min={500}
              max={25000}
              step={250}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-[var(--brand-green)] mb-4"
            />

            <div className="text-[13px] font-bold text-[var(--ink)] mb-2.5">
              {t('Sort by', 'Ordenar por')}
            </div>
            <div className="sa-seg mb-4">
              <button
                type="button"
                onClick={() => setSortBy('price_asc')}
                className={sortBy === 'price_asc' ? 'on' : ''}
              >
                {t('Lowest price', 'Menor precio')}
              </button>
              <button
                type="button"
                onClick={() => setSortBy('name_asc')}
                className={sortBy === 'name_asc' ? 'on' : ''}
              >
                {t('Name', 'Nombre')}
              </button>
              <button
                type="button"
                onClick={() => setSortBy('discount')}
                className={sortBy === 'discount' ? 'on' : ''}
              >
                {t('Discount', 'Descuento')}
              </button>
            </div>

            <div className="flex items-center justify-between py-2 mb-4">
              <span className="text-[14px] font-medium text-[var(--ink)]">
                {t('On sale only', 'Solo en oferta')}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={onSaleOnly}
                onClick={() => setOnSaleOnly(!onSaleOnly)}
                className={`sa-tgl ${onSaleOnly ? 'on' : ''}`}
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedStore('all');
                setShowFilters(false);
                if (query.trim()) runSearch(query, 'all', filterStores);
              }}
              className="sa-btn sa-btn-primary"
            >
              {t(`Show ${filteredResults.length} results`, `Mostrar ${filteredResults.length} resultados`)}
            </button>
          </div>
        </>
      )}

      {/* Screen 09: Product Details */}
      <ProductDetailsSheet
        product={activeProduct}
        onClose={() => setActiveProduct(null)}
        onAdded={(p) => setAddedIds((prev) => ({ ...prev, [p.id]: true }))}
      />
    </div>
  );
}

export default function ProductSearchPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex items-center justify-center bg-[var(--canvas)]">
          <LoadingAnimation text="Loading search..." />
        </div>
      }
    >
      <ProductSearchContent />
    </Suspense>
  );
}
