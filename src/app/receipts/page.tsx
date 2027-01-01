'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Camera,
  Upload,
  Receipt,
  Check,
  Trash2,
  Plus,
  ListChecks,
  ChevronRight,
  ChevronDown,
  Store,
  Calendar,
  Sparkles,
  FileText,
  X,
  KeyRound,
  RefreshCw,
} from 'lucide-react';
import { useAppContext } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { getFallbackProductImage, getStoreInfo, STORES, StoreId } from '@/lib/stores';
import { encodeReceiptImageForVision, runReceiptOcr } from '@/lib/receiptOcr';
import { parseReceiptText } from '@/lib/receiptParser';
import {
  deleteUserReceipt,
  loadUserReceipts,
  saveUserReceipt,
} from '@/lib/receiptStorage';
import { ParsedReceiptData, ReceiptLineItem, SavedReceipt } from '@/types/receipt';
import TopBar from '@/components/mobile/TopBar';
import { useAndroidBackHandler } from '@/components/mobile/CapacitorBridge';

export default function ReceiptsPage() {
  const router = useRouter();
  const { formatPrice, groceryListCount, setGroceryListCount, t } = useAppContext();
  const { user, isLoading: authLoading, getAccessToken } = useAuth();
  const { toast } = useToast();

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const lastFileRef = useRef<File | null>(null);

  const [savedReceipts, setSavedReceipts] = useState<SavedReceipt[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(true);

  const [aiServerConfigured, setAiServerConfigured] = useState(false);
  const [clientAiKey, setClientAiKey] = useState('');
  const [showKeySetup, setShowKeySetup] = useState(false);
  const [keyInput, setKeyInput] = useState('');

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanPct, setScanPct] = useState(0);
  const [scanStage, setScanStage] = useState<'preprocess' | 'ai' | 'ocr' | 'enrich'>('preprocess');
  const [scanEngine, setScanEngine] = useState<'vision_ai' | 'offline_ocr' | null>(null);

  const [draft, setDraft] = useState<ParsedReceiptData | null>(null);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [showRawText, setShowRawText] = useState(false);
  const [saving, setSaving] = useState(false);

  const [activeReceipt, setActiveReceipt] = useState<SavedReceipt | null>(null);
  const [importingActive, setImportingActive] = useState(false);

  useAndroidBackHandler(!!activeReceipt, () => setActiveReceipt(null));

  const userId = user?.id;

  useEffect(() => {
    const savedKey = typeof window !== 'undefined' ? localStorage.getItem('sa_receipt_ai_key') || '' : '';
    if (savedKey) {
      setClientAiKey(savedKey);
      setKeyInput(savedKey);
    }
    fetch('/api/receipts/scan')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.aiConfigured) setAiServerConfigured(true);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!authLoading && !userId) {
      router.replace('/login');
    }
  }, [authLoading, userId, router]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (!userId) return;
      setLoadingSaved(true);
      try {
        const token = await getAccessToken();
        const data = await loadUserReceipts(userId, token);
        if (active) setSavedReceipts(data);
      } finally {
        if (active) setLoadingSaved(false);
      }
    };
    init();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const scanFile = async (file: File, overrideKey?: string) => {
    lastFileRef.current = file;
    setDraft(null);
    setScanEngine(null);
    setScanning(true);
    setScanPct(10);
    setScanStage('preprocess');

    try {
      let parsed: ParsedReceiptData | null = null;
      let usedEngine: 'vision_ai' | 'offline_ocr' = 'offline_ocr';

      const accessToken = await getAccessToken();
      const authHeaders: Record<string, string> = accessToken
        ? { Authorization: `Bearer ${accessToken}` }
        : {};

      const activeKey = (overrideKey ?? clientAiKey).trim();
      if ((aiServerConfigured || activeKey) && accessToken) {
        try {
          setScanStage('ai');
          setScanPct(42);
          const imageBase64 = await encodeReceiptImageForVision(file);
          const scanRes = await fetch('/api/receipts/scan', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...authHeaders,
              ...(activeKey ? { 'x-receipt-ai-key': activeKey } : {}),
            },
            body: JSON.stringify({ imageBase64 }),
          });
          const scanJson = await scanRes.json();
          if (scanRes.ok && scanJson.aiAvailable && scanJson.receipt) {
            parsed = scanJson.receipt;
            usedEngine = 'vision_ai';
          } else if (scanJson?.error) {
            toast({
              title: t('AI Vision fallback to offline OCR', 'Usando OCR local'),
              description: String(scanJson.error).slice(0, 120),
            });
          }
        } catch {
          // Fall back cleanly to on-device OCR
        }
      }

      if (!parsed) {
        parsed = await runReceiptOcr(file, (pct, stage) => {
          setScanPct(pct);
          setScanStage(stage);
        });
        usedEngine = 'offline_ocr';
      }

      setScanEngine(usedEngine);
      setScanStage('enrich');
      setScanPct(92);

      let enrichedItems = parsed.items;
      if (parsed.items.length > 0 && accessToken) {
        try {
          const res = await fetch('/api/receipts/enrich', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeaders },
            body: JSON.stringify({
              storeId: parsed.storeId,
              items: parsed.items,
            }),
          });
          if (res.ok) {
            const json = await res.json();
            if (Array.isArray(json.items) && json.items.length > 0) {
              enrichedItems = json.items;
            }
          }
        } catch {
          // Keep parsed items even if enrichment times out
        }
      }

      const finalDraft: ParsedReceiptData = {
        ...parsed,
        items: enrichedItems,
      };
      setDraft(finalDraft);

      const initialSelected: Record<string, boolean> = {};
      for (const item of enrichedItems) {
        initialSelected[item.id] = true;
      }
      setSelectedIds(initialSelected);

      if (enrichedItems.length === 0) {
        toast({
          title: t('Could not read all items automatically', 'Lectura parcial del recibo'),
          description: t(
            'Offline OCR struggled with this thermal print. Add a free Gemini AI key below for 100% accuracy.',
            'El OCR local tuvo dificultad con esta impresión térmica. Activa Gemini AI abajo para 100% precisión.'
          ),
        });
      }
    } catch (err) {
      console.error('Receipt scan failed:', err);
      toast({
        title: t('Could not read receipt', 'No se pudo leer el recibo'),
        description: t(
          'Try taking a brighter, flat photo of the receipt.',
          'Intenta tomar una foto plana y con buena luz.'
        ),
        variant: 'destructive',
      });
    } finally {
      setScanning(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
    await scanFile(file);
  };

  const handleSaveAiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = keyInput.trim();
    if (!cleaned) {
      localStorage.removeItem('sa_receipt_ai_key');
      setClientAiKey('');
      setShowKeySetup(false);
      return;
    }
    localStorage.setItem('sa_receipt_ai_key', cleaned);
    setClientAiKey(cleaned);
    setShowKeySetup(false);
    toast({
      title: t('AI Vision enabled', 'Visión AI activada'),
      description: lastFileRef.current
        ? t('Re-scanning your receipt now…', 'Re-escaneando tu recibo ahora…')
        : t('Ready for 100% receipt accuracy.', 'Listo para leer recibos al 100%.'),
    });
    if (lastFileRef.current) {
      await scanFile(lastFileRef.current, cleaned);
    }
  };

  const updateDraftItem = (id: string, patch: Partial<ReceiptLineItem>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const items = prev.items.map((it) => {
        if (it.id !== id) return it;
        const next = { ...it, ...patch };
        if (patch.lineTotal !== undefined && next.quantity > 0) {
          next.unitPrice = Math.round(next.lineTotal / next.quantity);
        }
        return next;
      });
      const sum = items.reduce((s, it) => s + (Number(it.lineTotal) || 0), 0);
      return { ...prev, items, total: sum > 0 ? sum : prev.total };
    });
  };

  const removeDraftItem = (id: string) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const items = prev.items.filter((it) => it.id !== id);
      const sum = items.reduce((s, it) => s + (Number(it.lineTotal) || 0), 0);
      return { ...prev, items, total: sum };
    });
  };

  const addBlankDraftItem = () => {
    const newId = `rcpt-manual-${Date.now()}`;
    setDraft((prev) => {
      const base: ParsedReceiptData = prev || {
        store: 'Maxi Palí',
        storeId: 'maxipali',
        total: 0,
        currency: 'CRC',
        items: [],
        rawText: '',
      };
      return {
        ...base,
        items: [
          ...base.items,
          {
            id: newId,
            rawName: '',
            name: t('New item', 'Nuevo producto'),
            quantity: 1,
            unit: 'u',
            unitPrice: 0,
            lineTotal: 0,
            matchConfidence: 'receipt_only',
          },
        ],
      };
    });
    setSelectedIds((prev) => ({ ...prev, [newId]: true }));
  };

  const addItemsToGroceryList = async (
    storeName: string,
    itemsToAdd: ReceiptLineItem[],
    token: string
  ) => {
    let addedCount = 0;
    for (const item of itemsToAdd) {
      if (!item.name.trim()) continue;
      try {
        const res = await fetch('/api/grocery-list', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            id: item.barcode || item.id,
            name:
              item.quantity > 1 && item.unit !== 'kg'
                ? `${item.name} (×${item.quantity})`
                : item.name,
            brand: item.brand || '',
            description:
              item.unit === 'kg'
                ? `${item.quantity} kg · ${storeName}`
                : `${t('From receipt', 'De recibo')} · ${storeName}`,
            price: Number(item.lineTotal) || Number(item.unitPrice) || 0,
            imageUrl: item.imageUrl || getFallbackProductImage(item.name, item.category),
            store: storeName,
            url: item.storeUrl || '',
          }),
        });
        if (res.ok) addedCount++;
      } catch {
        // Continue remaining items
      }
    }
    if (addedCount > 0) {
      setGroceryListCount(groceryListCount + addedCount);
    }
    return addedCount;
  };

  const handleSaveDraft = async (alsoAddToList: boolean) => {
    if (!draft || !userId) return;
    setSaving(true);
    try {
      const token = await getAccessToken();
      const computedTotal =
        draft.total > 0
          ? draft.total
          : draft.items.reduce((s, it) => s + (Number(it.lineTotal) || 0), 0);

      const saved = await saveUserReceipt(userId, token, {
        store: draft.store,
        store_id: draft.storeId,
        branch: draft.branch,
        purchase_date: draft.purchaseDate || new Date().toLocaleDateString('es-CR'),
        subtotal: draft.subtotal,
        total: computedTotal,
        item_count: draft.items.length,
        items: draft.items,
        raw_text: draft.rawText,
      });

      setSavedReceipts((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);

      let addedCount = 0;
      if (alsoAddToList && token) {
        const checkedItems = draft.items.filter((it) => selectedIds[it.id] !== false);
        addedCount = await addItemsToGroceryList(draft.store, checkedItems, token);
      }

      toast({
        title: t('Receipt saved', 'Recibo guardado'),
        description: alsoAddToList
          ? t(
              `Stored ${draft.items.length} products and added ${addedCount} to My List.`,
              `Se guardaron ${draft.items.length} productos y se agregaron ${addedCount} a Mi Lista.`
            )
          : t(
              `Stored ${draft.items.length} products from ${draft.store}.`,
              `Se guardaron ${draft.items.length} productos de ${draft.store}.`
            ),
      });

      setDraft(null);
      setPreviewUrl(null);
      setShowRawText(false);
    } catch {
      toast({
        title: t('Could not save receipt', 'Error al guardar recibo'),
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSaved = async (receiptId: string) => {
    if (!userId) return;
    const token = await getAccessToken();
    await deleteUserReceipt(userId, token, receiptId);
    setSavedReceipts((prev) => prev.filter((r) => r.id !== receiptId));
    if (activeReceipt?.id === receiptId) setActiveReceipt(null);
    toast({ title: t('Receipt removed', 'Recibo eliminado') });
  };

  const handleImportSavedToList = async (receipt: SavedReceipt) => {
    setImportingActive(true);
    try {
      const token = await getAccessToken();
      if (!token) throw new Error('Unauthorized');
      const count = await addItemsToGroceryList(receipt.store, receipt.items || [], token);
      toast({
        title: t('Added to My List', 'Agregado a Mi Lista'),
        description: t(
          `${count} products from ${receipt.store} added.`,
          `Se agregaron ${count} productos de ${receipt.store}.`
        ),
      });
    } catch {
      toast({
        title: t('Could not add items', 'Error al agregar productos'),
        variant: 'destructive',
      });
    } finally {
      setImportingActive(false);
    }
  };

  const totalsSummary = useMemo(() => {
    const spent = savedReceipts.reduce((s, r) => s + (Number(r.total) || 0), 0);
    const productsCount = savedReceipts.reduce(
      (s, r) => s + (r.items?.length || r.item_count || 0),
      0
    );
    return { count: savedReceipts.length, spent, productsCount };
  }, [savedReceipts]);

  const draftSelectedCount = useMemo(() => {
    if (!draft) return 0;
    return draft.items.filter((it) => selectedIds[it.id] !== false).length;
  }, [draft, selectedIds]);

  return (
    <div className="flex-1 flex flex-col pb-24">
      <TopBar
        title={t('Receipts', 'Recibos')}
        subtitle={t('Scan & track purchases', 'Escanea y guarda compras')}
      />

      <div className="px-4 space-y-4">
        {/* Capture Hero Card */}
        <div className="rounded-[22px] bg-[var(--surface)] p-4 border border-[var(--border)] shadow-[var(--shadow-card)]">
          <div className="flex items-start gap-3 mb-3.5">
            <div className="w-11 h-11 rounded-[14px] bg-[var(--mint)] text-[var(--brand-green)] grid place-items-center flex-none">
              <Receipt size={22} />
            </div>
            <div className="min-w-0">
              <h2 className="text-[16px] font-bold text-[var(--ink)]">
                {t('Scan a store receipt', 'Escanear tiquete de compra')}
              </h2>
              <p className="t-body text-[13px] mt-0.5">
                {t(
                  'Take a photo of your Maxi Palí, Auto Mercado, Más x Menos, or Walmart receipt to extract products, prices, and store totals.',
                  'Toma una foto de tu tiquete de Maxi Palí, Auto Mercado, Más x Menos o Walmart para extraer productos, precios y total.'
                )}
              </p>
            </div>
          </div>

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileSelected}
            className="hidden"
          />
          <input
            ref={uploadInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelected}
            className="hidden"
          />

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              disabled={scanning}
              className="sa-btn sa-btn-primary flex-1"
            >
              <Camera size={19} />
              <span>{t('Take photo', 'Tomar foto')}</span>
            </button>
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              disabled={scanning}
              className="sa-btn sa-btn-ghost flex-1"
            >
              <Upload size={19} />
              <span>{t('Upload photo', 'Subir foto')}</span>
            </button>
          </div>

          <div className="mt-3 pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
            <span className="text-[12px] text-[var(--ink-muted)] inline-flex items-center gap-1.5">
              <Sparkles
                size={13}
                className={
                  aiServerConfigured || clientAiKey
                    ? 'text-[var(--brand-green)]'
                    : 'text-[var(--ink-muted)]'
                }
              />
              {aiServerConfigured || clientAiKey
                ? t('AI Vision active (100% receipt reading)', 'Visión AI activa (lectura 100%)')
                : t('Using offline OCR · Add free Gemini key for 100%', 'OCR local · Activa clave Gemini gratis para 100%')}
            </span>
            {!aiServerConfigured && (
              <button
                type="button"
                onClick={() => setShowKeySetup(!showKeySetup)}
                className="text-[12px] font-semibold text-[var(--brand-green)] inline-flex items-center gap-1 flex-none"
              >
                <KeyRound size={13} />
                <span>{clientAiKey ? t('Edit key', 'Editar clave') : t('Enable AI', 'Activar AI')}</span>
              </button>
            )}
          </div>

          {showKeySetup && !aiServerConfigured && (
            <form onSubmit={handleSaveAiKey} className="mt-3 pt-3 border-t border-[var(--border)] space-y-2">
              <p className="text-[12px] text-[var(--ink-muted)]">
                {t(
                  'Paste a free Google Gemini API key (aistudio.google.com/apikey) or OpenAI key for 100% accurate item & price extraction:',
                  'Pega una clave gratis de Google Gemini (aistudio.google.com/apikey) u OpenAI para leer el 100% de productos y precios:'
                )}
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder="AQ... / AIza... / sk-..."
                  className="flex-1 h-10 rounded-[12px] bg-[var(--canvas)] border border-[var(--border)] px-3 text-[13px] text-[var(--ink)] outline-none"
                />
                <button type="submit" className="sa-btn sa-btn-primary sa-btn-sm px-4">
                  {lastFileRef.current ? (
                    <>
                      <RefreshCw size={14} />
                      <span>{t('Save & Scan', 'Guardar')}</span>
                    </>
                  ) : (
                    <span>{t('Save', 'Guardar')}</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Scanning Progress */}
        {scanning && (
          <div className="rounded-[20px] bg-[var(--surface)] p-4 border border-[var(--border)] flex items-center gap-3.5">
            {previewUrl && (
              <img
                src={previewUrl}
                alt=""
                className="w-14 h-18 object-cover rounded-[10px] border border-[var(--border)] flex-none"
              />
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[13px] font-semibold text-[var(--ink)] mb-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles size={15} className="text-[var(--brand-green)] animate-pulse" />
                  {scanStage === 'preprocess'
                    ? t('Preparing receipt image…', 'Preparando imagen…')
                    : scanStage === 'ai'
                    ? t('Reading full receipt with AI Vision…', 'Leyendo recibo completo con AI…')
                    : scanStage === 'ocr'
                    ? t('Reading products & prices…', 'Leyendo productos y precios…')
                    : t('Matching store catalog…', 'Buscando productos en tienda…')}
                </span>
                <span className="num text-[var(--brand-green)]">{scanPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-[var(--canvas)] overflow-hidden">
                <div
                  className="h-full bg-[var(--brand-green)] transition-all duration-200"
                  style={{ width: `${scanPct}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Extracted Draft Review & Edit */}
        {draft && !scanning && (
          <div className="rounded-[22px] bg-[var(--surface)] p-4 border border-[var(--brand-green)]/30 shadow-[var(--shadow-card)] space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span className="sa-badge sa-badge-low text-[11px]">
                    {scanEngine === 'vision_ai'
                      ? t('AI Vision · Exact read', 'Visión AI · Lectura exacta')
                      : t('Offline OCR · Review items', 'OCR local · Revisar')}
                  </span>
                </div>
                <h3 className="text-[17px] font-bold text-[var(--ink)]">
                  {draft.items.length} {t('products extracted', 'productos detectados')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDraft(null);
                  setPreviewUrl(null);
                }}
                className="sa-icon-btn"
                aria-label={t('Discard draft', 'Descartar')}
              >
                <X size={18} />
              </button>
            </div>

            {/* Store, Date & Total Summary */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-[var(--canvas)] rounded-[14px] p-2.5">
                <label className="text-[11px] font-semibold text-[var(--ink-muted)] block mb-1">
                  {t('Store', 'Tienda')}
                </label>
                <select
                  aria-label={t('Store', 'Tienda')}
                  value={draft.storeId}
                  onChange={(e) => {
                    const info = getStoreInfo(e.target.value as StoreId);
                    setDraft((prev) =>
                      prev ? { ...prev, storeId: info.id, store: info.name } : prev
                    );
                  }}
                  className="w-full bg-transparent text-[14px] font-bold text-[var(--ink)] outline-none"
                >
                  {STORES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="bg-[var(--mint)] rounded-[14px] p-2.5">
                <span className="text-[11px] font-semibold text-[var(--brand-green)] block mb-1">
                  {t('Receipt Total', 'Total del recibo')}
                </span>
                <b className="num text-[18px] font-extrabold text-[var(--brand-green)]">
                  {formatPrice(draft.total)}
                </b>
              </div>
            </div>

            {(draft.branch || draft.purchaseDate) && (
              <div className="flex flex-wrap gap-2 text-[12px] text-[var(--ink-muted)]">
                {draft.branch && (
                  <span className="inline-flex items-center gap-1 bg-[var(--canvas)] px-2.5 py-1 rounded-full">
                    <Store size={12} /> {draft.branch}
                  </span>
                )}
                {draft.purchaseDate && (
                  <span className="inline-flex items-center gap-1 bg-[var(--canvas)] px-2.5 py-1 rounded-full">
                    <Calendar size={12} /> {draft.purchaseDate}
                  </span>
                )}
              </div>
            )}

            {/* Editable Line Items */}
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-0.5">
              {draft.items.map((item) => {
                const isChecked = selectedIds[item.id] !== false;
                const fallbackImg = getFallbackProductImage(item.name, item.category);
                return (
                  <div
                    key={item.id}
                    className="flex items-start gap-2.5 bg-[var(--canvas)] rounded-[16px] p-2.5"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedIds((prev) => ({ ...prev, [item.id]: !isChecked }))
                      }
                      aria-label={t('Toggle item', 'Seleccionar producto')}
                      className={`w-6 h-6 mt-1 rounded-[8px] border grid place-items-center flex-none ${
                        isChecked
                          ? 'bg-[var(--brand-green)] border-[var(--brand-green)] text-white'
                          : 'bg-[var(--surface)] border-[var(--border)]'
                      }`}
                    >
                      {isChecked && <Check size={14} strokeWidth={2.8} />}
                    </button>

                    <div className="w-11 h-11 rounded-[12px] bg-white grid place-items-center flex-none overflow-hidden border border-[var(--border)]">
                      <img
                        src={item.imageUrl || fallbackImg}
                        alt={item.name}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = fallbackImg;
                        }}
                        className="w-9 h-9 object-contain"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => updateDraftItem(item.id, { name: e.target.value })}
                        className="w-full bg-transparent text-[13.5px] font-semibold text-[var(--ink)] outline-none border-b border-transparent focus:border-[var(--brand-green)]"
                      />
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span className="text-[11px] text-[var(--ink-muted)]">
                          {t('Qty', 'Cant')}:{' '}
                          <input
                            type="number"
                            step="any"
                            min="0.01"
                            value={item.quantity}
                            onChange={(e) =>
                              updateDraftItem(item.id, {
                                quantity: Math.max(0.01, Number(e.target.value) || 1),
                              })
                            }
                            className="w-12 bg-[var(--surface)] rounded px-1 py-0.5 text-[11px] font-bold num text-[var(--ink)]"
                          />
                          {item.unit === 'kg' ? ' kg' : ''}
                        </span>
                        {item.barcode && (
                          <span className="text-[10px] font-mono text-[var(--ink-muted)]">
                            #{item.barcode}
                          </span>
                        )}
                        {item.discount ? (
                          <span className="sa-badge sa-badge-off text-[10px] py-0 px-1.5">
                            -{formatPrice(item.discount)}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 flex-none">
                      <div className="flex items-center gap-0.5">
                        <span className="text-[12px] font-bold text-[var(--brand-green)]">₡</span>
                        <input
                          type="number"
                          min="0"
                          value={item.lineTotal}
                          onChange={(e) =>
                            updateDraftItem(item.id, {
                              lineTotal: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-16 text-right bg-[var(--surface)] rounded px-1.5 py-0.5 text-[13px] font-bold num text-[var(--brand-green)] outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeDraftItem(item.id)}
                        className="text-[var(--ink-muted)] hover:text-[var(--discount)] p-1"
                        aria-label={t('Remove item', 'Quitar')}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={addBlankDraftItem}
                className="text-[13px] font-semibold text-[var(--brand-green)] inline-flex items-center gap-1 py-1"
              >
                <Plus size={15} />
                <span>{t('Add item', 'Agregar producto')}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowRawText(!showRawText)}
                className="text-[12px] font-medium text-[var(--ink-muted)] inline-flex items-center gap-1 py-1"
              >
                <FileText size={13} />
                <span>{showRawText ? t('Hide text', 'Ocultar texto') : t('Edit raw OCR text', 'Editar texto OCR')}</span>
                <ChevronDown size={13} />
              </button>
            </div>

            {showRawText && (
              <div className="space-y-2">
                <textarea
                  value={draft.rawText}
                  onChange={(e) => setDraft({ ...draft, rawText: e.target.value })}
                  rows={5}
                  className="w-full rounded-[12px] bg-[var(--canvas)] p-2.5 text-[11px] font-mono text-[var(--ink)] outline-none border border-[var(--border)]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const reparsed = parseReceiptText(draft.rawText);
                    setDraft(reparsed);
                  }}
                  className="sa-btn sa-btn-ghost sa-btn-sm"
                >
                  {t('Re-parse edited text', 'Volver a analizar texto')}
                </button>
              </div>
            )}

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleSaveDraft(true)}
                disabled={saving}
                className="sa-btn sa-btn-action"
              >
                <ListChecks size={19} />
                <span>
                  {saving
                    ? t('Saving…', 'Guardando…')
                    : `${t('Save Receipt & Add to My List', 'Guardar y Agregar a Mi Lista')} (${draftSelectedCount})`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleSaveDraft(false)}
                disabled={saving}
                className="sa-btn sa-btn-ghost"
              >
                <Check size={18} />
                <span>{t('Save Receipt Only', 'Guardar solo recibo')}</span>
              </button>
            </div>
          </div>
        )}

        {/* Saved Receipts Summary */}
        {savedReceipts.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-[16px] bg-[var(--surface)] p-3 border border-[var(--border)]">
              <span className="t-meta block">{t('Receipts', 'Recibos')}</span>
              <b className="num text-[18px] font-bold text-[var(--ink)]">{totalsSummary.count}</b>
            </div>
            <div className="rounded-[16px] bg-[var(--surface)] p-3 border border-[var(--border)]">
              <span className="t-meta block">{t('Products', 'Productos')}</span>
              <b className="num text-[18px] font-bold text-[var(--ink)]">
                {totalsSummary.productsCount}
              </b>
            </div>
            <div className="rounded-[16px] bg-[var(--mint)] p-3">
              <span className="text-[11px] font-semibold text-[var(--brand-green)] block">
                {t('Total Spent', 'Gastado')}
              </span>
              <b className="num text-[16px] font-bold text-[var(--brand-green)] truncate block">
                {formatPrice(totalsSummary.spent)}
              </b>
            </div>
          </div>
        )}

        {/* Saved Receipts History */}
        <div>
          <h3 className="t-section mb-2.5">{t('Saved Receipts', 'Recibos Guardados')}</h3>
          {loadingSaved ? (
            <div className="space-y-2.5">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="h-16 rounded-[18px] bg-[var(--surface)] animate-pulse"
                />
              ))}
            </div>
          ) : savedReceipts.length === 0 ? (
            <div className="rounded-[20px] bg-[var(--surface)] p-6 text-center border border-[var(--border)]">
              <Receipt size={32} className="mx-auto text-[var(--ink-muted)] mb-2" />
              <p className="text-[14px] font-semibold text-[var(--ink)]">
                {t('No receipts stored yet', 'Aún no has guardado recibos')}
              </p>
              <p className="t-meta mt-1">
                {t(
                  'Take a photo of a grocery receipt above to store products and prices here.',
                  'Toma una foto de tu tiquete arriba para guardar sus productos y precios.'
                )}
              </p>
            </div>
          ) : (
            <div className="sa-group">
              {savedReceipts.map((receipt) => {
                const storeInfo = getStoreInfo(receipt.store_id || receipt.store);
                const count = receipt.items?.length || receipt.item_count || 0;
                return (
                  <button
                    key={receipt.id}
                    type="button"
                    onClick={() => setActiveReceipt(receipt)}
                    className="sa-srow w-full text-left py-3 px-3.5"
                  >
                    <span className={`sa-mono xs ${storeInfo.monoClass}`}>
                      {storeInfo.shortCode}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <b className="text-[14px] text-[var(--ink)] truncate">{receipt.store}</b>
                        {receipt.branch && (
                          <span className="text-[11px] text-[var(--ink-muted)] truncate">
                            · {receipt.branch}
                          </span>
                        )}
                      </div>
                      <span className="t-meta block">
                        {receipt.purchase_date ||
                          new Date(receipt.created_at).toLocaleDateString('es-CR')}{' '}
                        · {count} {t('items', 'productos')}
                      </span>
                    </div>
                    <b className="num text-[14px] text-[var(--brand-green)]">
                      {formatPrice(receipt.total)}
                    </b>
                    <ChevronRight size={16} className="text-[var(--ink-muted)] flex-none" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Saved Receipt Detail Sheet */}
      {activeReceipt && (
        <>
          <div className="sa-scrim" onClick={() => setActiveReceipt(null)} />
          <div className="sa-sheet text-[var(--ink)] max-h-[82dvh] flex flex-col">
            <div className="sa-grab flex-none" />
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <h3 className="t-section text-[18px]">{activeReceipt.store}</h3>
                <p className="t-meta">
                  {[
                    activeReceipt.branch,
                    activeReceipt.purchase_date ||
                      new Date(activeReceipt.created_at).toLocaleDateString('es-CR'),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <div className="text-right">
                <span className="t-meta block">{t('Total', 'Total')}</span>
                <b className="num text-[20px] font-extrabold text-[var(--brand-green)]">
                  {formatPrice(activeReceipt.total)}
                </b>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pb-4">
              {(activeReceipt.items || []).map((item, idx) => {
                const fallbackImg = getFallbackProductImage(item.name, item.category);
                return (
                  <div
                    key={`${item.id}-${idx}`}
                    className="flex items-center gap-2.5 bg-[var(--canvas)] rounded-[14px] p-2.5"
                  >
                    <div className="w-10 h-10 rounded-[10px] bg-white grid place-items-center flex-none overflow-hidden border border-[var(--border)]">
                      <img
                        src={item.imageUrl || fallbackImg}
                        alt={item.name}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = fallbackImg;
                        }}
                        className="w-8 h-8 object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold text-[var(--ink)] truncate">
                        {item.name}
                      </p>
                      <p className="t-meta">
                        {item.quantity}
                        {item.unit === 'kg' ? ' kg' : '×'}{' '}
                        {item.unitPrice > 0 ? `@ ${formatPrice(item.unitPrice)}` : ''}
                        {item.discount ? ` · -${formatPrice(item.discount)}` : ''}
                      </p>
                    </div>
                    <b className="num text-[13.5px] text-[var(--ink)] flex-none">
                      {formatPrice(item.lineTotal)}
                    </b>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-2.5 pt-3 border-t border-[var(--border)] flex-none">
              <button
                type="button"
                onClick={() => handleDeleteSaved(activeReceipt.id)}
                className="sa-btn sa-btn-ghost text-[var(--discount)] px-3.5"
                aria-label={t('Delete receipt', 'Eliminar recibo')}
              >
                <Trash2 size={18} />
              </button>
              <button
                type="button"
                onClick={() => handleImportSavedToList(activeReceipt)}
                disabled={importingActive}
                className="sa-btn sa-btn-action flex-1"
              >
                <ListChecks size={18} />
                <span>
                  {importingActive
                    ? t('Adding…', 'Agregando…')
                    : t('Add products to My List', 'Agregar productos a Mi Lista')}
                </span>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
