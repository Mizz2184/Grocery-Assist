'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useZxing } from 'react-zxing';
import axios from 'axios';
import {
  X,
  Zap,
  Check,
  Keyboard,
  Plus,
  RotateCcw,
  ExternalLink,
  Award,
  Info,
  Store,
  Receipt,
  ScanBarcode,
} from 'lucide-react';
import { BarcodeLookupResult } from '@/types/product';
import { useAppContext } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { getFallbackProductImage, getStoreInfo } from '@/lib/stores';
import { useAndroidBackHandler } from '@/components/mobile/CapacitorBridge';

export default function BarcodeScannerPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user, getAccessToken } = useAuth();
  const { formatPrice, groceryListCount, setGroceryListCount, t } = useAppContext();

  const [result, setResult] = useState<BarcodeLookupResult | null>(null);
  const [detectedCode, setDetectedCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cameraPermissionDenied, setCameraPermissionDenied] = useState(false);
  const [isScanning, setIsScanning] = useState(true);
  const [torchOn, setTorchOn] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [adding, setAdding] = useState(false);

  const { ref, torch } = useZxing({
    onDecodeResult(decodeResult) {
      if (isScanning && !loading && !result) {
        handleLookup(decodeResult.getText());
      }
    },
    onError(err) {
      const e = err as Error;
      if (
        e?.name === 'NotAllowedError' ||
        e?.message?.includes('Permission denied') ||
        e?.message?.includes('not allowed')
      ) {
        setCameraPermissionDenied(true);
        setError(
          t(
            'Camera permission denied. Allow camera access or type the barcode manually.',
            'Permiso de cámara denegado. Actívalo o ingresa el código manualmente.'
          )
        );
      }
    },
    constraints: {
      video: {
        facingMode: 'environment',
        width: { min: 640, ideal: 1280, max: 1920 },
        height: { min: 480, ideal: 720, max: 1080 },
      },
    },
    paused: !isScanning || !!result || loading || cameraPermissionDenied || showManualModal,
  });

  useEffect(() => {
    setIsScanning(true);
    return () => setIsScanning(false);
  }, []);

  const resetScanner = () => {
    setResult(null);
    setDetectedCode(null);
    setError(null);
    setIsScanning(true);
  };

  useAndroidBackHandler(showManualModal, () => setShowManualModal(false));
  useAndroidBackHandler(!!result && !showManualModal, resetScanner);

  const toggleTorch = async () => {
    try {
      if (torchOn) {
        await torch?.off?.();
        setTorchOn(false);
      } else {
        await torch?.on?.();
        setTorchOn(true);
      }
    } catch {
      // Device may not support torch in WebView
    }
  };

  async function handleLookup(ean: string) {
    const clean = ean.trim().replace(/\s+/g, '');
    if (!clean || loading) return;

    setIsScanning(false);
    setLoading(true);
    setError(null);
    setDetectedCode(clean);

    try {
      const response = await axios.get<BarcodeLookupResult>(
        `/api/products/barcode/${encodeURIComponent(clean)}`
      );
      if (response.status === 200 && response.data) {
        setResult(response.data);
      } else {
        throw new Error('Not found');
      }
    } catch (err: any) {
      const serverMsg = err?.response?.data?.error;
      setError(
        serverMsg && err?.response?.status === 400
          ? t(
              'Invalid barcode. Enter 8 to 14 numeric digits.',
              'Código inválido. Ingresa entre 8 y 14 dígitos.'
            )
          : t(
              `No product found for barcode ${clean}. Try scanning again or check the digits.`,
              `No se encontró el código ${clean}. Intenta de nuevo o verifica los dígitos.`
            )
      );
      setTimeout(() => {
        setError(null);
        setDetectedCode(null);
        setIsScanning(true);
      }, 3000);
    } finally {
      setLoading(false);
    }
  }

  const handleAddToList = async () => {
    if (!result) return;
    if (!user) {
      router.push('/login');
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
          id: result.id,
          name: result.name,
          brand: result.brand,
          description: result.description,
          price: result.price,
          imageUrl: result.imageUrl,
          store: result.cheapestStore?.store || result.store,
          ean: result.ean || detectedCode || '',
          category: result.category,
          url: result.cheapestStore?.url || result.url,
        }),
      });
      if (!res.ok) throw new Error('Failed');

      setGroceryListCount(groceryListCount + 1);
      toast({
        title: t('Added to My List', 'Agregado a Mi Lista'),
        description: `${result.name} · ${result.cheapestStore?.store || result.store}`,
      });
      resetScanner();
    } catch {
      toast({
        title: t('Could not add item', 'No se pudo agregar'),
        variant: 'destructive',
      });
    } finally {
      setAdding(false);
    }
  };

  const fallbackImg = getFallbackProductImage(result?.name, result?.category);
  const comparisons = result?.storeComparisons || [];
  const lowestPrice = result?.cheapestStore?.price ?? result?.price ?? 0;
  const cheapestStores = comparisons.filter((c) => c.isCheapest);
  const highestOffer =
    comparisons.length > 1 ? comparisons[comparisons.length - 1] : null;
  const savings = result?.savings || 0;

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--camera)] text-white relative overflow-x-hidden overflow-y-auto">
      {/* Live Camera Feed Background */}
      {!cameraPermissionDenied && (
        <video
          ref={ref}
          className="absolute inset-0 w-full h-full object-cover opacity-60"
          muted
          playsInline
        />
      )}

      {/* Top Controls */}
      <div className="relative z-10 flex items-center justify-between px-4 pt-safe pb-2">
        <button
          type="button"
          onClick={() => router.back()}
          className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-sm grid place-items-center text-white"
          aria-label={t('Close', 'Cerrar')}
        >
          <X size={20} />
        </button>
        <span className="text-[18px] font-semibold drop-shadow-sm">
          {t('Scan barcode', 'Escanear código')}
        </span>
        <button
          type="button"
          onClick={toggleTorch}
          className={`w-11 h-11 rounded-full grid place-items-center backdrop-blur-sm ${
            torchOn ? 'bg-[var(--action)] text-white' : 'bg-black/35 text-white'
          }`}
          aria-label={t('Flash', 'Linterna')}
        >
          <Zap size={20} />
        </button>
      </div>

      {!result && (
        <>
          <div className="relative z-10 flex justify-center mt-1 px-4">
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-black/40 backdrop-blur-sm">
              <span className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-white text-[#1a1d1e] text-[12px] font-bold">
                <ScanBarcode size={14} />
                {t('Barcode', 'Código')}
              </span>
              <Link
                href="/receipts"
                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-white/90 hover:text-white text-[12px] font-semibold"
              >
                <Receipt size={14} />
                {t('Receipt', 'Recibo')}
              </Link>
            </div>
          </div>

          <p className="relative z-10 text-center text-[13px] text-white/85 mt-2 px-4">
            {t(
              'Point at the barcode on any product',
              'Apunta al código de barras de cualquier producto'
            )}
          </p>

          {/* Viewfinder */}
          <div className="relative z-10 w-[260px] h-[155px] sm:w-[270px] sm:h-[200px] mx-auto mt-4 sm:mt-8 flex-none">
            <svg
              className="w-full h-full"
              viewBox="0 0 270 200"
              fill="none"
              stroke="var(--leaf)"
              strokeWidth="5"
              strokeLinecap="round"
            >
              <path d="M4 40V14a10 10 0 0 1 10-10h26M230 4h26a10 10 0 0 1 10 10v26M266 160v26a10 10 0 0 1-10 10h-26M40 196H14a10 10 0 0 1-10-10v-26" />
            </svg>
            <div
              className="absolute left-4 right-4 top-1/2 h-0.5 bg-[var(--action)]"
              style={{ boxShadow: '0 0 12px 2px var(--action)' }}
            />
          </div>
        </>
      )}

      {/* Status Chip */}
      <div className="relative z-10 flex justify-center mt-4 px-4">
        {loading ? (
          <span className="sa-badge bg-black/50 backdrop-blur-sm text-white h-[32px] px-3.5">
            {t('Checking stores for lowest price…', 'Buscando el mejor precio en tiendas…')}
          </span>
        ) : detectedCode && !result && !error ? (
          <span className="sa-badge bg-black/50 backdrop-blur-sm text-white h-[32px] px-3.5">
            <Check size={14} strokeWidth={2.6} />
            {detectedCode} {t('detected', 'detectado')}
          </span>
        ) : error ? (
          <span className="sa-badge bg-[var(--coral)] text-[var(--discount)] h-auto py-2 px-3.5 text-center max-w-[340px]">
            {error}
          </span>
        ) : null}
      </div>

      {/* Bottom Sheet */}
      <div
        className={`mt-auto relative z-20 bg-[var(--surface)] text-[var(--ink)] rounded-t-[28px] px-4 pt-2.5 shadow-2xl ${
          result ? 'max-h-[82dvh] flex flex-col' : 'pb-safe'
        }`}
      >
        <div className="sa-grab flex-none" />

        {result ? (
          <>
            <div className="overflow-y-auto flex-1 pr-0.5 pb-4 space-y-4">
              {/* Product Hero */}
              <div className="flex items-start gap-3.5 pt-1">
                <div className="w-[82px] h-[82px] rounded-[18px] bg-white border border-[var(--border)] grid place-items-center flex-none overflow-hidden p-1.5">
                  <img
                    src={result.imageUrl || fallbackImg}
                    alt={result.name}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = fallbackImg;
                    }}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className="sa-badge sa-badge-stock text-[11px]">
                      {result.source === 'open_food_facts'
                        ? t('Global barcode', 'Código global')
                        : t('Verified in store', 'Verificado en tienda')}
                    </span>
                    <span className="text-[11px] font-mono text-[var(--ink-muted)] bg-[var(--canvas)] px-2 py-0.5 rounded-full">
                      {result.ean || detectedCode}
                    </span>
                  </div>
                  <h2 className="text-[17px] font-bold text-[var(--ink)] leading-snug line-clamp-2">
                    {result.name}
                  </h2>
                  {(result.brand || result.category) && (
                    <p className="t-meta mt-0.5 truncate">
                      {[result.brand, result.category].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
              </div>

              {/* Best Price & Cheapest Store Callout */}
              {lowestPrice > 0 && result.cheapestStore ? (
                <div className="rounded-[18px] bg-[var(--mint)] p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--brand-green)]">
                      <Award size={15} className="flex-none" />
                      <span className="truncate">
                        {cheapestStores.length > 1
                          ? `${t('Cheapest at', 'Más barato en')} ${cheapestStores
                              .map((s) => s.store)
                              .join(', ')}`
                          : `${t('Cheapest at', 'Más barato en')} ${result.cheapestStore.store}`}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-2 mt-1">
                      <b className="num text-[24px] font-extrabold text-[var(--brand-green)] leading-none">
                        {formatPrice(lowestPrice)}
                      </b>
                      {result.listPrice && result.listPrice > lowestPrice && (
                        <span className="num text-[13px] line-through text-[var(--ink-muted)]">
                          {formatPrice(result.listPrice)}
                        </span>
                      )}
                    </div>
                  </div>
                  {savings > 0 && highestOffer ? (
                    <div className="text-right flex-none">
                      <span className="sa-badge sa-badge-low text-[11px] font-bold">
                        {t('Save', 'Ahorras')} {formatPrice(savings)}
                      </span>
                      <div className="text-[11px] text-[var(--ink-muted)] mt-1">
                        {t('vs', 'vs')} {highestOffer.store}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="rounded-[18px] bg-[var(--canvas)] p-3.5 text-[13px] text-[var(--ink-muted)]">
                  {t(
                    'Product identified, but no live Costa Rica supermarket price was found for this barcode.',
                    'Producto identificado, pero no se encontró precio activo en supermercados de Costa Rica.'
                  )}
                </div>
              )}

              {/* Product Description */}
              <div className="rounded-[16px] bg-[var(--canvas)] p-3.5">
                <div className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-[var(--ink-muted)] mb-1.5">
                  <Info size={14} />
                  <span>{t('Description', 'Descripción')}</span>
                </div>
                <p className="text-[13.5px] leading-relaxed text-[var(--ink)]">
                  {result.description
                    ? result.description
                    : t(
                        'No detailed description provided by the store catalog.',
                        'La tienda no incluye una descripción detallada para este producto.'
                      )}
                </p>
              </div>

              {/* Store-by-Store Price Comparison */}
              {comparisons.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1.5">
                      <Store size={15} className="text-[var(--brand-green)]" />
                      <span className="text-[14px] font-bold text-[var(--ink)]">
                        {t('Compare across stores', 'Comparar precios por tienda')}
                      </span>
                    </div>
                    <span className="t-meta">
                      {comparisons.length}{' '}
                      {comparisons.length === 1
                        ? t('store', 'tienda')
                        : t('stores', 'tiendas')}
                    </span>
                  </div>

                  <div className="sa-group">
                    {comparisons.map((offer) => {
                      const storeInfo = getStoreInfo(offer.storeId);
                      const diff = offer.price - lowestPrice;
                      return (
                        <div
                          key={`${offer.storeId}-${offer.productName}`}
                          className={`sa-srow py-3 px-3.5 ${
                            offer.isCheapest ? 'bg-[var(--mint)]/45' : ''
                          }`}
                        >
                          <span className={`sa-mono xs ${storeInfo.monoClass}`}>
                            {storeInfo.shortCode}
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[14px] font-semibold text-[var(--ink)] truncate">
                                {offer.store}
                              </span>
                              {offer.isCheapest && (
                                <span className="sa-badge sa-badge-low text-[10px] py-0.5 px-2">
                                  {t('Cheapest', 'Más barato')}
                                </span>
                              )}
                            </div>
                            <p className="text-[11.5px] text-[var(--ink-muted)] truncate">
                              {offer.isCheapest
                                ? offer.matchType === 'exact_ean'
                                  ? t('Exact barcode match', 'Coincidencia exacta')
                                  : t('Matched product', 'Producto equivalente')
                                : `+${formatPrice(diff)} ${t('more expensive', 'más caro')}`}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 flex-none">
                            <b
                              className={`num text-[15px] ${
                                offer.isCheapest
                                  ? 'text-[var(--brand-green)]'
                                  : 'text-[var(--ink)]'
                              }`}
                            >
                              {formatPrice(offer.price)}
                            </b>
                            {offer.url && (
                              <a
                                href={offer.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`${t('Open', 'Abrir')} ${offer.store}`}
                                className="w-11 h-11 rounded-full bg-[var(--canvas)] grid place-items-center text-[var(--ink-muted)] hover:text-[var(--brand-green)]"
                              >
                                <ExternalLink size={15} />
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Actions */}
            <div className="flex gap-2.5 pt-3 border-t border-[var(--border)] pb-safe flex-none bg-[var(--surface)]">
              <button
                type="button"
                onClick={resetScanner}
                className="sa-btn sa-btn-ghost flex-1 px-3"
                aria-label={t('Scan again', 'Escanear otro')}
              >
                <RotateCcw size={18} />
                <span>{t('Scan', 'Otro')}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowManualModal(true)}
                className="sa-btn sa-btn-ghost flex-1 px-3"
                aria-label={t('Type code', 'Código')}
              >
                <Keyboard size={18} />
                <span>{t('Code', 'Código')}</span>
              </button>
              {lowestPrice > 0 && (
                <button
                  type="button"
                  onClick={handleAddToList}
                  disabled={adding}
                  className="sa-btn sa-btn-action flex-[1.6] px-3"
                >
                  <Plus size={18} strokeWidth={2.4} />
                  <span>{adding ? t('Adding…', 'Agregando…') : t('Add to List', 'Agregar')}</span>
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="pb-2">
            <p className="text-[15px] font-semibold text-[var(--ink)] text-center">
              {t('Ready to scan product barcodes', 'Listo para escanear códigos de barras')}
            </p>
            <p className="t-body text-center mt-1 mb-4">
              {t(
                'Scan to view the product photo, description, price, and which store has it cheapest.',
                'Escanea para ver la foto, descripción, precio y en qué tienda está más barato.'
              )}
            </p>
            <button
              type="button"
              onClick={() => setShowManualModal(true)}
              className="sa-btn sa-btn-primary"
            >
              <Keyboard size={20} />
              <span>{t('Type barcode manually', 'Ingresar código manual')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Manual Barcode Sheet */}
      {showManualModal && (
        <>
          <div className="sa-scrim" onClick={() => setShowManualModal(false)} />
          <div className="sa-sheet text-[var(--ink)]">
            <div className="sa-grab" />
            <h2 className="t-section text-[19px] mb-1">
              {t('Enter barcode number', 'Ingresa el código de barras')}
            </h2>
            <p className="t-body mb-4">
              {t(
                'Type the 8 to 14 digits under the barcode (e.g. 7441029522686).',
                'Escribe los 8 a 14 dígitos del código (ej. 7441029522686).'
              )}
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setShowManualModal(false);
                setResult(null);
                handleLookup(manualCode);
              }}
              className="space-y-3"
            >
              <div className="sa-input-wrap">
                <input
                  type="tel"
                  inputMode="numeric"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="7441029522686"
                  required
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="sa-btn sa-btn-ghost flex-1"
                >
                  {t('Cancel', 'Cancelar')}
                </button>
                <button type="submit" className="sa-btn sa-btn-primary flex-[1.4]">
                  {t('Search barcode', 'Buscar código')}
                </button>
              </div>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
