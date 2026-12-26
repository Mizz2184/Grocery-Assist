'use client';

import Link from 'next/link';
import { ChevronRight, ShoppingBag } from 'lucide-react';
import { useAppContext } from '@/contexts/AppContext';
import { STORES } from '@/lib/stores';

const COLLAGE_TILES = [
  { src: '/images/products/avocado.svg', alt: 'Avocado', style: { left: '6%', top: '8px', transform: 'rotate(-6deg)' } },
  { src: '/images/products/milk.svg', alt: 'Milk', style: { left: '36%', top: '-6px', transform: 'rotate(0deg)' } },
  { src: '/images/products/tomato.svg', alt: 'Tomato', style: { right: '6%', top: '14px', transform: 'rotate(5deg)' } },
  { src: '/images/products/bread.svg', alt: 'Bread', style: { left: '18%', top: '112px', transform: 'rotate(4deg)' } },
  { src: '/images/products/banana.svg', alt: 'Banana', style: { right: '18%', top: '104px', transform: 'rotate(-4deg)' } },
  { src: '/images/products/coffee.svg', alt: 'Coffee', style: { left: '5%', top: '216px', transform: 'rotate(3deg)' } },
  { src: '/images/products/carrot.svg', alt: 'Carrot', style: { left: '36%', top: '212px', transform: 'rotate(0deg)' } },
  { src: '/images/products/eggs.svg', alt: 'Eggs', style: { right: '5%', top: '218px', transform: 'rotate(-5deg)' } },
];

export default function WelcomeView() {
  const { language, setLanguage, t } = useAppContext();

  return (
    <div className="min-h-dvh flex flex-col justify-between bg-[var(--canvas)] px-5 pt-safe pb-safe">
      <div>
        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-2 font-bold text-[16px] text-[var(--ink)]">
            <span className="w-8 h-8 rounded-[10px] bg-[var(--brand-green)] text-white grid place-items-center">
              <ShoppingBag size={18} strokeWidth={2.2} />
            </span>
            <span>Shop Assist</span>
          </div>

          <div className="sa-seg sm" role="group" aria-label="Language">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={language === 'en' ? 'on' : ''}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('es')}
              className={language === 'es' ? 'on' : ''}
            >
              ES
            </button>
          </div>
        </div>

        <div className="relative h-[325px] my-4 overflow-hidden">
          {COLLAGE_TILES.map((tile) => (
            <div
              key={tile.alt}
              className="absolute w-[96px] h-[96px] rounded-[24px] bg-[var(--surface)] grid place-items-center shadow-[var(--shadow-card)]"
              style={tile.style}
            >
              <img src={tile.src} alt={tile.alt} className="w-[70px] h-[70px] object-contain" />
            </div>
          ))}
        </div>
      </div>

      <div className="pb-4">
        <h1 className="t-hero text-[28px]">
          {language === 'es' ? (
            <>
              Compara <em>productos</em> en cada supermercado de Costa Rica.
            </>
          ) : (
            <>
              Compare <em>groceries</em> across every store in Costa Rica.
            </>
          )}
        </h1>

        <p className="t-body mt-2.5 mb-3.5">
          {t(
            'Search Maxi Palí, Auto Mercado, Más x Menos, PriceSmart and Walmart in one place — then build a list your whole family can share.',
            'Busca en Maxi Palí, Auto Mercado, Más x Menos, PriceSmart y Walmart en un solo lugar y comparte tu lista con tu familia.'
          )}
        </p>

        <div className="flex items-center gap-1.5 mb-5">
          {STORES.map((s) => (
            <span key={s.id} className={`sa-mono xs ${s.monoClass}`}>
              {s.shortCode}
            </span>
          ))}
          <span className="t-meta ml-1.5">
            {t('5 supermarkets · updated daily', '5 supermercados · precios diarios')}
          </span>
        </div>

        <Link href="/register" className="sa-btn sa-btn-primary">
          <span>{t('Get started', 'Comenzar')}</span>
          <ChevronRight size={18} strokeWidth={2.4} />
        </Link>

        <p className="text-center mt-4 text-[14px] text-[var(--ink-muted)]">
          {t('Already have an account?', '¿Ya tienes una cuenta?')}{' '}
          <Link href="/login" className="font-bold text-[var(--brand-green)]">
            {t('Log in', 'Iniciar sesión')}
          </Link>
        </p>

        <p className="text-center mt-2.5 text-[12px] text-[var(--ink-muted)]">
          <Link href="/privacy" className="underline">
            {t('Privacy Policy', 'Política de Privacidad')}
          </Link>
          {' · '}
          <Link href="/terms" className="underline">
            {t('Terms of Service', 'Términos de Servicio')}
          </Link>
        </p>
      </div>
    </div>
  );
}
