import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Cpu,
  Droplets,
  Flame,
  Layers,
  Mail,
  MapPin,
  MessageCircle,
  Palette,
  Phone,
  Plus,
  Printer,
  Quote,
  Send,
  Shirt,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  PRODUCTION_POLES,
  SERVICES_LIST,
  type BootstrapData,
  type ProductItem,
} from '../types.ts';
import {
  getPublicProductPriceLabel,
  resolveProductPoleIllustration,
} from '../utils/productPublic.ts';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import { UniqueModelsAlbum } from '../components/UniqueModelsAlbum.tsx';
import { useQuoteSelection } from '../context/QuoteSelectionContext.tsx';
import {
  AnimatedCounter,
  HighlightReveal,
  MagneticWrapper,
  ParallaxVisual,
  Reveal,
  ScrollStoryProgress,
  SplitTextReveal,
  StaggerGrid,
  StaggerItem,
} from '../components/MotionPrimitives.tsx';

interface HomePageProps {
  data: BootstrapData;
  onOpenPdf: () => void;
}

const HERO_EXPERTISES = [
  {
    label: 'Découpe et gravure laser CO₂',
    shortLabel: 'Laser CO₂',
    icon: Sparkles,
    to: '/services#decoupe-gravure-laser',
  },
  {
    label: 'Impression UV-DTF',
    shortLabel: 'UV-DTF',
    icon: Layers,
    to: '/services#impression-uv-dtf',
  },
  {
    label: 'Usinage CNC',
    shortLabel: 'Usinage CNC',
    icon: Cpu,
    to: '/services#usinage-cnc-bois',
  },
  {
    label: 'Impression haute qualité tout format',
    shortLabel: 'Print grand format',
    icon: Printer,
    to: '/services#enseignes-signaletique',
  },
  {
    label: 'DTF textile',
    shortLabel: 'DTF textile',
    icon: Shirt,
    to: '/services#impression-dtf-textile',
  },
  {
    label: 'Sublimation',
    shortLabel: 'Sublimation',
    icon: Droplets,
    to: '/services#sublimation',
  },
];

const PROCESS_TIMELINE = [
  {
    step: '01',
    title: 'Étude & conception',
    detail: 'Comprendre chaque projet, explorer les possibilités et concevoir une solution adaptée.',
  },
  {
    step: '02',
    title: 'Design & personnalisation',
    detail: 'Créer une identité visuelle distinctive ou adapter un objet à l’univers du destinataire.',
  },
  {
    step: '03',
    title: 'Choix des matières',
    detail: 'Associer esthétique, propriétés techniques et contraintes de fabrication.',
  },
  {
    step: '04',
    title: 'Fabrication',
    detail: 'Mettre en œuvre nos techniques : laser CO₂, CNC bois, DTF, UV-DTF, couture, assemblage.',
  },
  {
    step: '05',
    title: 'Finition & réalisation',
    detail: 'Soigner chaque détail pour livrer une création cohérente, durable et fidèle au projet.',
  },
];

const DIFFERENCE_ADVANTAGES = [
  {
    number: '01',
    icon: MapPin,
    title: 'Fabrication locale',
    description:
      'Production maîtrisée à Madagascar dans nos propres ateliers d’Antananarivo, offrant réactivité et autonomie face aux importations standardisées.',
  },
  {
    number: '02',
    icon: Compass,
    title: 'Création & personnalisation',
    description:
      'Nous imaginons des pièces originales à partir de matières premières comme nous valorisons des supports existants par le marquage et la gravure.',
  },
  {
    number: '03',
    icon: Layers,
    title: 'Diversité des matières',
    description:
      'Bois, raphia, tsihy, métal, papier créatif, verre, textile ou acrylique : un atelier pluridisciplinaire pensé pour dialoguer avec chaque support.',
  },
  {
    number: '04',
    icon: Palette,
    title: 'Accompagnement créatif',
    description:
      'De la conception graphique PAO à l’assemblage final, notre studio guide vos choix esthétiques et techniques pour une cohérence durable.',
  },
];

const DEFAULT_TESTIMONIAL_SLOTS = [
  {
    badge: 'Exemple de présentation',
    title: 'Espace témoignage client 01',
    quote:
      'Emplacement prévu pour un avis client authentique sur la fabrication de coffrets d’entreprise ou d’objets sur mesure réalisés à Antananarivo.',
    author: 'À configurer depuis l’édition',
    role: 'Client entreprise · Madagascar',
  },
  {
    badge: 'Exemple de présentation',
    title: 'Espace témoignage client 02',
    quote:
      'Emplacement prévu pour un retour client vérifié concernant nos prestations de découpe laser CO₂, signalétique ou personnalisation textile.',
    author: 'À configurer depuis l’édition',
    role: 'Partenaire institutionnel',
  },
  {
    badge: 'Exemple de présentation',
    title: 'Espace témoignage client 03',
    quote:
      'Emplacement prévu pour partager l’expérience d’un projet événementiel, d’un lancement de marque ou d’une création sur mesure signée 4EVER.',
    author: 'À configurer depuis l’édition',
    role: 'Événementiel & marques',
  },
];

