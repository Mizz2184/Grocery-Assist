'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  MapPin,
  ChevronDown,
  ChevronRight,
  Bell,
  ListChecks,
  Search,
  SlidersHorizontal,
  CircleDollarSign,
  TrendingUp,
  Plus,
  Check,
  Receipt,
  Sun,
  Moon,
} from 'lucide-react';
import { loadUserReceipts } from '@/lib/receiptStorage';
import { useAppContext } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { useAppFamily } from '@/contexts/FamilyContext';
import { Product } from '@/types/product';
import {
  POPULAR_PRODUCTS_FALLBACK,
  StoreId,
  getFallbackProductImage,
  getStoreInfo,
} from '@/lib/stores';
import StorePills from '@/components/mobile/StorePills';
import ProductDetailsSheet, { ProductDetailItem } from '@/components/mobile/ProductDetailsSheet';
import LoadingAnimation from '@/components/LoadingAnimation';
import { useToast } from '@/hooks/use-toast';
import { useAndroidBackHandler } from '@/components/mobile/CapacitorBridge';

const PROMO_SLIDES = [
  {
    eyebrowEn: 'This week at Maxi Palí',
    eyebrowEs: 'Esta semana en Maxi Palí',
    titleEn: 'Up to 30% off fresh produce',
    titleEs: 'Hasta 30% en frutas y verduras',
    img: 'https://walmartcr.vteximg.com.br/arquivos/ids/343221/Tomate-Cherry-Grape-Empacado-300gr-1-61539.jpg?v=637992853287600000',
    fallbackImg: '/images/products/tomato.svg',
    store: 'maxipali' as StoreId,
    query: 'tomate',
  },
  {
    eyebrowEn: 'Más x Menos specials',
    eyebrowEs: 'Ofertas en Más x Menos',
    titleEn: 'Save on dairy & morning staples',
    titleEs: 'Ahorra en lácteos y desayuno',
    img: 'https://walmartcr.vteximg.com.br/arquivos/ids/752338/8969_01.jpg?v=638654984467830000',
    fallbackImg: '/images/products/milk.svg',
    store: 'masxmenos' as StoreId,
    query: 'leche',
  },
  {
    eyebrowEn: 'Auto Mercado weekend',
    eyebrowEs: 'Fin de semana Auto Mercado',
    titleEn: '20% off fresh roasted coffee',
    titleEs: '20% de descuento en café',
    img: 'https://ik.imagekit.io/autoenlinea/imgjpg/893407.jpg',
    fallbackImg: '/images/products/coffee.svg',
    store: 'automercado' as StoreId,
    query: 'cafe',
  },
];

const CR_LOCATIONS = [
  'San José, Costa Rica',
  'Heredia, Costa Rica',
  'Alajuela, Costa Rica',
  'Cartago, Costa Rica',
  'Liberia, Guanacaste',
];

