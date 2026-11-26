import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Compass, Layers } from 'lucide-react';
import { PRODUCTION_POLES, type PoleConfigItem, type SiteSettings } from '../types.ts';
import { POLE_ILLUSTRATIONS } from '../data/visuals.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';
import {
  MagneticWrapper,
  MaskReveal,
  PoleCardReveal,
  Reveal,
  SplitTextReveal,
  TiltCard,
} from './MotionPrimitives.tsx';

interface PolesSectionProps {
  settings: SiteSettings;
  poles?: PoleConfigItem[];
  mode?: 'home' | 'page';
  initialPoleId?: string;
}

const EASE_OUT_AGENCY: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function PolesSection({
  settings,
  poles,
  mode = 'home',
  initialPoleId,
}: PolesSectionProps) {
  const mergedPoles = useMemo(() => {
    return PRODUCTION_POLES.map((base) => {
      const configured = poles?.find((p) => p.id === base.id);
      if (!configured) return base;
      return {
        ...base,
        number: configured.number || base.number,
        shortTitle: configured.shortTitle || base.shortTitle,
        title: configured.title || base.title,
        tagline: configured.tagline || base.tagline,
        description: configured.description || base.description,
        primarySectionLabel: configured.primarySectionLabel || base.primarySectionLabel,
        primaryItems:
          configured.primaryItems && configured.primaryItems.length > 0
            ? configured.primaryItems
            : base.primaryItems,
        secondarySectionLabel: configured.secondarySectionLabel || base.secondarySectionLabel,
        secondaryItems:
          configured.secondaryItems && configured.secondaryItems.length > 0
            ? configured.secondaryItems
            : base.secondaryItems,
        applications:
          configured.applications && configured.applications.length > 0
            ? configured.applications
            : base.applications,
        configuredImageUrl: configured.imageUrl || '',
      };
    });
  }, [poles]);

  const initialIndex = initialPoleId
    ? Math.max(
        0,
        mergedPoles.findIndex((p) => p.id === initialPoleId),
      )
    : 0;

  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const shouldReduceMotion = useReducedMotion();
  const activePole = mergedPoles[activeIndex] || mergedPoles[0];

  const getCustomPolePhoto = (
    pole: (typeof mergedPoles)[number] & { configuredImageUrl?: string },
  ) => {
    if (pole.configuredImageUrl && pole.configuredImageUrl.trim().length > 0) {
      return pole.configuredImageUrl;
    }
    const customUrl = settings.pageContent.serviceImages?.[pole.adminImageKey];
    return customUrl && customUrl.trim().length > 0 ? customUrl : undefined;
  };

  return (
    <section id="nos-poles" className="relative overflow-hidden">
      <div className="relative z-10 max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-20 space-y-12">
        {/* Editorial Header */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.95fr)] gap-8 lg:gap-16 items-end">
          <div className="space-y-3 min-w-0">
            <Reveal direction="up">
              <p className="type-kicker text-[#ED6F2C]">
                NOS PÔLES — 4EVER MODERN HANDCRAFT
              </p>
            </Reveal>
            <SplitTextReveal
              as="h2"
              text="Architecture de production."
              className="type-h2 text-[#073D37] dark:text-white max-w-[16ch]"
            />
          </div>

          <Reveal delay={0.1} className="space-y-5 min-w-0">
            <p className="type-intro text-[#102825]/82 dark:text-[#E4DDD2]/85">
              Quatre pôles complémentaires pour créer, personnaliser et fabriquer sur mesure.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              {mode === 'home' ? (
                <MagneticWrapper>
                  <Link
                    to="/poles"
                    className="font-display group inline-flex items-center gap-2.5 pl-5 pr-1.5 py-1.5 rounded-full bg-[#ED6F2C] text-white text-xs sm:text-sm font-bold hover:bg-[#d85f1f] transition-all duration-200 whitespace-nowrap shadow-sm"
                  >
                    <span>Explorer tous les pôles</span>
                    <span className="w-7 h-7 rounded-full bg-white text-[#ED6F2C] inline-flex items-center justify-center transition-transform duration-200 group-hover:translate-x-1">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </Link>
                </MagneticWrapper>
              ) : (
                <MagneticWrapper>
                  <Link
                    to="/catalogue"
                    className="font-display group inline-flex items-center gap-2.5 pl-5 pr-1.5 py-1.5 rounded-full bg-[#ED6F2C] text-white text-xs sm:text-sm font-bold hover:bg-[#d85f1f] transition-all duration-200 whitespace-nowrap shadow-sm"
                  >
                    <span>Découvrir tout le catalogue</span>
                    <span className="w-7 h-7 rounded-full bg-white text-[#ED6F2C] inline-flex items-center justify-center transition-transform duration-200 group-hover:translate-x-1">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </Link>
                </MagneticWrapper>
              )}
              <Link
                to="/services"
                className="font-display text-xs sm:text-sm font-semibold text-[#073D37] dark:text-[#E4DDD2] hover:text-[#ED6F2C] underline underline-offset-4 transition-colors duration-200 whitespace-nowrap"
              >
                Voir nos 12 techniques &amp; services
              </Link>
            </div>
          </Reveal>
        </div>

        {/* Interactive Pole Selector & Showcase Block */}
        <Reveal>
          <div className="bg-white dark:bg-[#052E29] rounded-3xl overflow-hidden border border-[#073D37]/12 dark:border-white/12 shadow-[0_24px_60px_-28px_rgba(4,28,25,0.42)]">
            {/* Editorial Selector Strip */}
            <div
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-b border-[#073D37]/10 dark:border-white/10"
              role="tablist"
              aria-label="Sélection des quatre pôles 4EVER"
            >
              {mergedPoles.map((pole, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={pole.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveIndex(idx)}
                    className={`font-display relative text-left px-6 py-5 border-b sm:border-b-0 sm:border-r last:border-r-0 border-[#073D37]/10 dark:border-white/10 transition-colors duration-200 cursor-pointer min-w-0 ${
                      isActive
                        ? 'bg-[#073D37] text-white dark:bg-[#073D37] dark:text-white'
                        : 'bg-[#F7F5F0]/70 text-[#102825]/75 hover:bg-[#EFEBE2] dark:bg-[#042521] dark:text-[#E4DDD2]/72 dark:hover:bg-[#063530] dark:hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`tabular-nums text-xs font-bold tracking-[0.16em] ${
                          isActive
                            ? 'text-[#ED6F2C]'
                            : 'text-[#102825]/55 dark:text-[#E4DDD2]/55'
                        }`}
                      >
                        {pole.number}
                      </span>
                      <span
                        className={`h-0.5 w-6 transition-colors duration-200 ${
                          isActive
                            ? 'bg-[#ED6F2C]'
                            : 'bg-[#073D37]/15 dark:bg-white/15'
                        }`}
                      />
                    </div>
                    <p className="font-display font-bold text-sm sm:text-base mt-1.5 truncate">
                      {pole.title}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Active Pole Detail Split */}
            <AnimatePresence mode="wait">
              <motion.div
                key={activePole.id}
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.3, ease: EASE_OUT_AGENCY }}
                className="p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
              >
                {/* Illustration or Custom Photo Frame */}
                <div className="lg:col-span-5 min-w-0 space-y-4">
                  <div className="group rounded-2xl overflow-hidden border border-[#073D37]/12 dark:border-white/12 bg-[#F7F5F0] dark:bg-[#042521]">
                    <ImageWithFallback
                      src={getCustomPolePhoto(activePole)}
                      editorialVariant={POLE_ILLUSTRATIONS[activePole.adminImageKey]}
                      alt={`Pôle ${activePole.number} — ${activePole.title}`}
                      imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.035]"
                    />
                  </div>

                  <div className="pt-3 border-t border-[#073D37]/10 dark:border-white/10 flex items-center justify-between gap-4 text-xs">
                    <span className="text-[#102825]/68 dark:text-[#E4DDD2]/70">
                      Techniques d&apos;atelier transversales
                    </span>
                    <Link
                      to={`/services#${activePole.serviceHashes[0]}`}
                      className="font-display font-bold text-[#073D37] dark:text-[#E4DDD2] hover:text-[#ED6F2C] whitespace-nowrap transition-colors duration-200"
                    >
                      Voir les services →
                    </Link>
                  </div>
                </div>

                {/* Editorial Details */}
                <div className="lg:col-span-7 min-w-0 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs font-display font-bold">
                      <span className="tabular-nums text-[#ED6F2C] tracking-[0.16em]">
                        {activePole.number}
                      </span>
                      <span aria-hidden="true" className="text-[#073D37]/30 dark:text-white/30">
                        /
                      </span>
                      <span className="uppercase tracking-[0.14em] text-[#102825]/65 dark:text-[#E4DDD2]/70">
                        {activePole.tagline}
                      </span>
                    </div>

                    <h3 className="type-h3 text-[#073D37] dark:text-white">
                      {activePole.title}
                    </h3>

                    <p className="type-body text-[#102825]/80 dark:text-[#E4DDD2]/82 max-w-2xl">
                      {activePole.description}
                    </p>

                    <div
                      className={`pt-5 border-t border-[#073D37]/10 dark:border-white/10 grid grid-cols-1 ${
                        activePole.secondaryItems ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                      } gap-6`}
                    >
                      <div className="min-w-0">
                        <h4 className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-[#ED6F2C] mb-2.5">
                          {activePole.primarySectionLabel}
                        </h4>
                        <ul className="space-y-1.5 text-sm text-[#102825]/80 dark:text-[#E4DDD2]/82">
                          {activePole.primaryItems.map((item) => (
                            <li key={item} className="flex items-start gap-2">
                              <span className="text-[#ED6F2C] font-bold">·</span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {activePole.secondaryItems && activePole.secondarySectionLabel && (
                        <div className="min-w-0">
                          <h4 className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-[#ED6F2C] mb-2.5">
                            {activePole.secondarySectionLabel}
                          </h4>
                          <ul className="space-y-1.5 text-sm text-[#102825]/80 dark:text-[#E4DDD2]/82">
                            {activePole.secondaryItems.map((item) => (
                              <li key={item} className="flex items-start gap-2">
                                <span className="text-[#ED6F2C] font-bold">·</span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="min-w-0">
                        <h4 className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-[#073D37] dark:text-[#E4DDD2]/90 mb-2.5">
                          Applications
                        </h4>
                        <ul className="space-y-1.5 text-sm text-[#102825]/80 dark:text-[#E4DDD2]/82">
                          {activePole.applications.map((item) => (
                            <li key={item} className="flex items-start gap-2">
                              <span className="text-[#073D37]/60 dark:text-[#E4DDD2]/70 font-bold">
                                ·
                              </span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="pt-5 border-t border-[#073D37]/10 dark:border-white/10 flex flex-wrap items-center gap-3">
                    <MagneticWrapper>
                      <Link
                        to={`/catalogue?pole=${encodeURIComponent(activePole.id)}`}
                        className="font-display group inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#073D37] text-white text-xs sm:text-sm font-semibold hover:bg-[#042521] transition-all duration-200 whitespace-nowrap"
                      >
                        <Compass className="w-4 h-4 text-[#ED6F2C]" />
                        <span>Découvrir les produits du pôle</span>
                        <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                      </Link>
                    </MagneticWrapper>

                    <Link
                      to="/#modeles-uniques"
                      className="font-display inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#073D37]/20 dark:border-white/25 text-[#073D37] dark:text-[#E4DDD2] text-xs sm:text-sm font-semibold hover:border-[#ED6F2C] hover:text-[#ED6F2C] transition-colors duration-200 whitespace-nowrap"
                    >
                      <Layers className="w-4 h-4" />
                      <span>Modèles uniques</span>
                    </Link>

                    <Link
                      to={`/devis?service=${encodeURIComponent(activePole.title)}`}
                      className="font-display inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#ED6F2C] text-white text-xs sm:text-sm font-semibold hover:bg-[#d85f1f] transition-colors duration-200 whitespace-nowrap"
                    >
                      <span>Devis sur ce pôle</span>
                    </Link>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </Reveal>

        {/* Modernized Large Rounded 4-Pole Overview Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {mergedPoles.map((pole, idx) => {
            const colSpanClass =
              idx === 0 || idx === 3 ? 'lg:col-span-7' : 'lg:col-span-5';
            const customImg = getCustomPolePhoto(pole);

            return (
              <PoleCardReveal
                key={pole.id}
                variant={pole.revealVariant}
                delay={idx * 0.05}
                className={`${colSpanClass} min-w-0`}
              >
                <TiltCard>
                  <article className="group h-full bg-white dark:bg-[#052E29] rounded-3xl border border-[#073D37]/10 dark:border-white/12 overflow-hidden flex flex-col justify-between shadow-[0_18px_48px_-24px_rgba(4,28,25,0.4)] hover:border-[#ED6F2C]/45 hover:shadow-[0_26px_58px_-24px_rgba(4,28,25,0.55)] transition-all duration-300 ease-out">
                    <div>
                      <div className="relative overflow-hidden border-b border-[#073D37]/10 dark:border-white/10">
                        <MaskReveal direction={idx % 2 === 0 ? 'bottom' : 'left'}>
                          <ImageWithFallback
                            src={customImg}
                            editorialVariant={POLE_ILLUSTRATIONS[pole.adminImageKey]}
                            alt={`Pôle ${pole.number} — ${pole.title}`}
                            aspectClass="aspect-[16/10]"
                            imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.035]"
                          />
                        </MaskReveal>
                      </div>

                      <div className="p-6 sm:p-8 space-y-4">
                        <div className="flex items-center justify-between gap-2 text-xs font-display">
                          <span className="tabular-nums font-bold tracking-[0.18em] text-[#ED6F2C]">
                            {pole.number}
                          </span>
                          <span className="text-[#102825]/60 dark:text-[#E4DDD2]/65 font-medium truncate">
                            {pole.primaryItems.slice(0, 2).join(' · ')}
                          </span>
                        </div>

                        <h3 className="type-h3 text-[#073D37] dark:text-white group-hover:text-[#ED6F2C] transition-colors duration-200">
                          {pole.title}
                        </h3>

                        <p className="type-body text-[#102825]/78 dark:text-[#E4DDD2]/80">
                          {pole.description}
                        </p>

                        <div className="pt-4 border-t border-[#073D37]/10 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm text-[#102825]/75 dark:text-[#E4DDD2]/78">
                          <div className="min-w-0">
                            <p className="font-display font-bold text-[11px] text-[#ED6F2C] uppercase tracking-[0.14em] mb-1">
                              {pole.primarySectionLabel}
                            </p>
                            <p className="leading-relaxed">
                              {pole.primaryItems.slice(0, 4).join(' · ')}
                            </p>
                          </div>
                          <div className="min-w-0">
                            <p className="font-display font-bold text-[11px] text-[#073D37] dark:text-[#E4DDD2] uppercase tracking-[0.14em] mb-1">
                              Applications clés
                            </p>
                            <p className="leading-relaxed">
                              {pole.applications.slice(0, 4).join(' · ')}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="px-6 sm:px-8 pb-7 pt-2 flex flex-wrap items-center justify-between gap-3">
                      <Link
                        to={`/catalogue?pole=${encodeURIComponent(pole.id)}`}
                        className="font-display group/btn inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#073D37] dark:bg-[#073D37] border border-white/10 text-white text-xs font-semibold hover:bg-[#ED6F2C] transition-all duration-200 whitespace-nowrap"
                      >
                        <span>Découvrir les produits du pôle</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/btn:translate-x-1" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveIndex(idx);
                          document
                            .getElementById('nos-poles')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                        className="font-display text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] hover:text-[#ED6F2C] underline underline-offset-4 cursor-pointer whitespace-nowrap transition-colors duration-200"
                      >
                        Fiche détaillée
                      </button>
                    </div>
                  </article>
                </TiltCard>
              </PoleCardReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
