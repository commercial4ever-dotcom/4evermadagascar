import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Mail,
  Minus,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { SERVICES_LIST, type BootstrapData, type QuoteProductLine } from '../types.ts';
import { StudioBackdrop } from '../components/StudioBackdrop.tsx';
import { useQuoteSelection } from '../context/QuoteSelectionContext.tsx';
import { Reveal, SplitTextReveal } from '../components/MotionPrimitives.tsx';

interface QuotePageProps {
  data: BootstrapData;
}

interface QuoteSubmitResult {
  reference: string;
  emailSent: boolean;
  emailDeliveryNote: string;
  recipientEmail: string;
  mailtoHref: string;
}

export function QuotePage({ data }: QuotePageProps) {
  const [searchParams] = useSearchParams();
  const { items, updateQuantity, removeItem, addItem, clearSelection } = useQuoteSelection();

  const initialService = searchParams.get('service') || '';
  const initialProject = searchParams.get('projet') || '';

  const [fullName, setFullName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [serviceOrCategory, setServiceOrCategory] = useState(initialService);
  const [dimensions, setDimensions] = useState('');
  const [desiredMaterial, setDesiredMaterial] = useState('');
  const [customizationType, setCustomizationType] = useState('');
  const [desiredDate, setDesiredDate] = useState('');
  const [description, setDescription] = useState(
    initialProject ? `Projet inspiré de la réalisation : ${initialProject}\n` : '',
  );
  const [attachment, setAttachment] = useState<File | null>(null);
  const [honeypot, setHoneypot] = useState('');

  const [manualCode, setManualCode] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualQty, setManualQty] = useState(1);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<QuoteSubmitResult | null>(null);

  useEffect(() => {
    if (initialService) setServiceOrCategory(initialService);
  }, [initialService]);

  const serviceOptions = [
    ...SERVICES_LIST.map((s) => s.title),
    ...data.categories.map((c) => c.name),
  ];

  const handleAddManualLine = () => {
    if (!manualName.trim() && !manualCode.trim()) return;
    addItem(
      {
        code: manualCode.trim() || 'SUR-MESURE',
        name: manualName.trim() || `Article ${manualCode.trim()}`,
      },
      manualQty,
    );
    setManualCode('');
    setManualName('');
    setManualQty(1);
  };

  const buildMailtoLink = (
    ref: string,
    selectedLines: QuoteProductLine[],
  ): string => {
    const recipient = 'commercial4ever@gmail.com';
    const subject = `[4EVER Devis ${ref}] ${fullName}${company ? ` — ${company}` : ''}`;
    const linesText =
      selectedLines.length > 0
        ? selectedLines
            .map((p) => `- Réf. ${p.code} | ${p.name} | Quantité : ${p.quantity}`)
            .join('\n')
        : 'Aucun article spécifique sélectionné.';
    const body = [
      `Référence dossier : ${ref}`,
      '',
      'COORDONNÉES',
      `Nom et prénom : ${fullName}`,
      `Entreprise / Organisation : ${company || 'Non précisé'}`,
      `E-mail : ${email}`,
      `Téléphone / WhatsApp : ${phone}`,
      '',
      'PROJET',
      `Service ou catégorie : ${serviceOrCategory || 'Non précisé'}`,
      `Dimensions : ${dimensions || 'Non précisées'}`,
      `Matière souhaitée : ${desiredMaterial || 'Non précisée'}`,
      `Type de personnalisation : ${customizationType || 'Non précisé'}`,
      `Date souhaitée : ${desiredDate || 'Non précisée'}`,
      '',
      'PRODUITS SÉLECTIONNÉS',
      linesText,
      '',
      'DESCRIPTION DU PROJET',
      description || 'Aucune précision complémentaire.',
    ].join('\n');

    return `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim() || !email.trim() || !phone.trim()) {
      setError('Veuillez renseigner votre nom complet, adresse e-mail et téléphone / WhatsApp.');
      return;
    }

    if (attachment && attachment.size > 10 * 1024 * 1024) {
      setError('Le fichier joint dépasse la limite autorisée de 10 Mo.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('fullName', fullName.trim());
      formData.append('company', company.trim());
      formData.append('email', email.trim());
      formData.append('phone', phone.trim());
      formData.append('serviceOrCategory', serviceOrCategory);
      formData.append('products', JSON.stringify(items));
      formData.append('dimensions', dimensions.trim());
      formData.append('desiredMaterial', desiredMaterial.trim());
      formData.append('customizationType', customizationType.trim());
      formData.append('desiredDate', desiredDate);
      formData.append('description', description.trim());
      formData.append('website', honeypot);
      if (attachment) {
        formData.append('attachment', attachment);
      }

      const res = await fetch('/api/quotes', {
        method: 'POST',
        body: formData,
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        reference?: string;
        emailSent?: boolean;
        emailDeliveryNote?: string;
        recipientEmail?: string;
      };

      if (!res.ok || !json.ok) {
        setError(json.error || 'Une erreur est survenue lors de l\'envoi de la demande.');
        return;
      }

      const reference = json.reference || 'DEV-4EVER';
      const mailtoHref = buildMailtoLink(reference, items);

      setResult({
        reference,
        emailSent: Boolean(json.emailSent),
        emailDeliveryNote: json.emailDeliveryNote || '',
        recipientEmail: json.recipientEmail || 'commercial4ever@gmail.com',
        mailtoHref,
      });

      if (json.emailSent) {
        clearSelection();
      }
    } catch {
      setError('Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-[#073D37]/15 dark:border-white/15 bg-[#F7F5F0] dark:bg-[#042521] text-sm text-[#102825] dark:text-white placeholder:text-[#102825]/40 dark:placeholder:text-[#E4DDD2]/40 focus:outline-none focus:border-[#ED6F2C]';

  return (
    <div className="bg-[#F7F5F0] text-[#102825] dark:bg-[#073D37] dark:text-[#E4DDD2] min-h-[75vh] transition-colors duration-300">
      <section className="relative overflow-hidden">
        <StudioBackdrop variant="emerald" />
        <div className="relative z-10 max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.95fr)] gap-8 lg:gap-16 items-end">
            <div className="space-y-4 min-w-0">
              <Reveal immediate>
                <p className="type-kicker text-[#ED6F2C]">
                  Devis B2B &amp; sur mesure
                </p>
              </Reveal>
              <SplitTextReveal
                as="h1"
                immediate
                text="Demander un devis."
                className="type-hero text-[#073D37] dark:text-white max-w-[14ch]"
              />
            </div>
            <Reveal immediate delay={0.1} className="min-w-0">
              <p className="type-intro text-[#102825]/82 dark:text-[#E4DDD2]/85">
                Décrivez votre projet ou validez votre sélection d&apos;articles. Aucune création de compte n&apos;est requise.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="max-w-[1120px] mx-auto px-5 sm:px-8 lg:px-10 pb-20">
        {result ? (
          <div className="bg-white dark:bg-[#052E29] rounded-2xl border border-[#073D37]/12 dark:border-white/15 p-8 sm:p-10 space-y-6 shadow-sm">
            {result.emailSent ? (
              <div className="flex items-start gap-4">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
                <div>
                  <h2 className="font-display font-bold text-2xl text-[#073D37] dark:text-white">
                    Votre demande de devis a bien été transmise
                  </h2>
                  <p className="text-sm text-[#102825]/80 dark:text-[#E4DDD2]/82 mt-2 leading-relaxed">
                    Référence de suivi :{' '}
                    <span className="font-display tabular-nums font-semibold text-[#073D37] dark:text-[#ED6F2C]">
                      {result.reference}
                    </span>
                    . Votre dossier complet a été envoyé par e-mail à{' '}
                    <span className="font-semibold">{result.recipientEmail}</span>.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <AlertCircle className="w-8 h-8 text-[#ED6F2C] shrink-0" />
                  <div>
                    <h2 className="font-display font-bold text-2xl text-[#073D37] dark:text-white">
                      Dossier enregistré ({result.reference}) — Finalisez l&apos;envoi par e-mail
                    </h2>
                    <p className="text-sm text-[#102825]/80 dark:text-[#E4DDD2]/82 mt-2 leading-relaxed">
                      Votre demande a été enregistrée dans notre système d&apos;administration, mais l&apos;envoi automatique SMTP n&apos;est pas encore actif sur le serveur ({result.emailDeliveryNote}). Cliquez ci-dessous pour transmettre immédiatement le message prérempli vers{' '}
                      <span className="font-semibold">{result.recipientEmail}</span> depuis votre messagerie.
                    </p>
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap gap-3">
                  <a
                    href={result.mailtoHref}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#ED6F2C] text-white text-sm font-semibold hover:bg-[#d85f1f] transition-colors"
                  >
                    <Mail className="w-4 h-4" />
                    <span>Envoyer via ma messagerie ({result.recipientEmail})</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      clearSelection();
                      setResult(null);
                    }}
                    className="px-5 py-3 rounded-full border border-[#073D37]/20 dark:border-white/20 text-sm font-medium text-[#073D37] dark:text-white hover:border-[#ED6F2C] cursor-pointer"
                  >
                    Nouvelle demande
                  </button>
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-[#073D37]/10 dark:border-white/10 flex flex-wrap gap-4 text-sm">
              <Link to="/catalogue" className="font-semibold text-[#ED6F2C] hover:underline">
                Retour au catalogue
              </Link>
              <Link
                to="/"
                className="text-[#102825]/70 dark:text-[#E4DDD2]/70 hover:text-[#ED6F2C]"
              >
                Retour à l&apos;accueil
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-8" noValidate>
            {/* Antispam honeypot */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="website-field">Site web</label>
              <input
                id="website-field"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            {error && (
              <div
                className="p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/60 text-red-800 dark:text-red-200 text-sm flex items-start gap-3"
                role="alert"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Coordonnées */}
            <div className="bg-white dark:bg-[#052E29] rounded-2xl border border-[#073D37]/10 dark:border-white/12 p-6 sm:p-8 space-y-6 shadow-sm">
              <h2 className="font-display font-bold text-xl text-[#073D37] dark:text-white border-b border-[#073D37]/10 dark:border-white/10 pb-3">
                1. Vos coordonnées
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="quote-name"
                    className="block text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] mb-1.5"
                  >
                    Nom et prénom *
                  </label>
                  <input
                    id="quote-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ex. : Rakoto Jean"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label
                    htmlFor="quote-company"
                    className="block text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] mb-1.5"
                  >
                    Entreprise ou organisation (facultatif)
                  </label>
                  <input
                    id="quote-company"
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Raison sociale ou association"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label
                    htmlFor="quote-email"
                    className="block text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] mb-1.5"
                  >
                    Adresse e-mail *
                  </label>
                  <input
                    id="quote-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nom@entreprise.mg"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label
                    htmlFor="quote-phone"
                    className="block text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] mb-1.5"
                  >
                    Numéro de téléphone / WhatsApp *
                  </label>
                  <input
                    id="quote-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Ex. : 038 32 664 11"
                    className={inputCls}
                  />
                </div>
              </div>
            </div>

            {/* Produits sélectionnés */}
            <div className="bg-white dark:bg-[#052E29] rounded-2xl border border-[#073D37]/10 dark:border-white/12 p-6 sm:p-8 space-y-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#073D37]/10 dark:border-white/10 pb-3">
                <h2 className="font-display font-bold text-xl text-[#073D37] dark:text-white">
                  2. Produits sélectionnés ({items.length})
                </h2>
                <Link
                  to="/catalogue"
                  className="text-xs font-semibold text-[#ED6F2C] hover:underline"
                >
                  + Ajouter depuis le catalogue
                </Link>
              </div>

              {items.length > 0 ? (
                <div className="divide-y divide-[#073D37]/10 dark:divide-white/10">
                  {items.map((item) => (
                    <div
                      key={`${item.code}-${item.name}`}
                      className="py-3 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-display tabular-nums text-xs font-semibold text-[#ED6F2C]">
                          Réf. {item.code}
                        </span>
                        <p className="font-display font-semibold text-sm text-[#073D37] dark:text-white">
                          {item.name}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="inline-flex items-center border border-[#073D37]/20 dark:border-white/20 rounded-xl bg-[#F7F5F0] dark:bg-[#042521]">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.code, item.name, item.quantity - 1)}
                            className="w-8 h-8 flex items-center justify-center text-[#073D37] dark:text-[#E4DDD2] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                            aria-label="Diminuer la quantité"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={(e) =>
                              updateQuantity(item.code, item.name, Math.max(1, Number(e.target.value) || 1))
                            }
                            className="w-14 h-8 text-center font-display tabular-nums text-xs font-semibold bg-transparent text-[#073D37] dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.code, item.name, item.quantity + 1)}
                            className="w-8 h-8 flex items-center justify-center text-[#073D37] dark:text-[#E4DDD2] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                            aria-label="Augmenter la quantité"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeItem(item.code, item.name)}
                          className="p-2 text-[#102825]/50 dark:text-[#E4DDD2]/50 hover:text-red-500 cursor-pointer"
                          aria-label={`Supprimer ${item.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#102825]/72 dark:text-[#E4DDD2]/72">
                  Aucun article du catalogue n&apos;est encore sélectionné. Vous pouvez ajouter une référence manuellement ci-dessous ou décrire directement votre projet sur mesure.
                </p>
              )}

              {/* Add manual reference */}
              <div className="pt-4 border-t border-[#073D37]/10 dark:border-white/10 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-[#073D37]/75 dark:text-[#E4DDD2]/75 mb-1">
                    Référence (catalogue PDF)
                  </label>
                  <input
                    type="text"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    placeholder="Ex. : 4E-104"
                    className={`${inputCls} text-xs font-display`}
                  />
                </div>
                <div className="sm:col-span-5">
                  <label className="block text-xs font-medium text-[#073D37]/75 dark:text-[#E4DDD2]/75 mb-1">
                    Nom de l&apos;article ou objet souhaité
                  </label>
                  <input
                    type="text"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="Ex. : Coffret cadeau bois gravé"
                    className={`${inputCls} text-xs`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#073D37]/75 dark:text-[#E4DDD2]/75 mb-1">
                    Quantité
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={manualQty}
                    onChange={(e) => setManualQty(Math.max(1, Number(e.target.value) || 1))}
                    className={`${inputCls} text-xs font-display tabular-nums`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddManualLine}
                    className="w-full py-2.5 px-3 rounded-xl bg-[#073D37] dark:bg-[#042521] border border-white/15 text-white text-xs font-semibold hover:bg-[#ED6F2C] transition-colors cursor-pointer"
                  >
                    + Ajouter
                  </button>
                </div>
              </div>
            </div>

            {/* Détails du projet */}
            <div className="bg-white dark:bg-[#052E29] rounded-2xl border border-[#073D37]/10 dark:border-white/12 p-6 sm:p-8 space-y-5 shadow-sm">
              <h2 className="font-display font-bold text-xl text-[#073D37] dark:text-white border-b border-[#073D37]/10 dark:border-white/10 pb-3">
                3. Détails techniques du projet
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="quote-service"
                    className="block text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] mb-1.5"
                  >
                    Service ou catégorie souhaité
                  </label>
                  <select
                    id="quote-service"
                    value={serviceOrCategory}
                    onChange={(e) => setServiceOrCategory(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Sélectionner un service ou une catégorie</option>
                    {serviceOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                    <option value="Projet mixte / Sur mesure">Projet mixte / Sur mesure</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="quote-dimensions"
                    className="block text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] mb-1.5"
                  >
                    Dimensions (si applicables)
                  </label>
                  <input
                    id="quote-dimensions"
                    type="text"
                    value={dimensions}
                    onChange={(e) => setDimensions(e.target.value)}
                    placeholder="Ex. : 30 × 20 × 10 cm, A4, XL..."
                    className={inputCls}
                  />
                </div>

                <div>
                  <label
                    htmlFor="quote-material"
                    className="block text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] mb-1.5"
                  >
                    Matière souhaitée
                  </label>
                  <input
                    id="quote-material"
                    type="text"
                    value={desiredMaterial}
                    onChange={(e) => setDesiredMaterial(e.target.value)}
                    placeholder="Ex. : Bois massif, acrylique, coton, inox, carton rigide..."
                    className={inputCls}
                  />
                </div>

                <div>
                  <label
                    htmlFor="quote-custom"
                    className="block text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] mb-1.5"
                  >
                    Type de personnalisation
                  </label>
                  <input
                    id="quote-custom"
                    type="text"
                    value={customizationType}
                    onChange={(e) => setCustomizationType(e.target.value)}
                    placeholder="Ex. : Gravure laser, UV-DTF, DTF textile, broderie, sublimation..."
                    className={inputCls}
                  />
                </div>

                <div>
                  <label
                    htmlFor="quote-date"
                    className="block text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] mb-1.5"
                  >
                    Date souhaitée
                  </label>
                  <input
                    id="quote-date"
                    type="date"
                    value={desiredDate}
                    onChange={(e) => setDesiredDate(e.target.value)}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label
                    htmlFor="quote-file"
                    className="block text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] mb-1.5"
                  >
                    Joindre un logo, visuel ou document (max. 10 Mo)
                  </label>
                  {data.fileStorageAvailable === false ? (
                    <div className="w-full px-3.5 py-2.5 rounded-xl border border-dashed border-[#073D37]/25 dark:border-white/20 bg-[#F7F5F0] dark:bg-[#042521] text-xs text-[#102825]/75 dark:text-[#E4DDD2]/75">
                      Téléversement temporairement désactivé — envoyez votre demande sans fichier ou transmettez vos visuels à commercial4ever@gmail.com.
                    </div>
                  ) : (
                    <>
                      <label
                        htmlFor="quote-file"
                        className="flex items-center gap-2.5 w-full px-3.5 py-2.5 rounded-xl border border-dashed border-[#073D37]/30 dark:border-white/25 bg-[#F7F5F0] dark:bg-[#042521] text-xs text-[#073D37] dark:text-[#E4DDD2] cursor-pointer hover:border-[#ED6F2C]"
                      >
                        <Upload className="w-4 h-4 text-[#ED6F2C] shrink-0" />
                        <span className="truncate">
                          {attachment ? attachment.name : 'PDF, PNG, JPG, SVG, AI, EPS ou ZIP'}
                        </span>
                      </label>
                      <input
                        id="quote-file"
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp,.pdf,.svg,.ai,.eps,.zip"
                        onChange={(e) => setAttachment(e.target.files?.[0] || null)}
                        className="sr-only"
                      />
                    </>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="quote-desc"
                  className="block text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] mb-1.5"
                >
                  Description du projet
                </label>
                <textarea
                  id="quote-desc"
                  rows={5}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Précisez vos contraintes, usages, couleurs, finitions souhaitées ou questions..."
                  className={inputCls}
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-[#102825]/65 dark:text-[#E4DDD2]/65">
                  Destinataire : commercial4ever@gmail.com · Réponse sous étude technique
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-7 py-3.5 rounded-full bg-[#ED6F2C] text-white text-sm font-semibold hover:bg-[#d85f1f] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting ? 'Envoi en cours...' : 'Envoyer ma demande'}
                </button>
              </div>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
