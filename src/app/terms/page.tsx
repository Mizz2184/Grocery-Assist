'use client';

import Link from 'next/link';
import { useAppContext } from '@/contexts/AppContext';
import TopBar from '@/components/mobile/TopBar';

export default function TermsPage() {
  const { language, setLanguage, t } = useAppContext();

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--canvas)] pb-safe">
      <TopBar
        title={t('Terms of Service', 'Términos de Servicio')}
        right={
          <div className="sa-seg sm">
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
        }
      />

      <div className="px-4 pb-10">
        <div className="bg-[var(--surface)] rounded-[20px] p-5 space-y-4 text-[14px] leading-relaxed text-[var(--ink-muted)]">
          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5">
              {t('1. Price Estimates Disclaimer', '1. Precios estimados')}
            </h2>
            <p>
              {t(
                'Product names, availability, and prices shown in Shop Assist are retrieved from supermarket websites (including Maxi Palí, Auto Mercado, Más x Menos, PriceSmart, and Walmart) for convenience. Final prices at checkout in-store may differ.',
                'Los precios y disponibilidad mostrados en Shop Assist provienen de sitios web de supermercados como referencia. El precio final en caja puede variar en tienda.'
              )}
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5">
              {t('2. Accounts & Family Sharing', '2. Cuentas y grupos familiares')}
            </h2>
            <p>
              {t(
                'You are responsible for keeping your login credentials secure and only inviting people you trust to your family grocery groups.',
                'Eres responsable de mantener seguras tus credenciales e invitar únicamente a personas de confianza a tus grupos familiares.'
              )}
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5">
              {t('3. Privacy & Account Removal', '3. Privacidad y eliminación')}
            </h2>
            <p>
              {t('Use of Shop Assist is also governed by our', 'El uso de Shop Assist también se rige por nuestra')}{' '}
              <Link href="/privacy" className="font-semibold text-[var(--brand-green)] underline">
                {t('Privacy Policy', 'Política de Privacidad')}
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
