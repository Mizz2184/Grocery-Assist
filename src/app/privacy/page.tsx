'use client';

import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { useAppContext } from '@/contexts/AppContext';
import TopBar from '@/components/mobile/TopBar';

export default function PrivacyPolicyPage() {
  const { language, setLanguage, t } = useAppContext();

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--canvas)] pb-safe">
      <TopBar
        title={t('Privacy Policy', 'Política de Privacidad')}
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

      <div className="px-4 pb-10 space-y-4">
        <div className="sa-mintbar">
          <span className="lead">
            <ShieldCheck size={18} />
          </span>
          <div>
            <b className="text-[14px] block text-[var(--ink)]">Shop Assist</b>
            <span className="text-[12px] text-[var(--ink-muted)]">
              {t('Last updated: December 2026', 'Última actualización: Diciembre 2026')}
            </span>
          </div>
        </div>

        <div className="bg-[var(--surface)] rounded-[20px] p-5 space-y-4 text-[14px] leading-relaxed text-[var(--ink-muted)]">
          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5">
              {t('1. Information We Collect', '1. Información que recopilamos')}
            </h2>
            <p>
              {t(
                'When you create a Shop Assist account, we collect your email address and optional display name so you can sign in, save personal grocery lists, store scanned receipt summaries, and share lists with family members.',
                'Cuando creas una cuenta en Shop Assist, recopilamos tu correo electrónico y nombre opcional para iniciar sesión, guardar tus listas de compras, almacenar resúmenes de recibos escaneados y compartirlas con tu familia.'
              )}
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5">
              {t('2. Camera, Barcodes & Receipt Photos', '2. Cámara, códigos de barras y recibos')}
            </h2>
            <p>
              {t(
                'Shop Assist requests camera and photo access only when you use the Barcode Scanner or Receipt Scanner. Barcode frames are decoded locally on your device. When you scan a store receipt, the resized receipt image is processed over HTTPS solely to extract the store name, products, quantities, and prices; raw receipt photos are not permanently stored on our servers.',
                'Shop Assist solicita acceso a la cámara o fotos únicamente cuando usas el escáner de códigos o recibos. Los códigos de barras se decodifican localmente en tu dispositivo. Al escanear un tiquete, la imagen se procesa por HTTPS solo para extraer tienda, productos y precios; no almacenamos permanentemente las fotos de tus recibos.'
              )}
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5">
              {t('3. How We Store & Use Data', '3. Cómo almacenamos y usamos los datos')}
            </h2>
            <p>
              {t(
                'Your account, grocery lists, saved receipt item records, and family groups are stored securely using Supabase and local app preferences (such as Light/Dark theme and currency). We do not sell your personal information or display third-party advertising.',
                'Tu cuenta, listas de compras, registros de recibos guardados y grupos familiares se almacenan de forma segura en Supabase y en tus preferencias locales (como tema claro/oscuro y moneda). No vendemos tu información ni mostramos publicidad de terceros.'
              )}
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5">
              {t('4. Account & Data Deletion', '4. Eliminación de cuenta y datos')}
            </h2>
            <p>
              {t(
                'You can permanently delete your account, grocery lists, saved receipts, and family memberships at any time from Profile → Delete my account inside the app, or from our web deletion page:',
                'Puedes eliminar permanentemente tu cuenta, listas de compras, recibos guardados y membresías familiares en cualquier momento desde Perfil → Eliminar mi cuenta dentro de la app, o en nuestra página web:'
              )}{' '}
              <Link href="/delete-account" className="font-semibold text-[var(--brand-green)] underline">
                /delete-account
              </Link>
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5">
              {t('5. Contact', '5. Contacto')}
            </h2>
            <p>
              {t(
                'For privacy questions or support, contact Payne Computer Vision at support@paynecomputervision.com.',
                'Para consultas sobre privacidad o soporte, escribe a support@paynecomputervision.com.'
              )}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
