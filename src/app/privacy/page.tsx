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
              {t('Last updated: November 2026', 'Última actualización: Noviembre 2026')}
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
                'When you create a Shop Assist account, we collect your email address and optional display name so you can sign in, save personal grocery lists, and share lists with family members.',
                'Cuando creas una cuenta en Shop Assist, recopilamos tu correo electrónico y nombre opcional para iniciar sesión, guardar tus listas de compras y compartirlas con tu familia.'
              )}
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5">
              {t('2. Camera & Barcode Scanning', '2. Cámara y escáner de códigos')}
            </h2>
            <p>
              {t(
                'Shop Assist requests camera permission solely to scan product barcodes on your device. Camera frames are processed locally to read the barcode number and are never recorded, stored, or uploaded to our servers.',
                'Shop Assist solicita permiso de cámara únicamente para leer códigos de barras en tu dispositivo. Las imágenes de la cámara se procesan localmente y nunca se graban, almacenan ni suben a nuestros servidores.'
              )}
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5">
              {t('3. How We Store & Use Data', '3. Cómo almacenamos y usamos los datos')}
            </h2>
            <p>
              {t(
                'Your account, grocery lists, family groups, and notifications are stored securely using Supabase. We do not sell your personal information or display third-party advertising.',
                'Tu cuenta, listas de compras, grupos familiares y notificaciones se almacenan de forma segura en Supabase. No vendemos tus datos personales ni mostramos publicidad de terceros.'
              )}
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5">
              {t('4. Account & Data Deletion', '4. Eliminación de cuenta y datos')}
            </h2>
            <p>
              {t(
                'You can permanently delete your account and associated grocery lists at any time from Profile → Delete my account inside the app, or from our web deletion page:',
                'Puedes eliminar permanentemente tu cuenta y listas asociadas en cualquier momento desde Perfil → Eliminar mi cuenta dentro de la app, o en nuestra página web:'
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