export function HomePage({ data, onOpenPdf }: HomePageProps) {
  const [addedProductId, setAddedProductId] = useState<string | null>(null);
  const { addProduct } = useQuoteSelection();

  // Inline Section F Quote Form (Real POST /api/quotes)
  const [quoteName, setQuoteName] = useState('');
  const [quoteCompany, setQuoteCompany] = useState('');
  const [quoteEmail, setQuoteEmail] = useState('');
  const [quotePhone, setQuotePhone] = useState('');
  const [quoteService, setQuoteService] = useState('');
  const [quoteDesc, setQuoteDesc] = useState('');
  const [quoteHoneypot, setQuoteHoneypot] = useState('');
  const [quoteSubmitting, setQuoteSubmitting] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const [quoteResult, setQuoteResult] = useState<{
    reference: string;
    emailSent: boolean;
    note: string;
    recipientEmail: string;
    mailtoHref: string;
  } | null>(null);

  const publishedProducts = data.products.filter((p) => Boolean(p.published));
  const featuredProducts = publishedProducts.filter((p) => p.featured).slice(0, 3);
  const displayProducts: ProductItem[] =
    featuredProducts.length > 0 ? featuredProducts : publishedProducts.slice(0, 3);

  const customHeroTitle = data.settings.pageContent.heroTitle?.trim();
  const displayHeroTitle =
    !customHeroTitle || customHeroTitle === 'Vos idées prennent forme chez 4EVER.'
      ? 'Objets & Supports Personnalisés'
      : customHeroTitle;

  const customHeroSubtitle = data.settings.pageContent.heroSubtitle?.trim();
  const displayHeroSubtitle =
    !customHeroSubtitle ||
    customHeroSubtitle.includes('Création, personnalisation et fabrication sur mesure')
      ? 'Des créations sur mesure qui donnent vie à vos idées.'
      : customHeroSubtitle;

  const showcaseSlots = [
    {
      title: 'Création & conception sur mesure',
      caption: 'Prototypage atelier, bois local & design produit',
      src:
        data.settings.pageContent.showcaseImages?.[0] ||
        data.settings.pageContent.aboutTeamImageUrl,
      variant: 'hero-atelier' as const,
      to: '/a-propos',
    },
    {
      title: 'Matières nobles & découpe précise',
      caption: 'Laser CO₂, usinage CNC & signalétique architecturale',
      src:
        data.settings.pageContent.showcaseImages?.[1] ||
        data.settings.pageContent.aboutAtelierImageUrl,
      variant: 'pole-matieres-rigides' as const,
      to: '/poles?pole=matieres-rigides',
    },
    {
      title: 'Cadeaux d’entreprise & coffrets',
      caption: 'Goodies personnalisés, marquage UV-DTF & packaging',
      src:
        data.settings.pageContent.showcaseImages?.[2] ||
        data.settings.pageContent.serviceImages?.['packaging-coffrets'],
      variant: 'pole-goodies-objets-personnalises' as const,
      to: '/catalogue',
    },
  ];

  const configuredMetrics = data.settings.pageContent.metrics;
  const metricsItems =
    configuredMetrics && configuredMetrics.length >= 3
      ? configuredMetrics.slice(0, 3).map((m) => ({
          value: m.value,
          prefix: m.prefix || '',
          suffix: m.suffix || '',
          label: m.label,
          padZero: false,
        }))
      : [
          {
            value: 10,
            prefix: '+',
            suffix: 'K',
            label: 'Clients accompagnés',
            padZero: false,
          },
          {
            value: 2,
            prefix: '+',
            suffix: 'K',
            label: 'Commandes professionnelles réalisées',
            padZero: false,
          },
          {
            value: 300,
            prefix: '+',
            suffix: '',
            label: 'Partenaires professionnels fidèles',
            padZero: false,
          },
        ];

  const configuredTestimonials = data.settings.pageContent.testimonials;
  const hasRealTestimonials = Boolean(configuredTestimonials && configuredTestimonials.length > 0);

  const handleQuickAdd = (product: ProductItem) => {
    addProduct(product, 1);
    setAddedProductId(product.id);
    setTimeout(() => {
      setAddedProductId((current) => (current === product.id ? null : current));
    }, 1600);
  };

  const handleInlineQuoteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setQuoteError('');
    if (!quoteName.trim() || !quoteEmail.trim() || !quotePhone.trim()) {
      setQuoteError('Veuillez renseigner votre nom complet, adresse e-mail et téléphone / WhatsApp.');
      return;
    }

    setQuoteSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('fullName', quoteName.trim());
      formData.append('company', quoteCompany.trim());
      formData.append('email', quoteEmail.trim());
      formData.append('phone', quotePhone.trim());
      formData.append('serviceOrCategory', quoteService);
      formData.append('products', '[]');
      formData.append('dimensions', '');
      formData.append('desiredMaterial', '');
      formData.append('customizationType', '');
      formData.append('desiredDate', '');
      formData.append('description', quoteDesc.trim());
      formData.append('website', quoteHoneypot);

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
        setQuoteError(json.error || 'Une erreur est survenue lors de l’envoi de la demande.');
        return;
      }

      const ref = json.reference || 'DEV-4EVER';
      const recipient = json.recipientEmail || 'commercial4ever@gmail.com';
      const subject = `[4EVER Devis ${ref}] ${quoteName.trim()}${quoteCompany.trim() ? ` — ${quoteCompany.trim()}` : ''}`;
      const body = [
        `Référence dossier : ${ref}`,
        `Nom : ${quoteName.trim()}`,
        `Entreprise : ${quoteCompany.trim() || 'Non précisé'}`,
        `E-mail : ${quoteEmail.trim()}`,
        `Téléphone : ${quotePhone.trim()}`,
        `Service : ${quoteService || 'Non précisé'}`,
        '',
        quoteDesc.trim() || 'Demande envoyée depuis la page d’accueil.',
      ].join('\n');

      setQuoteResult({
        reference: ref,
        emailSent: Boolean(json.emailSent),
        note: json.emailDeliveryNote || '',
        recipientEmail: recipient,
        mailtoHref: `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
      });

      if (json.emailSent) {
        setQuoteName('');
        setQuoteCompany('');
        setQuoteEmail('');
        setQuotePhone('');
        setQuoteService('');
        setQuoteDesc('');
      }
    } catch {
      setQuoteError('Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.');
    } finally {
      setQuoteSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F7F5F0] text-[#102825] dark:bg-[#073D37] dark:text-[#E4DDD2] transition-colors duration-300">
      {/* SECTION A — HERO ROVA SUNSET */}
      <section className="relative overflow-hidden rounded-b-[2rem] md:rounded-b-[2.75rem] bg-gradient-to-b from-[#FF5912] via-[#DC380A] to-[#6E1A08] text-white shadow-[0_24px_60px_-20px_rgba(4,28,25,0.42)]">
        {/* Official Sunset Rova Manjakamiadana Artwork */}
        <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
          <img
            src="/assets/aistudio/Palais_Rova_de_Manjakamiadana_au_coucher_du_soleil_b95ab923.png"
            alt="Palais du Rova de Manjakamiadana au coucher du soleil, Antananarivo"
            className="w-full h-full object-cover object-[50%_72%] sm:object-[50%_68%] lg:object-[50%_64%] scale-[1.02]"
            style={{
              maskImage:
                'linear-gradient(to bottom, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.75) 26%, rgba(0,0,0,0.96) 55%, rgba(0,0,0,1) 100%)',
              WebkitMaskImage:
                'linear-gradient(to bottom, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.75) 26%, rgba(0,0,0,0.96) 55%, rgba(0,0,0,1) 100%)',
            }}
          />
          {/* Subtle top & bottom contrast gradients so typography remains crisp */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(235,68,14,0.45) 0%, rgba(185,40,8,0.12) 40%, rgba(35,12,4,0.45) 78%, rgba(16,8,4,0.78) 100%)',
            }}
          />
        </div>

        <div className="relative z-10 max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 pt-24 sm:pt-28 lg:pt-32 pb-8 sm:pb-10 lg:pb-12 flex flex-col justify-between min-h-[600px] sm:min-h-[680px] lg:min-h-[750px]">
          {/* Top Hero Two-Column Editorial Overlay */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-7 space-y-3 min-w-0">
              <Reveal immediate>
                <p className="font-display text-sm sm:text-base font-semibold text-white/95 tracking-wide">
                  Nous créons
                </p>
              </Reveal>

              <SplitTextReveal
                as="h1"
                immediate
                text={displayHeroTitle}
                className="font-display font-extrabold text-[clamp(2.2rem,5.2vw,4.15rem)] leading-[1.03] tracking-[-0.03em] text-white drop-shadow-[0_2px_18px_rgba(65,16,3,0.28)] max-w-[14ch]"
              />
            </div>

            <Reveal
              immediate
              delay={0.08}
              className="lg:col-span-5 lg:pt-6 space-y-4 min-w-0 max-w-md lg:ml-auto"
            >
              <p className="font-display font-bold text-lg sm:text-xl lg:text-[22px] text-white leading-snug drop-shadow-[0_1px_12px_rgba(65,16,3,0.25)]">
                {displayHeroSubtitle}
              </p>
              <p className="text-sm sm:text-[15px] text-white/90 leading-relaxed drop-shadow-[0_1px_10px_rgba(65,16,3,0.25)]">
                Bois, acrylique, textile, goodies, signalétique et impression personnalisée, conçus à Antananarivo par 4EVER Madagascar.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/catalogue"
                  className="font-display group inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#073D37] text-xs sm:text-sm font-bold hover:bg-[#FAF8F5] shadow-md transition-all duration-200 whitespace-nowrap"
                >
                  <span>Explorer le catalogue</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#ED6F2C] transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
                <button
                  type="button"
                  onClick={onOpenPdf}
                  className="font-display inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-black/25 backdrop-blur-sm border border-white/25 text-white text-xs sm:text-sm font-semibold hover:bg-black/40 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#FFD2B8]" />
                  <span>Catalogue PDF 2027</span>
                </button>
              </div>
            </Reveal>
          </div>

          {/* Spacer preserving clear visual window for the Rova Manjakamiadana silhouette */}
          <div className="h-32 sm:h-48 lg:h-56" aria-hidden="true" />

          {/* Bottom Hero 4 Official Poles Strip (# 01 - # 04) */}
          <div className="pt-6 border-t border-white/15 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {PRODUCTION_POLES.map((pole) => (
              <Link
                key={pole.id}
                to={`/poles?pole=${encodeURIComponent(pole.id)}`}
                className="group block rounded-xl px-3 py-2 -mx-3 transition-colors duration-200 hover:bg-black/20"
              >
                <p className="font-display tabular-nums text-xs sm:text-sm font-bold text-[#FF9B64] flex items-center gap-1.5">
                  <span>#</span>
                  <span>{pole.number}</span>
                </p>
                <p className="font-display font-bold text-sm sm:text-base text-white mt-0.5 group-hover:text-[#FFD2B8] transition-colors">
                  {pole.title}
                </p>
                <p className="text-[11px] sm:text-xs text-white/75 truncate mt-0.5">
                  {pole.shortTitle === pole.title
                    ? pole.primaryItems.slice(0, 2).join(' · ')
                    : pole.primaryItems.slice(0, 2).join(' · ')}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION B — NOS EXPERTISES ET TECHNOLOGIES */}
      <section className="relative z-20 max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 mt-6 sm:mt-8">
        <Reveal>
          <div className="rounded-2xl bg-white text-[#102825] dark:bg-[#052E29] dark:text-white px-6 sm:px-8 lg:px-10 py-6 sm:py-7 shadow-[0_20px_50px_-24px_rgba(4,28,25,0.38)] border border-[#073D37]/10 dark:border-white/10">
            <div className="flex flex-col lg:flex-row lg:items-center gap-6 lg:gap-10">
              <div className="shrink-0 lg:max-w-[210px]">
                <p className="font-display font-bold text-sm sm:text-base text-[#073D37] dark:text-white leading-snug">
                  Nos expertises et technologies
                </p>
              </div>

              <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-5">
                {HERO_EXPERTISES.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.label}
                      to={item.to}
                      className="group flex items-center gap-2.5 rounded-xl px-2.5 py-2 -mx-2 transition-all duration-200 hover:bg-[#073D37]/5 dark:hover:bg-white/8"
                      title={item.label}
                    >
                      <span className="w-8 h-8 rounded-lg bg-[#ED6F2C]/12 text-[#ED6F2C] inline-flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                        <Icon className="w-4 h-4" strokeWidth={1.8} />
                      </span>
                      <span className="font-display text-xs sm:text-[13px] font-semibold text-[#102825] dark:text-[#E4DDD2] group-hover:text-[#ED6F2C] transition-colors leading-tight">
                        {item.shortLabel}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* SECTION C — L'UNIVERS 4EVER / CE QUE NOUS FAISONS */}
      <section className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 py-16 sm:py-20 lg:py-24 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-end">
          <div className="lg:col-span-6 space-y-3 min-w-0">
            <Reveal>
              <p className="type-kicker text-[#ED6F2C]">
                Ce que nous faisons · <HighlightReveal>L&apos;univers 4EVER</HighlightReveal>
              </p>
            </Reveal>
            <SplitTextReveal
              as="h2"
              text="Des idées qui prennent forme avec impact"
              className="type-h2 text-[#073D37] dark:text-white max-w-[16ch]"
            />
          </div>

          <Reveal delay={0.1} className="lg:col-span-6 space-y-5 min-w-0">
            <p className="type-intro text-[#102825]/85 dark:text-[#E4DDD2]/90 leading-relaxed">
              4EVER imagine, personnalise et fabrique des objets, cadeaux d&apos;entreprise, supports de communication et pièces décoratives pour les marques, les événements et les particuliers.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="font-display text-xs font-semibold tracking-[0.06em] text-[#073D37]/75 dark:text-[#E4DDD2]/75">
                Création · Personnalisation · Fabrication
              </p>
              <MagneticWrapper>
                <Link
                  to="/services"
                  className="font-display group inline-flex items-center gap-2.5 pl-5 pr-1.5 py-1.5 rounded-full bg-[#ED6F2C] text-white text-xs sm:text-sm font-bold hover:bg-[#d85f1f] transition-all duration-200 whitespace-nowrap shadow-sm"
                >
                  <span>Voir nos services</span>
                  <span className="w-7 h-7 rounded-full bg-white text-[#ED6F2C] inline-flex items-center justify-center transition-transform duration-200 group-hover:translate-x-1">
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              </MagneticWrapper>
            </div>
          </Reveal>
        </div>

        {/* 3 Visual Showcase Slots with subtle parallax and hover zoom */}
        <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {showcaseSlots.map((slot) => (
            <StaggerItem key={slot.title} className="min-w-0">
              <Link
                to={slot.to}
                className="group block rounded-3xl overflow-hidden bg-white dark:bg-[#052E29] border border-[#073D37]/10 dark:border-white/10 shadow-[0_18px_45px_-26px_rgba(4,28,25,0.35)] hover:-translate-y-1.5 hover:border-[#ED6F2C]/50 hover:shadow-[0_26px_56px_-24px_rgba(4,28,25,0.5)] transition-all duration-300 ease-out"
              >
                <ParallaxVisual offset={7} className="overflow-hidden">
                  <ImageWithFallback
                    src={slot.src}
                    editorialVariant={slot.variant}
                    alt={slot.title}
                    aspectClass="aspect-[4/3]"
                    imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                  />
                </ParallaxVisual>
                <div className="p-5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-base text-[#073D37] dark:text-white group-hover:text-[#ED6F2C] transition-colors truncate">
                      {slot.title}
                    </h3>
                    <p className="text-xs text-[#102825]/70 dark:text-[#E4DDD2]/72 truncate mt-0.5">
                      {slot.caption}
                    </p>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-[#073D37]/8 dark:bg-white/10 text-[#073D37] dark:text-white group-hover:bg-[#ED6F2C] group-hover:text-white inline-flex items-center justify-center shrink-0 transition-all duration-200 group-hover:translate-x-0.5">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </Link>
            </StaggerItem>
          ))}
        </StaggerGrid>
      </section>

      {/* SECTION D — NOUVEL ALBUM HORIZONTAL « NOS MODÈLES UNIQUES » */}
      <UniqueModelsAlbum
        realisations={data.realisations}
        products={data.products}
        categories={data.categories}
        poles={data.poles}
        settings={data.settings}
      />

      {/* SECTION D2 — POURQUOI CHOISIR 4EVER & PROCESSUS 5 ÉTAPES */}
      <section className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 py-16 sm:py-20 lg:py-24 space-y-20">
        {/* Pourquoi choisir 4EVER */}
        <div className="space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-end">
            <div className="lg:col-span-6 space-y-3 min-w-0">
              <Reveal>
                <p className="type-kicker text-[#ED6F2C]">
                  Notre différence
                </p>
              </Reveal>
              <SplitTextReveal
                as="h2"
                text="Pourquoi choisir 4EVER ?"
                className="type-h2 text-[#073D37] dark:text-white max-w-[14ch]"
              />
            </div>

            <Reveal delay={0.1} className="lg:col-span-6 space-y-4 min-w-0">
              <p className="font-display font-bold text-lg sm:text-xl text-[#073D37] dark:text-white">
                Plus qu’un atelier, un partenaire créatif.
              </p>
              <p className="type-intro text-[#102825]/82 dark:text-[#E4DDD2]/85">
                Nous réunissons création, personnalisation et fabrication pour donner vie à vos projets, de l&apos;idée initiale à la réalisation finale.
              </p>
              <a
                href="#modeles-uniques"
                className="font-display group inline-flex items-center gap-2 text-sm font-bold text-[#ED6F2C] hover:underline"
              >
                <span>Découvrir nos modèles uniques</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </a>
            </Reveal>
          </div>

          <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {DIFFERENCE_ADVANTAGES.map((item) => {
              const Icon = item.icon;
              return (
                <StaggerItem key={item.title} className="min-w-0">
                  <div className="group h-full rounded-3xl bg-white dark:bg-[#052E29] border border-[#073D37]/10 dark:border-white/10 p-6 sm:p-8 space-y-3 hover:-translate-y-1 hover:border-[#ED6F2C]/45 hover:shadow-[0_22px_48px_-26px_rgba(4,28,25,0.45)] transition-all duration-300 ease-out">
                    <div className="flex items-center justify-between">
                      <span className="font-display tabular-nums text-xs font-bold tracking-[0.16em] text-[#ED6F2C]">
                        {item.number}
                      </span>
                      <span className="w-10 h-10 rounded-xl bg-[#ED6F2C]/12 text-[#ED6F2C] inline-flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
                        <Icon className="w-5 h-5" strokeWidth={1.7} />
                      </span>
                    </div>
                    <h3 className="type-h3 text-[#073D37] dark:text-white group-hover:text-[#ED6F2C] transition-colors">
                      {item.title}
                    </h3>
                    <p className="type-body text-[#102825]/78 dark:text-[#E4DDD2]/80">
                      {item.description}
                    </p>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerGrid>
        </div>

        {/* 5-step process */}
        <div className="space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-6 space-y-3">
              <Reveal>
                <p className="type-kicker text-[#ED6F2C]">
                  Notre méthode d&apos;atelier
                </p>
              </Reveal>
              <SplitTextReveal
                as="h2"
                text="De l’idée à la matière."
                className="type-h2 text-[#073D37] dark:text-white"
              />
            </div>
            <Reveal delay={0.08} className="lg:col-span-6">
              <p className="type-intro text-[#102825]/82 dark:text-[#E4DDD2]/85">
                Un processus structuré en cinq étapes pour garantir justesse créative, qualité matière et finitions durables.
              </p>
            </Reveal>
          </div>

          <div className="hidden lg:block">
            <ScrollStoryProgress orientation="horizontal" tone="dark" />
          </div>

          <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 items-stretch">
            {PROCESS_TIMELINE.map((item) => (
              <StaggerItem key={item.step} className="min-w-0">
                <div className="group h-full rounded-3xl bg-white dark:bg-[#052E29] border border-[#073D37]/10 dark:border-white/10 p-5 sm:p-6 space-y-2.5 hover:-translate-y-1 hover:border-[#ED6F2C]/40 hover:shadow-[0_18px_40px_-24px_rgba(4,28,25,0.4)] transition-all duration-300 ease-out">
                  <span className="font-display tabular-nums block text-2xl font-extrabold text-[#ED6F2C]">
                    {item.step}
                  </span>
                  <h3 className="font-display font-bold text-base text-[#073D37] dark:text-white leading-snug group-hover:text-[#ED6F2C] transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#102825]/76 dark:text-[#E4DDD2]/78 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>

        {/* Featured Catalogue 2027 Selection (real published products only) */}
        {displayProducts.length > 0 && (
          <div className="space-y-8">
            <Reveal>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="type-kicker text-[#ED6F2C]">Catalogue interactif 2027</p>
                  <h2 className="type-h2 text-[#073D37] dark:text-white mt-1">
                    Sélection du Catalogue
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onOpenPdf}
                    className="font-display inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#073D37]/20 dark:border-white/20 text-xs sm:text-sm font-semibold text-[#073D37] dark:text-[#E4DDD2] hover:border-[#ED6F2C] hover:text-[#ED6F2C] transition-colors cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4 text-[#ED6F2C]" />
                    <span>PDF 2027</span>
                  </button>
                  <Link
                    to="/catalogue"
                    className="font-display group inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#ED6F2C] text-white text-xs sm:text-sm font-bold hover:bg-[#d85f1f] transition-colors"
                  >
                    <span>Ouvrir tout le catalogue</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                </div>
              </div>
            </Reveal>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {displayProducts.map((product) => (
                <article
                  key={product.id}
                  className="group bg-white dark:bg-[#052E29] rounded-3xl border border-[#073D37]/10 dark:border-white/10 overflow-hidden flex flex-col hover:-translate-y-1.5 hover:border-[#ED6F2C]/45 hover:shadow-[0_22px_50px_-24px_rgba(4,28,25,0.45)] transition-all duration-300 ease-out shadow-sm"
                >
                  <Link to={`/catalogue/${product.id}`} className="overflow-hidden block">
                    <ImageWithFallback
                      key={`${product.id}-${product.imageUrl || 'illus'}`}
                      src={product.imageUrl}
                      editorialVariant={resolveProductPoleIllustration(
                        product.category,
                        data.categories,
                        data.poles,
                      )}
                      alt={product.name}
                      imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    />
                  </Link>
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="font-display tabular-nums text-xs text-[#ED6F2C] font-semibold">
                        Réf. {product.code} · {product.category}
                      </p>
                      <Link to={`/catalogue/${product.id}`}>
                        <h3 className="font-display font-bold text-base text-[#073D37] dark:text-white mt-1 hover:text-[#ED6F2C] transition-colors duration-200">
                          {product.name}
                        </h3>
                      </Link>
                    </div>
                    <div className="mt-4 pt-3 border-t border-[#073D37]/10 dark:border-white/10 flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#102825] dark:text-[#E4DDD2]">
                        {getPublicProductPriceLabel(product)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQuickAdd(product)}
                        className="font-display inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#ED6F2C] text-white text-xs font-semibold hover:bg-[#d85f1f] transition-colors duration-200 cursor-pointer"
                      >
                        {addedProductId === product.id ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                            <span>Ajouté</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>Ajouter</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* SECTION E — TÉMOIGNAGES (Strictly No Fabricated Reviews) */}
      <section className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-20 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3">
            <Reveal>
              <p className="type-kicker text-[#ED6F2C]">
                Confiance &amp; accompagnement
              </p>
            </Reveal>
            <SplitTextReveal
              as="h2"
              text="Retours & témoignages."
              className="type-h2 text-[#073D37] dark:text-white"
            />
          </div>
          {!hasRealTestimonials && (
            <p className="text-xs text-[#102825]/65 dark:text-[#E4DDD2]/65 max-w-md">
              Aucun avis fictif n&apos;est affiché comme authentique : les emplacements ci-dessous illustrent la présentation éditoriale en attente des témoignages vérifiés.
            </p>
          )}
        </div>

        <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {hasRealTestimonials
            ? configuredTestimonials!.slice(0, 3).map((t, idx) => (
                <StaggerItem key={idx} className="min-w-0">
                  <article className="h-full rounded-3xl bg-white dark:bg-[#052E29] border border-[#073D37]/10 dark:border-white/10 p-6 sm:p-7 flex flex-col justify-between space-y-5 shadow-sm hover:-translate-y-1 hover:border-[#ED6F2C]/35 hover:shadow-[0_20px_44px_-24px_rgba(4,28,25,0.4)] transition-all duration-300 ease-out">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1 text-[#ED6F2C]" aria-label="5 étoiles">
                          {Array.from({ length: 5 }).map((_, s) => (
                            <Star key={s} className="w-4 h-4 fill-current" />
                          ))}
                        </div>
                        <Quote className="w-5 h-5 text-[#ED6F2C]/40" />
                      </div>
                      <p className="text-sm text-[#102825]/85 dark:text-[#E4DDD2]/88 leading-relaxed">
                        « {t.quote} »
                      </p>
                    </div>
                    <div className="pt-4 border-t border-[#073D37]/10 dark:border-white/10">
                      <p className="font-display font-bold text-sm text-[#073D37] dark:text-white">
                        {t.author}
                      </p>
                      <p className="text-xs text-[#102825]/65 dark:text-[#E4DDD2]/65 mt-0.5">
                        {t.role}
                        {t.company ? ` · ${t.company}` : ''}
                      </p>
                    </div>
                  </article>
                </StaggerItem>
              ))
            : DEFAULT_TESTIMONIAL_SLOTS.map((slot) => (
                <StaggerItem key={slot.title} className="min-w-0">
                  <article className="h-full rounded-3xl bg-white dark:bg-[#052E29] border border-dashed border-[#073D37]/20 dark:border-white/16 p-6 sm:p-7 flex flex-col justify-between space-y-5 hover:-translate-y-1 transition-transform duration-300 ease-out">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-[10px] font-bold uppercase tracking-[0.14em] px-2.5 py-1 rounded-md bg-[#ED6F2C]/12 text-[#ED6F2C]">
                          {slot.badge}
                        </span>
                        <div className="flex items-center gap-0.5 text-[#ED6F2C]/45" aria-hidden="true">
                          {Array.from({ length: 5 }).map((_, s) => (
                            <Star key={s} className="w-3.5 h-3.5 fill-current" />
                          ))}
                        </div>
                      </div>
                      <h3 className="font-display font-bold text-base text-[#073D37] dark:text-white">
                        {slot.title}
                      </h3>
                      <p className="text-sm text-[#102825]/72 dark:text-[#E4DDD2]/74 leading-relaxed">
                        {slot.quote}
                      </p>
                    </div>
                    <div className="pt-4 border-t border-[#073D37]/10 dark:border-white/10">
                      <p className="font-display font-semibold text-xs text-[#073D37] dark:text-[#E4DDD2]">
                        {slot.author}
                      </p>
                      <p className="text-[11px] text-[#102825]/60 dark:text-[#E4DDD2]/60 mt-0.5">
                        {slot.role}
                      </p>
                    </div>
                  </article>
                </StaggerItem>
              ))}
        </StaggerGrid>
      </section>

      {/* SECTION F — "UN PROJET EN TÊTE ? PARLONS-EN." + REAL FORM + ANIMATED VERIFIED METRICS */}
      <section className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 pt-10 pb-20 sm:pb-24">
        <div className="rounded-3xl bg-white dark:bg-[#052E29] border border-[#073D37]/10 dark:border-white/10 p-6 sm:p-10 lg:p-14 shadow-[0_24px_65px_-28px_rgba(4,28,25,0.38)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            {/* Left Info + Animated Real Metrics */}
            <div className="lg:col-span-5 space-y-7 min-w-0">
              <div className="space-y-4">
                <Reveal>
                  <p className="type-kicker text-[#ED6F2C] inline-flex items-center gap-2">
                    <Flame className="w-3.5 h-3.5" />
                    <span>Votre projet sur mesure</span>
                  </p>
                </Reveal>
                <SplitTextReveal
                  as="h2"
                  text={"Un projet en tête ?\nParlons-en."}
                  className="type-h2 text-[#073D37] dark:text-white"
                />
                <Reveal delay={0.08}>
                  <p className="type-body text-[#102825]/80 dark:text-[#E4DDD2]/82 leading-relaxed">
                    Transmettez-nous vos idées, quantités, matières souhaitées ou besoins événementiels. Notre équipe commerciale étudie votre demande rapidement depuis notre atelier d&apos;Antananarivo.
                  </p>
                </Reveal>
              </div>

              {/* Direct Coordinates */}
              <div className="space-y-3 text-sm text-[#102825]/85 dark:text-[#E4DDD2]/88">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#ED6F2C] shrink-0 mt-1" />
                  <span>Showroom 4EVER — Ampandrana, Antananarivo</span>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-[#ED6F2C] shrink-0" />
                  <a
                    href="tel:+261383266411"
                    className="tabular-nums font-medium hover:text-[#ED6F2C] transition-colors"
                  >
                    038 32 664 11
                  </a>
                </div>
                <div className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-[#ED6F2C] shrink-0" />
                  <a
                    href="mailto:commercial4ever@gmail.com"
                    className="hover:text-[#ED6F2C] break-all transition-colors"
                  >
                    commercial4ever@gmail.com
                  </a>
                </div>
              </div>

              {/* 3 Animated Verified Key Metrics */}
              <div className="pt-6 border-t border-[#073D37]/10 dark:border-white/12 grid grid-cols-3 gap-4">
                {metricsItems.map((metric) => (
                  <div key={metric.label} className="min-w-0">
                    <p className="font-display font-extrabold text-2xl sm:text-3xl text-[#ED6F2C]">
                      <AnimatedCounter
                        value={metric.value}
                        prefix={metric.prefix}
                        suffix={metric.suffix}
                        padZero={metric.padZero}
                      />
                    </p>
                    <p className="text-[11px] sm:text-xs text-[#102825]/70 dark:text-[#E4DDD2]/72 mt-1 leading-snug">
                      {metric.label}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-3">
                <a
                  href="https://wa.me/261383266411"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-display inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#073D37]/20 dark:border-white/20 text-[#073D37] dark:text-white text-xs font-semibold hover:border-[#ED6F2C] hover:text-[#ED6F2C] transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-[#ED6F2C]" />
                  <span>WhatsApp · 038 32 664 11</span>
                </a>
                <Link
                  to="/devis"
                  className="font-display group inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold text-[#ED6F2C] hover:underline"
                >
                  <span>Formulaire détaillé avec sélection</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              </div>
            </div>

            {/* Right Column — Real Quote Form connected to /api/quotes */}
            <div className="lg:col-span-7 min-w-0">
              {quoteResult ? (
                <div className="rounded-2xl bg-[#F7F5F0] dark:bg-[#042521] border border-[#073D37]/12 dark:border-white/12 p-6 sm:p-8 space-y-4">
                  <div className="flex items-start gap-3.5">
                    {quoteResult.emailSent ? (
                      <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-6 h-6 text-[#ED6F2C] shrink-0 mt-0.5" />
                    )}
                    <div>
                      <h3 className="font-display font-bold text-lg text-[#073D37] dark:text-white">
                        {quoteResult.emailSent
                          ? `Demande transmise (${quoteResult.reference})`
                          : `Dossier enregistré (${quoteResult.reference})`}
                      </h3>
                      <p className="text-sm text-[#102825]/80 dark:text-[#E4DDD2]/82 mt-1.5 leading-relaxed">
                        {quoteResult.emailSent
                          ? `Votre demande a bien été transmise à ${quoteResult.recipientEmail}. Notre équipe atelier vous répondra rapidement.`
                          : `Votre demande est enregistrée dans notre administration (${quoteResult.note}). Vous pouvez aussi l'ouvrir dans votre messagerie ci-dessous.`}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3 pt-2">
                    {!quoteResult.emailSent && (
                      <a
                        href={quoteResult.mailtoHref}
                        className="font-display inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#ED6F2C] text-white text-xs sm:text-sm font-semibold hover:bg-[#d85f1f]"
                      >
                        <Mail className="w-4 h-4" />
                        <span>Envoyer par e-mail</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setQuoteResult(null)}
                      className="font-display px-4 py-2.5 rounded-full border border-[#073D37]/20 dark:border-white/20 text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] hover:border-[#ED6F2C] cursor-pointer"
                    >
                      Nouvelle demande
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleInlineQuoteSubmit}
                  className="rounded-2xl bg-[#F7F5F0] dark:bg-[#042521] border border-[#073D37]/10 dark:border-white/10 p-6 sm:p-8 space-y-4"
                  noValidate
                >
                  <div className="hidden" aria-hidden="true">
                    <input
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={quoteHoneypot}
                      onChange={(e) => setQuoteHoneypot(e.target.value)}
                    />
                  </div>

                  {quoteError && (
                    <div
                      className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/60 text-red-800 dark:text-red-200 text-xs flex items-start gap-2.5"
                      role="alert"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{quoteError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="home-quote-name"
                        className="block text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] mb-1.5"
                      >
                        Nom et prénom *
                      </label>
                      <input
                        id="home-quote-name"
                        type="text"
                        required
                        value={quoteName}
                        onChange={(e) => setQuoteName(e.target.value)}
                        placeholder="Votre nom complet"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#073D37]/15 dark:border-white/15 bg-white dark:bg-[#052E29] text-sm text-[#102825] dark:text-white placeholder:text-[#102825]/40 dark:placeholder:text-[#E4DDD2]/40 focus:outline-none focus:border-[#ED6F2C]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="home-quote-company"
                        className="block text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] mb-1.5"
                      >
                        Entreprise / Organisation
                      </label>
                      <input
                        id="home-quote-company"
                        type="text"
                        value={quoteCompany}
                        onChange={(e) => setQuoteCompany(e.target.value)}
                        placeholder="Facultatif"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#073D37]/15 dark:border-white/15 bg-white dark:bg-[#052E29] text-sm text-[#102825] dark:text-white placeholder:text-[#102825]/40 dark:placeholder:text-[#E4DDD2]/40 focus:outline-none focus:border-[#ED6F2C]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="home-quote-email"
                        className="block text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] mb-1.5"
                      >
                        Adresse e-mail *
                      </label>
                      <input
                        id="home-quote-email"
                        type="email"
                        required
                        value={quoteEmail}
                        onChange={(e) => setQuoteEmail(e.target.value)}
                        placeholder="nom@entreprise.mg"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#073D37]/15 dark:border-white/15 bg-white dark:bg-[#052E29] text-sm text-[#102825] dark:text-white placeholder:text-[#102825]/40 dark:placeholder:text-[#E4DDD2]/40 focus:outline-none focus:border-[#ED6F2C]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="home-quote-phone"
                        className="block text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] mb-1.5"
                      >
                        Téléphone / WhatsApp *
                      </label>
                      <input
                        id="home-quote-phone"
                        type="tel"
                        required
                        value={quotePhone}
                        onChange={(e) => setQuotePhone(e.target.value)}
                        placeholder="Ex. : 038 32 664 11"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#073D37]/15 dark:border-white/15 bg-white dark:bg-[#052E29] text-sm text-[#102825] dark:text-white placeholder:text-[#102825]/40 dark:placeholder:text-[#E4DDD2]/40 focus:outline-none focus:border-[#ED6F2C]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="home-quote-service"
                      className="block text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] mb-1.5"
                    >
                      Pôle ou technique souhaitée
                    </label>
                    <select
                      id="home-quote-service"
                      value={quoteService}
                      onChange={(e) => setQuoteService(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#073D37]/15 dark:border-white/15 bg-white dark:bg-[#052E29] text-sm text-[#102825] dark:text-white focus:outline-none focus:border-[#ED6F2C]"
                    >
                      <option value="">Sélectionner un pôle ou une technique</option>
                      {PRODUCTION_POLES.map((p) => (
                        <option key={p.id} value={p.title}>
                          Pôle {p.number} — {p.title}
                        </option>
                      ))}
                      {SERVICES_LIST.map((s) => (
                        <option key={s.id} value={s.title}>
                          {s.number}. {s.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="home-quote-desc"
                      className="block text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] mb-1.5"
                    >
                      Description du projet
                    </label>
                    <textarea
                      id="home-quote-desc"
                      rows={4}
                      value={quoteDesc}
                      onChange={(e) => setQuoteDesc(e.target.value)}
                      placeholder="Précisez vos supports, quantités estimées, dimensions ou délais..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#073D37]/15 dark:border-white/15 bg-white dark:bg-[#052E29] text-sm text-[#102825] dark:text-white placeholder:text-[#102825]/40 dark:placeholder:text-[#E4DDD2]/40 focus:outline-none focus:border-[#ED6F2C]"
                    />
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <p className="text-[11px] text-[#102825]/65 dark:text-[#E4DDD2]/65">
                      Réponse atelier rapide · commercial4ever@gmail.com
                    </p>
                    <button
                      type="submit"
                      disabled={quoteSubmitting}
                      className="font-display group inline-flex items-center justify-center gap-2.5 pl-6 pr-2 py-2 rounded-full bg-[#ED6F2C] text-white text-sm font-bold hover:bg-[#d85f1f] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>{quoteSubmitting ? 'Envoi en cours...' : 'Envoyer la demande'}</span>
                      <span className="w-8 h-8 rounded-full bg-white text-[#ED6F2C] inline-flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
                        <Send className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
