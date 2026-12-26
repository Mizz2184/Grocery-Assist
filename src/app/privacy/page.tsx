'use client';

import Link from 'next/link';
import { ShieldCheck, Mail, Trash2, Lock, Camera } from 'lucide-react';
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
        {/* Developer & App Identification Banner */}
        <div className="sa-mintbar">
          <span className="lead">
            <ShieldCheck size={18} />
          </span>
          <div className="min-w-0">
            <b className="text-[14px] block text-[var(--ink)]">
              Shop Assist · Payne Computer Vision
            </b>
            <span className="text-[12px] text-[var(--ink-muted)] block">
              {t(
                'App ID: com.paynecomputervision.shopassist · Last updated: December 26, 2026',
                'ID de app: com.paynecomputervision.shopassist · Última actualización: 26 de diciembre de 2026'
              )}
            </span>
          </div>
        </div>

        {/* Main Policy Body */}
        <div className="bg-[var(--surface)] rounded-[20px] p-5 space-y-5 text-[14px] leading-relaxed text-[var(--ink-muted)]">
          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5">
              {t('1. Overview & Developer Identity', '1. Resumen e identidad del desarrollador')}
            </h2>
            <p>
              {t(
                'This Privacy Policy explains how Payne Computer Vision ("we", "our", or "us") collects, uses, processes, stores, and protects information when you use the Shop Assist Android application (package com.paynecomputervision.shopassist) and web service at https://shop-assist.vercel.app ("Shop Assist"). By using Shop Assist, you agree to the practices described in this policy.',
                'Esta Política de Privacidad explica cómo Payne Computer Vision ("nosotros") recopila, utiliza, procesa, almacena y protege la información cuando utilizas la aplicación Android Shop Assist (paquete com.paynecomputervision.shopassist) y el sitio web https://shop-assist.vercel.app ("Shop Assist"). Al utilizar Shop Assist, aceptas las prácticas descritas en esta política.'
              )}
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5">
              {t('2. Information We Collect & Purpose of Use', '2. Información que recopilamos y su uso')}
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong className="text-[var(--ink)]">
                  {t('Account & Profile Information:', 'Información de cuenta y perfil:')}
                </strong>{' '}
                {t(
                  'Email address, optional display name, and authentication user ID when you create an account with email/password or sign in with Google. Used solely to authenticate you, personalize your workspace, and enable family list sharing.',
                  'Correo electrónico, nombre opcional e identificador de usuario al registrarte con correo/contraseña o Google. Se usa únicamente para autenticarte, personalizar tu experiencia y permitir listas familiares.'
                )}
              </li>
              <li>
                <strong className="text-[var(--ink)]">
                  {t('Shopping Lists & Saved Receipts:', 'Listas de compras y recibos guardados:')}
                </strong>{' '}
                {t(
                  'Products you add to personal or family grocery lists, item quantities, checked states, family group memberships/invitations, notifications, and structured receipt records you choose to save (store name, branch, date, product names, quantities, prices, and totals). Used exclusively to provide core shopping comparison, budgeting, and family sync features.',
                  'Productos agregados a tus listas personales o familiares, cantidades, artículos marcados, membresías/invitaciones familiares, notificaciones y resúmenes de recibos que decides guardar (tienda, sucursal, fecha, productos, cantidades, precios y totales). Se usa exclusivamente para las funciones principales de la app.'
                )}
              </li>
              <li>
                <strong className="text-[var(--ink)]">
                  {t('Local App Preferences:', 'Preferencias locales de la app:')}
                </strong>{' '}
                {t(
                  'Your chosen language (English/Español), display currency (CRC/USD), Light/Dark theme, default supermarket, and manually selected shopping city (e.g., San José, Costa Rica). Stored locally on your device.',
                  'Idioma elegido (Español/Inglés), moneda (CRC/USD), tema claro/oscuro, supermercado principal y ciudad seleccionada manualmente (por ejemplo, San José, Costa Rica). Se guardan localmente en tu dispositivo.'
                )}
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5 flex items-center gap-1.5">
              <Camera size={16} className="text-[var(--brand-green)] flex-none" />
              <span>
                {t('3. Device Permissions, Camera & Receipt Photos', '3. Permisos del dispositivo, cámara y fotos de recibos')}
              </span>
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong className="text-[var(--ink)]">
                  {t('Camera Permission (Optional):', 'Permiso de cámara (Opcional):')}
                </strong>{' '}
                {t(
                  'Requested at runtime only when you open the Barcode Scanner or choose "Take photo" in the Receipt Scanner. You can deny camera access and still enter barcodes manually or upload a photo.',
                  'Se solicita únicamente cuando abres el Escáner de Códigos o eliges "Tomar foto" en el Escáner de Recibos. Puedes rechazar el permiso y seguir ingresando códigos manualmente o subiendo fotos.'
                )}
              </li>
              <li>
                <strong className="text-[var(--ink)]">
                  {t('Barcode Scanning:', 'Escaneo de códigos de barras:')}
                </strong>{' '}
                {t(
                  'Camera video frames are decoded locally on your device to read the numeric barcode. Only the resulting barcode digits are queried against product catalogs; video frames are never recorded or uploaded.',
                  'Las imágenes de video se decodifican localmente en tu dispositivo para leer el número del código de barras. Solo los dígitos resultantes se consultan en catálogos de productos; nunca grabamos ni subimos video.'
                )}
              </li>
              <li>
                <strong className="text-[var(--ink)]">
                  {t('Receipt Scanning:', 'Escaneo de recibos:')}
                </strong>{' '}
                {t(
                  'When you explicitly capture or upload a store receipt photo, a resized copy of the image is sent securely over HTTPS to our receipt scanning endpoint (powered by Google Gemini Vision API or on-device OCR) solely to extract the store name, products, quantities, and prices. Raw receipt photos are processed transiently and are not permanently stored on our servers.',
                  'Cuando tomas o subes una foto de un recibo, se envía una copia optimizada por HTTPS a nuestro servicio de lectura (impulsado por Google Gemini Vision API u OCR local) únicamente para extraer tienda, productos, cantidades y precios. Las fotos de recibos se procesan de forma temporal y no se almacenan permanentemente en nuestros servidores.'
                )}
              </li>
              <li>
                <strong className="text-[var(--ink)]">
                  {t('Internet Permission:', 'Permiso de Internet:')}
                </strong>{' '}
                {t(
                  'Required to search live Costa Rica supermarket catalogs, sync lists, and authenticate your account.',
                  'Requerido para consultar precios en tiempo real, sincronizar listas y autenticar tu cuenta.'
                )}
              </li>
              <li>
                <strong className="text-[var(--ink)]">
                  {t('Data We Do Not Access:', 'Datos a los que NO accedemos:')}
                </strong>{' '}
                {t(
                  'Shop Assist does not access precise GPS/background location, device contacts, microphone, SMS, call logs, health data, or advertising IDs.',
                  'Shop Assist no accede a ubicación GPS precisa ni en segundo plano, contactos, micrófono, SMS, llamadas, datos de salud ni identificadores publicitarios.'
                )}
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5">
              {t('4. Third-Party Services & Data Sharing', '4. Servicios de terceros y compartición de datos')}
            </h2>
            <p className="mb-2">
              {t(
                'We do not sell your personal information, do not share data with data brokers, and do not display third-party advertisements. We rely only on the following infrastructure and service providers to operate Shop Assist:',
                'No vendemos tu información personal, no compartimos datos con corredores de datos ni mostramos publicidad de terceros. Utilizamos únicamente los siguientes proveedores para operar Shop Assist:'
              )}
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-[var(--ink)]">Supabase:</strong>{' '}
                {t(
                  'Account authentication (email/password and Google OAuth) and cloud database storage for grocery lists, saved receipt summaries, notifications, and family groups.',
                  'Autenticación de cuentas (correo/contraseña y Google OAuth) y almacenamiento en base de datos para listas, recibos guardados, notificaciones y grupos familiares.'
                )}
              </li>
              <li>
                <strong className="text-[var(--ink)]">Google LLC (Google Sign-In & Gemini API):</strong>{' '}
                {t(
                  'Optional Google account sign-in, and transient AI text extraction of receipt images you submit for scanning.',
                  'Inicio de sesión opcional con Google y extracción temporal de texto en imágenes de recibos que envías para escanear.'
                )}
              </li>
              <li>
                <strong className="text-[var(--ink)]">Vercel Inc.:</strong>{' '}
                {t(
                  'HTTPS application hosting and serverless API execution.',
                  'Alojamiento web HTTPS y ejecución de funciones API.'
                )}
              </li>
              <li>
                <strong className="text-[var(--ink)]">Loops:</strong>{' '}
                {t(
                  'Delivery of transactional family group invitation emails when you invite a household member by email.',
                  'Envío de correos transaccionales de invitación familiar cuando invitas a alguien por correo electrónico.'
                )}
              </li>
              <li>
                <strong className="text-[var(--ink)]">
                  {t('Public Product & Currency Catalogs:', 'Catálogos públicos de productos y tipo de cambio:')}
                </strong>{' '}
                {t(
                  'Costa Rica supermarket product catalogs (Maxi Palí, Auto Mercado via Algolia, Más x Menos, Walmart), Open Food Facts, and ExchangeRate-API are queried using only product search terms or barcode numbers — never your personal account identity.',
                  'Los catálogos públicos de supermercados de Costa Rica (Maxi Palí, Auto Mercado vía Algolia, Más x Menos, Walmart), Open Food Facts y ExchangeRate-API se consultan solo con términos de búsqueda o códigos de barras, nunca con tu identidad personal.'
                )}
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5 flex items-center gap-1.5">
              <Lock size={16} className="text-[var(--brand-green)] flex-none" />
              <span>{t('5. Data Security', '5. Seguridad de los datos')}</span>
            </h2>
            <p>
              {t(
                'All data transmitted between the Shop Assist app and our servers is encrypted in transit using HTTPS/TLS. Our Android application disables cleartext network traffic and unencrypted device backup extraction. Database access is protected by authenticated session tokens and row-level security policies.',
                'Todos los datos transmitidos entre Shop Assist y nuestros servidores se cifran en tránsito mediante HTTPS/TLS. Nuestra aplicación Android desactiva el tráfico sin cifrar y las copias de seguridad sin cifrar. El acceso a la base de datos está protegido por tokens de sesión autenticados y políticas de seguridad a nivel de fila.'
              )}
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5">
              {t('6. Data Retention', '6. Retención de datos')}
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                {t(
                  'Account profiles, grocery lists, saved receipt summaries, notifications, and family memberships are retained only while your account remains active or until you delete them.',
                  'Tu perfil, listas de compras, resúmenes de recibos, notificaciones y membresías familiares se conservan solo mientras tu cuenta esté activa o hasta que los elimines.'
                )}
              </li>
              <li>
                {t(
                  'Receipt photos uploaded for scanning are processed in memory and discarded immediately after extraction.',
                  'Las fotos de recibos subidas para escaneo se procesan en memoria y se descartan inmediatamente tras la extracción.'
                )}
              </li>
              <li>
                {t(
                  'Local device preferences and cached receipts remain on your device until you clear app storage or uninstall the app.',
                  'Las preferencias locales y recibos en caché permanecen en tu dispositivo hasta que borres los datos de la app o la desinstales.'
                )}
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5 flex items-center gap-1.5">
              <Trash2 size={16} className="text-[var(--discount)] flex-none" />
              <span>{t('7. Account & Data Deletion', '7. Eliminación de cuenta y datos')}</span>
            </h2>
            <p className="mb-2">
              {t(
                'You can delete individual grocery items, saved receipts, or family memberships directly inside the app at any time. To permanently delete your entire account and all associated cloud data (profile, personal grocery lists, saved receipts, notifications, and family memberships), you have two options:',
                'Puedes eliminar productos individuales, recibos guardados o membresías familiares en cualquier momento desde la app. Para eliminar permanentemente tu cuenta completa y todos los datos asociados en la nube (perfil, listas personales, recibos guardados, notificaciones y membresías familiares), tienes dos opciones:'
              )}
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-[var(--ink)]">{t('In-App:', 'Dentro de la app:')}</strong>{' '}
                {t('Open Profile → Delete my account.', 'Abre Perfil → Eliminar mi cuenta.')}
              </li>
              <li>
                <strong className="text-[var(--ink)]">{t('Online Web Portal:', 'Portal web:')}</strong>{' '}
                <Link
                  href="/delete-account"
                  className="font-semibold text-[var(--brand-green)] underline break-all"
                >
                  https://shop-assist.vercel.app/delete-account
                </Link>
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5">
              {t("8. Children's Privacy", '8. Privacidad de menores')}
            </h2>
            <p>
              {t(
                'Shop Assist is intended for general audiences (13+) and is not directed to children under 13 years of age (or the applicable age of digital consent in your jurisdiction). We do not knowingly collect personal information from children under 13. If you believe a child has provided personal information to Shop Assist, please contact us immediately so we can delete it.',
                'Shop Assist está dirigida al público general (13+) y no está orientada a menores de 13 años (o la edad aplicable de consentimiento digital en tu país). No recopilamos intencionalmente datos personales de menores de 13 años. Si crees que un menor ha proporcionado datos personales, contáctanos de inmediato para eliminarlos.'
              )}
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5">
              {t('9. Your Privacy Rights & Policy Updates', '9. Tus derechos y cambios a esta política')}
            </h2>
            <p>
              {t(
                'You may request access to, correction of, or deletion of your personal data at any time. We may update this Privacy Policy as features evolve; any changes will be posted on this page with an updated "Last updated" date.',
                'Puedes solicitar acceso, corrección o eliminación de tus datos personales en cualquier momento. Podemos actualizar esta Política de Privacidad a medida que evolucionen las funciones; cualquier cambio se publicará en esta página con la fecha de actualización correspondiente.'
              )}
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-bold text-[var(--ink)] mb-1.5 flex items-center gap-1.5">
              <Mail size={16} className="text-[var(--brand-green)] flex-none" />
              <span>{t('10. Privacy Contact', '10. Contacto de privacidad')}</span>
            </h2>
            <p>
              {t(
                'If you have questions about this Privacy Policy, your data, or deletion requests, contact the developer:',
                'Si tienes preguntas sobre esta Política de Privacidad, tus datos o solicitudes de eliminación, contacta al desarrollador:'
              )}
            </p>
            <div className="mt-2 rounded-[14px] bg-[var(--canvas)] p-3.5 text-[13px]">
              <b className="text-[var(--ink)] block">Payne Computer Vision</b>
              <span className="block">{t('Application: Shop Assist', 'Aplicación: Shop Assist')}</span>
              <a
                href="mailto:support@paynecomputervision.com"
                className="font-semibold text-[var(--brand-green)] underline"
              >
                support@paynecomputervision.com
              </a>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
