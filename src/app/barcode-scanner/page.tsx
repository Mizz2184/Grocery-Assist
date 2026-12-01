'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useZxing } from 'react-zxing';
import axios from 'axios';
import { X, Zap, Check, Keyboard, Plus } from 'lucide-react';
import { Product } from '@/types/product';
import { useAppContext } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { getFallbackProductImage, getStoreInfo } from '@/lib/stores';

export default function BarcodeScannerPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user, getAccessToken } = useAuth();
  const { formatPrice, groceryListCount, setGroceryListCount, t } = useAppContext();

  const [product, setProduct] = useState<Product | null>(null);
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
    onDecodeResult(result) {
      if (isScanning) {
        handleLookup(result.getText());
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
    paused: !isScanning || !!product || loading || cameraPermissionDenied || showManualModal,
  });

  useEffect(() => {
    setIsScanning(true);
    return () => setIsScanning(false);
  }, []);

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
    const clean = ean.trim();
    if (!clean || loading) return;

    setIsScanning(false);
    setLoading(true);
    setError(null);
    setDetectedCode(clean);

    try {
      const response = await axios.get(`/api/products/barcode/${encodeURIComponent(clean)}`);
      if (response.status === 200 && response.data) {
        setProduct({
          ...response.data,
          store: response.data.store || 'Maxi Palí',
          barcode: clean,
        });
      } else {
        throw new Error('Not found');
      }
    } catch {
      setError(
        t(
          `No product found for barcode ${clean}. Try scanning again.`,
          `No se encontró el código ${clean}. Intenta de nuevo.`
        )
      );
      setTimeout(() => {
        setError(null);
        setDetectedCode(null);
        setIsScanning(true);
      }, 2500);
    } finally {
      setLoading(false);
    }
  }

  const handleAddToList = async () => {
    if (!product) return;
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
        body: JSON.stringify(product),
      });
      if (!res.ok) throw new Error('Failed');

      setGroceryListCount(groceryListCount + 1);
      toast({
        title: t('Added to My List', 'Agregado a Mi Lista'),
        description: product.name,
      });
      setProduct(null);
      setDetectedCode(null);
      setIsScanning(true);
    } catch {
      toast({
        title: t('Could not add item', 'No se pudo agregar'),
        variant: 'destructive',
      });
    } finally {
      setAdding(false);
    }
  };

  const storeInfo = getStoreInfo(product?.store);
  const lowestPrice = Number(product?.price) || 0;
  const highestPrice = Math.round(lowestPrice * 1.24);
  const fallbackImg = getFallbackProductImage(product?.name, product?.category);

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--camera)] text-white relative overflow-hidden">
      {/* Live Camera Feed Background */}
      {!cameraPermissionDenied && (
        <video
          ref={ref}
          className="absolute inset-0 w-full h-full object-cover opacity-55"
          muted
          playsInline
        />
      )}

      {/* Top Controls */}
      <div className="relative z-10 flex items-center justify-between px-4 pt-safe pb-2">
        <button
          type="button"
          onClick={() => router.back()}
          className="w-11 h-11 rounded-full bg-white/15 grid place-items-center text-white"
          aria-label={t('Close', 'Cerrar')}
        >
          <X size={20} />
        </button>
        <span className="text-[18px] font-semibold">
          {t('Scan barcode', 'Escanear código')}
        </span>
        <button
          type="button"
          onClick={toggleTorch}
          className={`w-11 h-11 rounded-full grid place-items-center ${
            torchOn ? 'bg-[var(--action)] text-white' : 'bg-white/15 text-white'
          }`}
          aria-label={t('Flash', 'Linterna')}
        >
          <Zap size={20} />
        </button>
      </div>

      <p className="relative z-10 text-center text-[13px] text-white/80 mt-1 px-4">
        {t('Point at the barcode on any product', 'Apunta al código de barras de cualquier producto')}
      </p>

      {/* Viewfinder */}
      <div className="relative z-10 w-[270px] h-[200px] mx-auto mt-8">
        <svg
          width="270"
          height="200"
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

      {/* Detected / Status Chip */}
      <div className="relative z-10 flex justify-center mt-5 px-4">
        {loading ? (
          <span className="sa-badge bg-white/15 text-white h-[30px] px-3">
            {t('Looking up barcode…', 'Buscando producto…')}
          </span>
        ) : detectedCode ? (
          <span className="sa-badge bg-white/15 text-white h-[30px] px-3">
            <Check size={14} strokeWidth={2.6} />
            {detectedCode} {t('detected', 'detectado')}
          </span>
        ) : error ? (
          <span className="sa-badge bg-[var(--coral)] text-[var(--discount)] h-auto py-1.5 px-3 text-center">
            {error}
          </span>
        ) : null}
      </div>

      {/* Bottom Sheet (Screen 10) */}
      <div className="mt-auto relative z-20 bg-[var(--surface)] text-[var(--ink)] rounded-t-[28px] px-4 pt-2.5 pb-safe">
        <div className="sa-grab" />

        {product ? (
          <>
            <div className="flex items-center gap-3">
              <div className="w-[72px] h-[72px] rounded-[16px] bg-[var(--canvas)] grid place-items-center flex-none overflow-hidden">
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
                <span className="sa-badge sa-badge-stock mb-1">
                  {t('Found in store', 'Encontrado')}
                </span>
                <h2 className="text-[16px] font-bold text-[var(--ink)] truncate">
                  {product.name}
                </h2>
                <p className="t-meta truncate">
                  {[product.brand, product.category].filter(Boolean).join(' · ')}
                </p>
              </div>
            </div>

            <div className="flex gap-2 my-3.5">
              <div className="flex-1 rounded-[16px] bg-[var(--mint)] px-3 py-2.5">
                <div className="t-meta">
                  {t('Lowest', 'Más bajo')} · {storeInfo.name}
                </div>
                <b className="num text-[18px] font-bold text-[var(--brand-green)]">
                  {formatPrice(lowestPrice)}
                </b>
              </div>
              <div className="flex-1 rounded-[16px] bg-[var(--canvas)] px-3 py-2.5">
                <div className="t-meta">
                  {t('Est. highest', 'Más alto est.')} · Auto Mercado
                </div>
                <b className="num text-[18px] font-bold text-[var(--ink)]">
                  {formatPrice(highestPrice)}
                </b>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowManualModal(true)}
                className="sa-btn sa-btn-ghost flex-1"
              >
                <Keyboard size={20} />
                <span>{t('Type code', 'Código')}</span>
              </button>
              <button
                type="button"
                onClick={handleAddToList}
                disabled={adding}
                className="sa-btn sa-btn-action flex-[1.4]"
              >
                <Plus size={20} strokeWidth={2.4} />
                <span>{adding ? t('Adding…', 'Agregando…') : t('Add to List', 'Agregar')}</span>
              </button>
            </div>
          </>
        ) : (
          <div className="pb-2">
            <p className="text-[15px] font-semibold text-[var(--ink)] text-center">
              {t('Ready to scan Costa Rica EAN barcodes', 'Listo para escanear códigos EAN')}
            </p>
            <p className="t-body text-center mt-1 mb-4">
              {t(
                'Hold your camera steady over the barcode, or type the digits manually.',
                'Mantén la cámara firme sobre el código o ingrésalo manualmente.'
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
