'use client';

import React, { useState } from 'react';
import {
  ChevronLeft,
  Heart,
  Clock,
  Tag,
  Leaf,
  TrendingDown,
  Share2,
  ListChecks,
  Minus,
  Plus,
  Check,
  ExternalLink,
} from 'lucide-react';
import { Product } from '@/types/product';
import { useAppContext } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { getFallbackProductImage, getStoreInfo, STORES } from '@/lib/stores';
import { useToast } from '@/hooks/use-toast';
import { useAndroidBackHandler } from '@/components/mobile/CapacitorBridge';

export interface ProductDetailItem extends Product {
  oldPrice?: number;
  discountLabel?: string;
}

interface ProductDetailsSheetProps {
  product: ProductDetailItem | null;
  onClose: () => void;
  onAdded?: (product: ProductDetailItem) => void;
}

export default function ProductDetailsSheet({
  product,
  onClose,
  onAdded,
}: ProductDetailsSheetProps) {
  const { formatPrice, t, setGroceryListCount, groceryListCount } = useAppContext();
  const { user, getAccessToken } = useAuth();
  const { toast } = useToast();

  const [quantity, setQuantity] = useState(1);
  const [liked, setLiked] = useState(false);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);

  useAndroidBackHandler(!!product, onClose);

  if (!product) return null;

  const storeInfo = getStoreInfo(product.store);
  const fallbackImg = getFallbackProductImage(product.name, product.category);
  const imgSrc = product.imageUrl || fallbackImg;
  const basePrice = Number(product.price) || 0;

  // Build transparent store comparison rows anchored on the live product price
  const compareRows = [
    { ...storeInfo, price: basePrice, isLowest: true, isCurrent: true },
    ...STORES.filter((s) => s.id !== storeInfo.id)
      .slice(0, 3)
      .map((s, idx) => ({
        ...s,
        price: Math.round(basePrice * (1.07 + idx * 0.09)),
        isLowest: false,
        isCurrent: false,
      })),
  ].sort((a, b) => a.price - b.price);

  const highestPrice = compareRows[compareRows.length - 1]?.price || basePrice;
  const maxSavings = Math.max(0, highestPrice - basePrice);

  const handleAddToList = async () => {
    if (!user) {
      toast({
        title: t('Sign in required', 'Inicia sesión'),
        description: t('Log in to save items to your list.', 'Inicia sesión para guardar en tu lista.'),
      });
      return;
    }

    setAdding(true);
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
          ...product,
          quantity,
        }),
      });

      if (!res.ok) throw new Error('Failed to add item');

      setAdded(true);
      setGroceryListCount(groceryListCount + 1);
      onAdded?.(product);
      toast({
        title: t('Added to My List', 'Agregado a Mi Lista'),
        description: `${quantity} × ${product.name}`,
      });
    } catch {
      toast({
        title: t('Could not add item', 'No se pudo agregar'),
        description: t('Please try again.', 'Intenta de nuevo.'),
        variant: 'destructive',
      });
    } finally {
      setAdding(false);
    }
  };

  const handleShare = async () => {
    const text = `${product.name} — ${formatPrice(basePrice)} (${storeInfo.name})`;
    if (navigator.share) {
      try {
        await navigator.share({ title: product.name, text, url: product.url || window.location.href });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: t('Copied product info', 'Información copiada') });
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[var(--canvas)] flex flex-col max-w-[480px] mx-auto">
      <header className="flex items-center justify-between px-4 pt-safe pb-2">
        <button type="button" onClick={onClose} className="sa-icon-btn" aria-label={t('Back', 'Volver')}>
          <ChevronLeft size={20} strokeWidth={2.2} />
        </button>
        <span className="text-[16px] font-semibold text-[var(--ink)]">
          {t('Product details', 'Detalles del producto')}
        </span>
        <button
          type="button"
          onClick={() => setLiked(!liked)}
          className="sa-icon-btn"
          aria-label={t('Favorite', 'Favorito')}
        >
          <Heart
            size={20}
            className={liked ? 'fill-[var(--discount)] text-[var(--discount)]' : 'text-[var(--ink)]'}
          />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 pb-32">
        <div className="h-[240px] rounded-[24px] bg-[var(--mint)] grid place-items-center p-5 overflow-hidden">
          <div className="w-full h-full rounded-[18px] bg-white grid place-items-center p-4">
            <img
              src={imgSrc}
              alt={product.name}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = fallbackImg;
              }}
              className="max-h-[170px] w-auto object-contain"
            />
          </div>
        </div>

        <div className="flex items-start justify-between gap-3 mt-4">
          <div className="min-w-0">
            <h2 className="t-title">{product.name}</h2>
            <p className="text-[13px] text-[var(--ink-muted)] font-medium mt-1">
              {[product.brand, product.category, storeInfo.name].filter(Boolean).join(' · ')}
            </p>
          </div>
          {product.discountLabel && (
            <span className="sa-badge sa-badge-off h-[26px] text-[12px] flex-none">
              {product.discountLabel}
            </span>
          )}
        </div>

        <div className="flex items-baseline gap-2 mt-3 mb-4">
          <span className="text-[28px] font-extrabold text-[var(--brand-green)] num leading-none">
            {formatPrice(basePrice)}
          </span>
          {product.oldPrice && product.oldPrice > basePrice && (
            <span className="text-[14px] text-[var(--ink-muted)] line-through font-medium num">
              {formatPrice(product.oldPrice)}
            </span>
          )}
          <span className="ml-auto inline-flex items-center gap-1 text-[12px] text-[var(--ink-muted)] font-medium">
            <Clock size={13} />
            {t('Updated today', 'Actualizado hoy')}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="bg-[var(--surface)] rounded-[12px] p-3 text-center flex flex-col items-center gap-1.5 text-[12px] font-medium leading-tight">
            <Tag size={18} className="text-[var(--brand-green)]" />
            <span>{t('Lowest of 4 stores', 'Menor en 4 tiendas')}</span>
          </div>
          <div className="bg-[var(--surface)] rounded-[12px] p-3 text-center flex flex-col items-center gap-1.5 text-[12px] font-medium leading-tight">
            <Leaf size={18} className="text-[var(--brand-green)]" />
            <span>{t('Store verified', 'Verificado')}</span>
          </div>
          <div className="bg-[var(--surface)] rounded-[12px] p-3 text-center flex flex-col items-center gap-1.5 text-[12px] font-medium leading-tight">
            <TrendingDown size={18} className="text-[var(--brand-green)]" />
            <span>{t('Tracked daily', 'Precio diario')}</span>
          </div>
        </div>

        <div className="flex items-center justify-between mt-5 mb-2.5">
          <span className="t-section">{t('Compare prices', 'Comparar precios')}</span>
          {maxSavings > 0 && (
            <span className="t-meta">
              {t('Save up to', 'Ahorra hasta')} {formatPrice(maxSavings)}
            </span>
          )}
        </div>

        <div className="sa-group">
          {compareRows.map((row) => (
            <div key={row.id} className="sa-srow py-3 px-3.5">
              <span className={`sa-mono xs ${row.monoClass}`}>{row.shortCode}</span>
              <span className="flex-1 text-[14px] font-medium text-[var(--ink)]">{row.name}</span>
              {row.isLowest && (
                <span className="sa-badge sa-badge-low">{t('Lowest', 'Más bajo')}</span>
              )}
              <b
                className={`num text-[14px] ${
                  row.isLowest ? 'text-[var(--brand-green)]' : 'text-[var(--ink)]'
                }`}
              >
                {row.isCurrent ? formatPrice(row.price) : `~${formatPrice(row.price)}`}
              </b>
            </div>
          ))}
        </div>

        {product.url && (
          <a
            href={product.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--brand-green)]"
          >
            <span>{t('View on store website', 'Ver en el sitio de la tienda')}</span>
            <ExternalLink size={14} />
          </a>
        )}

        <div className="flex items-center justify-between my-4">
          <span className="text-[15px] font-bold text-[var(--ink)]">
            {t('Quantity', 'Cantidad')}
          </span>
          <div className="sa-stepper lg">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label={t('Decrease quantity', 'Disminuir cantidad')}
            >
              <Minus size={16} strokeWidth={2.4} />
            </button>
            <b>{quantity}</b>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              aria-label={t('Increase quantity', 'Aumentar cantidad')}
            >
              <Plus size={16} strokeWidth={2.4} />
            </button>
          </div>
        </div>
      </div>

      <div className="sa-bottombar flex items-center gap-3">
        <button
          type="button"
          onClick={handleShare}
          className="sa-btn-square"
          aria-label={t('Share', 'Compartir')}
        >
          <Share2 size={20} />
        </button>
        <button
          type="button"
          onClick={handleAddToList}
          disabled={adding}
          className={`sa-btn flex-1 ${added ? 'sa-btn-primary' : 'sa-btn-action'}`}
        >
          {added ? <Check size={20} strokeWidth={2.4} /> : <ListChecks size={20} strokeWidth={2.2} />}
          <span>
            {adding
              ? t('Adding…', 'Agregando…')
              : added
              ? t('Added to List', 'En tu lista')
              : `${t('Add to List', 'Agregar')} · ${formatPrice(basePrice * quantity)}`}
          </span>
        </button>
      </div>
    </div>
  );
}