export default function DashboardPage() {
  const router = useRouter();
  const {
    language,
    theme,
    toggleTheme,
    formatPrice,
    groceryListCount,
    setGroceryListCount,
    locationName,
    setLocationName,
    t,
  } = useAppContext();
  const { user, isLoading: authLoading, getAccessToken } = useAuth();
  const { notifications } = useAppFamily();
  const { toast } = useToast();

  const [selectedStore, setSelectedStore] = useState<StoreId | 'all'>('all');
  const [searchInput, setSearchInput] = useState('');
  const [promoIndex, setPromoIndex] = useState(0);
  const [monthlySpending, setMonthlySpending] = useState(0);
  const [popularProducts, setPopularProducts] = useState(POPULAR_PRODUCTS_FALLBACK);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [activeProduct, setActiveProduct] = useState<ProductDetailItem | null>(null);
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  useAndroidBackHandler(showLocationPicker, () => setShowLocationPicker(false));

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const userId = user?.id;

  useEffect(() => {
    let active = true;
    fetch('/api/popular')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && Array.isArray(data) && data.length > 0) {
          setPopularProducts(data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authLoading && !userId) {
      router.replace('/login');
    }
  }, [userId, authLoading, router]);

  useEffect(() => {
    let active = true;
    const loadSummary = async () => {
      if (!userId) return;
      try {
        const token = await getAccessToken();
        if (!token || !active) return;
        const res = await fetch('/api/grocery-list', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || !active) return;
        const json = await res.json();
        const items: Product[] = json.data || [];
        if (!active) return;
        setGroceryListCount(items.length);

        const now = new Date();
        const monthTotal = items
          .filter((item) => {
            if (!item.created_at) return true;
            const d = new Date(item.created_at);
            return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
          })
          .reduce((acc, item) => acc + (Number(item.price) || 0) * (item.quantity || 1), 0);

        const receipts = await loadUserReceipts(userId, token);
        const receiptMonthTotal = receipts
          .filter((r) => {
            if (!r.created_at) return true;
            const d = new Date(r.created_at);
            return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
          })
          .reduce((acc, r) => acc + (Number(r.total) || 0), 0);

        if (active) {
          setMonthlySpending(receiptMonthTotal > 0 ? receiptMonthTotal : monthTotal);
        }

        const existingMap: Record<string, boolean> = {};
        items.forEach((item) => {
          existingMap[item.id] = true;
        });
        setAddedIds(existingMap);
      } catch {
        // Silent dashboard fetch fallback
      }
    };
    loadSummary();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    const id = setInterval(() => {
      setPromoIndex((prev) => (prev + 1) % PROMO_SLIDES.length);
    }, 5500);
    return () => clearInterval(id);
  }, []);

  if (authLoading || !user) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[var(--canvas)]">
        <LoadingAnimation text={t('Loading Shop Assist…', 'Cargando Shop Assist…')} />
      </div>
    );
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    const params = new URLSearchParams();
    if (q) params.set('query', q);
    if (selectedStore !== 'all') params.set('store', selectedStore);
    router.push(`/product-search${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const handleStoreSelect = (store: StoreId | 'all') => {
    setSelectedStore(store);
    if (store !== 'all') {
      router.push(`/product-search?store=${store}`);
    }
  };

  const handleQuickAdd = async (
    e: React.MouseEvent,
    product: (typeof POPULAR_PRODUCTS_FALLBACK)[number]
  ) => {
    e.stopPropagation();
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
        body: JSON.stringify({
          id: product.id,
          name: language === 'es' ? product.nameEs : product.name,
          brand: product.brand,
          description: product.description,
          price: product.price,
          imageUrl: product.imageUrl,
          store: product.store,
          category: product.category,
          url: product.url,
          ean: product.ean,
        }),
      });
      if (!res.ok) throw new Error('Failed');

      setAddedIds((prev) => ({ ...prev, [product.id]: true }));
      setGroceryListCount(groceryListCount + 1);
      toast({
        title: t('Added to My List', 'Agregado a Mi Lista'),
        description: language === 'es' ? product.nameEs : product.name,
      });
    } catch {
      toast({
        title: t('Could not add item', 'Error al agregar'),
        variant: 'destructive',
      });
    }
  };

  const activePromo = PROMO_SLIDES[promoIndex];
  const estimatedSaved = monthlySpending > 0 ? Math.round(monthlySpending * 0.14) : 0;

  return (
    <div className="flex-1 px-4 pt-safe">
      {/* Header */}
      <header className="flex items-center justify-between pt-2 pb-3 gap-3">
        <button
          type="button"
          onClick={() => setShowLocationPicker(true)}
          className="flex flex-col items-start text-left min-w-0"
        >
          <span className="flex items-center gap-1 text-[12px] font-medium text-[var(--ink-muted)]">
            <MapPin size={13} />
            {t('Shopping near', 'Comprando cerca de')}
          </span>
          <span className="flex items-center gap-1 text-[16px] font-bold text-[var(--ink)] truncate max-w-[220px]">
            <span className="truncate">{locationName}</span>
            <ChevronDown size={16} strokeWidth={2.4} className="flex-none" />
          </span>
        </button>

        <div className="flex items-center gap-2 flex-none">
          <button
            type="button"
            onClick={toggleTheme}
            className="sa-icon-btn"
            aria-label={theme === 'dark' ? t('Switch to light mode', 'Cambiar a modo claro') : t('Switch to dark mode', 'Cambiar a modo oscuro')}
            title={theme === 'dark' ? t('Light mode', 'Modo claro') : t('Dark mode', 'Modo oscuro')}
          >
            {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <Link
            href="/notifications"
            className="sa-icon-btn"
            aria-label={t('Notifications', 'Notificaciones')}
          >
            <Bell size={20} />
            {unreadCount > 0 && <i className="dot" />}
          </Link>
          <Link
            href="/grocery-list"
            className="sa-icon-btn"
            aria-label={t('My List', 'Mi Lista')}
          >
            <ListChecks size={20} />
            {groceryListCount > 0 && <i className="count">{groceryListCount}</i>}
          </Link>
        </div>
      </header>

      {/* Hero Headline */}
      <p className="t-meta uppercase tracking-wide mt-1">
        {new Date().getHours() < 12
          ? t('Good morning', 'Buenos días')
          : new Date().getHours() < 18
          ? t('Good afternoon', 'Buenas tardes')
          : t('Good evening', 'Buenas noches')}
      </p>
      <h1 className="t-hero mt-0.5 mb-4">
        {language === 'es' ? (
          <>
            Encuentra los mejores <em>precios</em>
            <br />
            en cada supermercado.
          </>
        ) : (
          <>
            Find the best <em>prices</em>
            <br />
            in every store.
          </>
        )}
      </h1>

      {/* Search + Filter */}
      <form onSubmit={handleSearchSubmit} className="flex gap-2.5">
        <div className="flex-1 h-12 rounded-full bg-[var(--surface)] border border-[var(--border)] flex items-center gap-2.5 px-4">
          <Search size={20} className="text-[var(--ink-muted)] flex-none" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t('Search products, brands…', 'Buscar productos, marcas…')}
            className="flex-1 bg-transparent border-0 outline-none text-[14px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] min-w-0"
          />
        </div>
        <Link
          href="/product-search?filters=1"
          className="w-12 h-12 rounded-[12px] bg-[var(--action)] text-white grid place-items-center flex-none"
          aria-label={t('Filters', 'Filtros')}
        >
          <SlidersHorizontal size={20} />
        </Link>
      </form>

      {/* Store Pills */}
      <div className="mt-3.5">
        <StorePills selectedStore={selectedStore} onSelect={handleStoreSelect} />
      </div>

      {/* Promo Carousel */}
      <div
        onClick={() =>
          router.push(
            `/product-search?store=${activePromo.store}&query=${encodeURIComponent(activePromo.query)}`
          )
        }
        className="relative rounded-[20px] bg-[var(--promo)] text-white p-[18px] h-[150px] overflow-hidden mt-4 cursor-pointer"
      >
        <small className="text-[12px] font-semibold opacity-90 block">
          {language === 'es' ? activePromo.eyebrowEs : activePromo.eyebrowEn}
        </small>
        <h2 className="text-[19px] font-bold leading-snug mt-1.5 mb-3.5 max-w-[205px]">
          {language === 'es' ? activePromo.titleEs : activePromo.titleEn}
        </h2>
        <span className="inline-flex items-center gap-1 h-[34px] px-3.5 rounded-full bg-white text-[var(--promo)] text-[13px] font-semibold">
          {t('See deals', 'Ver ofertas')}
          <ChevronRight size={14} strokeWidth={2.6} />
        </span>
        <div className="absolute right-3 bottom-3 w-[104px] h-[104px] rounded-[22px] bg-white p-2 grid place-items-center shadow-sm pointer-events-none select-none overflow-hidden">
          <img
            src={activePromo.img}
            alt=""
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = activePromo.fallbackImg;
            }}
            className="w-full h-full object-contain"
          />
        </div>
      </div>

      <div className="flex gap-2 justify-center mt-2.5">
        {PROMO_SLIDES.map((_, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setPromoIndex(idx)}
            aria-label={`Promo ${idx + 1}`}
            className={`sa-hit-48 h-1.5 rounded-full transition-all ${
              promoIndex === idx ? 'w-[18px] bg-[var(--brand-green)]' : 'w-1.5 bg-[var(--border)]'
            }`}
          />
        ))}
      </div>

      {/* Monthly Spend Stat Card */}
      <div className="bg-[var(--surface)] rounded-[20px] px-4 py-3.5 flex items-center gap-3 mt-4">
        <span className="w-10 h-10 rounded-[12px] bg-[var(--mint)] text-[var(--brand-green)] grid place-items-center flex-none">
          <CircleDollarSign size={20} />
        </span>
        <div className="flex-1 min-w-0">
          <div className="t-meta">{t('Spent this month', 'Gastado este mes')}</div>
          <b className="num text-[18px] font-bold text-[var(--ink)]">
            {formatPrice(monthlySpending)}
          </b>
        </div>
        <span className="sa-badge sa-badge-stock">
          <TrendingUp size={12} strokeWidth={2.4} />
          {formatPrice(estimatedSaved)} {t('saved', 'ahorrado')}
        </span>
      </div>

      {/* Receipt Scanner Quick Action */}
      <Link
        href="/receipts"
        className="mt-3 flex items-center gap-3 bg-[var(--surface)] rounded-[20px] px-4 py-3 border border-[var(--border)]/60"
      >
        <span className="w-10 h-10 rounded-[12px] bg-[var(--mint)] text-[var(--brand-green)] grid place-items-center flex-none">
          <Receipt size={20} />
        </span>
        <div className="flex-1 min-w-0">
          <b className="text-[14px] font-bold text-[var(--ink)] block truncate">
            {t('Scan a store receipt', 'Escanear un recibo')}
          </b>
          <span className="t-meta block truncate">
            {t('Save products, prices & totals from your photo', 'Guarda productos y precios desde una foto')}
          </span>
        </div>
        <ChevronRight size={18} className="text-[var(--ink-muted)] flex-none" />
      </Link>

      {/* Popular this week */}
      <div className="flex items-center justify-between mt-5 mb-3">
        <h2 className="t-section">{t('Popular this week', 'Populares esta semana')}</h2>
        <Link
          href="/product-search?query=leche"
          className="text-[13px] font-semibold text-[var(--ink)] inline-flex items-center gap-1"
        >
          <span>{t('View all', 'Ver todo')}</span>
          <ChevronRight size={14} strokeWidth={2.4} />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 pb-4">
        {popularProducts.map((item) => {
          const displayName = language === 'es' ? item.nameEs : item.name;
          const storeInfo = getStoreInfo(item.store);
          const fallbackImg = getFallbackProductImage(displayName, item.category);
          const added = !!addedIds[item.id];
          return (
            <div
              key={item.id}
              onClick={() =>
                setActiveProduct({
                  ...item,
                  name: displayName,
                })
              }
              className="relative bg-[var(--surface)] rounded-[20px] px-3 pt-2.5 pb-3 cursor-pointer transition-transform active:scale-[0.98]"
            >
              <div className="h-[112px] rounded-[16px] bg-white border border-[var(--border)]/50 grid place-items-center mb-2.5 p-2 overflow-hidden">
                <img
                  src={item.imageUrl || fallbackImg}
                  alt={displayName}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = fallbackImg;
                  }}
                  className="max-h-[92px] w-auto object-contain"
                />
              </div>
              {item.badgeType === 'off' && item.discountLabel ? (
                <span className="sa-flag red">
                  {item.discountLabel.replace(' ', '\n')}
                </span>
              ) : (
                <span className="sa-flag blue">{t('Best\nprice', 'Mejor\nprecio')}</span>
              )}
              <h3 className="text-[14px] font-semibold leading-snug text-[var(--ink)] line-clamp-2 min-h-[38px]">
                {displayName}
              </h3>
              <p className="t-meta mt-0.5 mb-2 truncate">
                {item.brand} · {storeInfo.name}
              </p>
              <div className="flex items-center justify-between gap-1">
                <div className="min-w-0 truncate">
                  <span className="text-[16px] font-bold text-[var(--brand-green)] num">
                    {formatPrice(item.price)}
                  </span>
                  {item.oldPrice && (
                    <span className="text-[11px] text-[var(--ink-muted)] line-through ml-1 num">
                      {formatPrice(item.oldPrice)}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => handleQuickAdd(e, item)}
                  className={`sa-add-btn ${added ? 'done' : ''}`}
                  aria-label={t('Add to list', 'Agregar a lista')}
                >
                  {added ? <Check size={17} strokeWidth={2.6} /> : <Plus size={17} strokeWidth={2.6} />}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Location Picker Sheet */}
      {showLocationPicker && (
        <>
          <div className="sa-scrim" onClick={() => setShowLocationPicker(false)} />
          <div className="sa-sheet">
            <div className="sa-grab" />
            <h2 className="t-section text-[19px] mb-3">
              {t('Select shopping area', 'Seleccionar zona')}
            </h2>
            <div className="sa-group">
              {CR_LOCATIONS.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => {
                    setLocationName(loc);
                    setShowLocationPicker(false);
                  }}
                  className="sa-srow justify-between"
                >
                  <span className="flex items-center gap-2.5">
                    <MapPin size={18} className="text-[var(--brand-green)]" />
                    <span>{loc}</span>
                  </span>
                  {locationName === loc && (
                    <Check size={18} className="text-[var(--brand-green)]" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Product Details Overlay (Screen 09) */}
      <ProductDetailsSheet
        product={activeProduct}
        onClose={() => setActiveProduct(null)}
        onAdded={(p) => setAddedIds((prev) => ({ ...prev, [p.id]: true }))}
      />
    </div>
  );
}
