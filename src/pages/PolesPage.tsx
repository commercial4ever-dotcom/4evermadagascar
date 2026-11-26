import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { PoleConfigItem, SiteSettings } from '../types.ts';
import { PolesSection } from '../components/PolesSection.tsx';
import { StudioBackdrop } from '../components/StudioBackdrop.tsx';
import { HighlightReveal, Reveal, SplitTextReveal } from '../components/MotionPrimitives.tsx';

interface PolesPageProps {
  settings: SiteSettings;
  poles?: PoleConfigItem[];
}

export function PolesPage({ settings, poles }: PolesPageProps) {
  const [searchParams] = useSearchParams();
  const initialPoleId = searchParams.get('pole') || undefined;

  return (
    <div className="bg-[#F7F5F0] text-[#102825] dark:bg-[#073D37] dark:text-[#E4DDD2] transition-colors duration-300">
      {/* Hero with CRÉER & PERSONNALISER Open Split */}
      <section className="relative overflow-hidden">
        <StudioBackdrop variant="emerald" />

        <div className="relative z-10 max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-20 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.95fr)] gap-8 lg:gap-16 items-end">
            <div className="space-y-4 min-w-0">
              <Reveal immediate>
                <p className="type-kicker text-[#ED6F2C]">
                  Nos Pôles · <HighlightReveal>4EVER Modern Handcraft</HighlightReveal>
                </p>
              </Reveal>
              <SplitTextReveal
                as="h1"
                immediate
                text="Nos pôles de production."
                className="type-hero text-[#073D37] dark:text-white max-w-[14ch]"
              />
            </div>
            <Reveal immediate delay={0.1} className="space-y-3 min-w-0">
              <p className="font-display font-bold text-lg sm:text-xl text-[#073D37] dark:text-white">
                Quatre pôles complémentaires pour créer, personnaliser et fabriquer sur mesure.
              </p>
              <p className="type-intro text-[#102825]/82 dark:text-[#E4DDD2]/85">
                Des matières rigides aux textiles et fibres malgaches, des goodies d&apos;affaires à la papeterie d&apos;édition : explorez nos quatre familles de production, reliées par nos 12 techniques &amp; services.
              </p>
            </Reveal>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Reveal delay={0.12}>
              <div className="rounded-3xl bg-white dark:bg-[#052E29] border border-[#073D37]/10 dark:border-white/12 p-6 sm:p-8 space-y-2.5 h-full shadow-sm hover:-translate-y-1 hover:border-[#ED6F2C]/40 transition-all duration-300 ease-out">
                <p className="font-display tabular-nums text-xs font-bold tracking-[0.18em] uppercase text-[#ED6F2C]">
                  01 / CRÉER
                </p>
                <p className="type-h3 text-[#073D37] dark:text-white">
                  Concevoir à partir de la matière
                </p>
                <p className="type-body text-[#102825]/78 dark:text-[#E4DDD2]/80">
                  Imaginer, concevoir et fabriquer des produits originaux, authentiques et sur mesure, à partir de matières premières ou de composants.
                </p>
              </div>
            </Reveal>

            <Reveal delay={0.16}>
              <div className="rounded-3xl bg-white dark:bg-[#052E29] border border-[#073D37]/10 dark:border-white/12 p-6 sm:p-8 space-y-2.5 h-full shadow-sm hover:-translate-y-1 hover:border-[#ED6F2C]/40 transition-all duration-300 ease-out">
                <p className="font-display tabular-nums text-xs font-bold tracking-[0.18em] uppercase text-[#ED6F2C]">
                  02 / PERSONNALISER
                </p>
                <p className="type-h3 text-[#073D37] dark:text-white">
                  Transformer et valoriser l&apos;existant
                </p>
                <p className="type-body text-[#102825]/78 dark:text-[#E4DDD2]/80">
                  Transformer et valoriser des objets ou supports existants par le design, l&apos;impression, la gravure, le marquage et les finitions.
                </p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Main Modernized 4-Pole Editorial Section */}
      <PolesSection
        settings={settings}
        poles={poles}
        mode="page"
        initialPoleId={initialPoleId}
      />

      {/* Bridge to Services & Custom Quote */}
      <section className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 pb-20 pt-4">
        <Reveal>
          <div className="rounded-3xl bg-white dark:bg-[#052E29] border border-[#073D37]/10 dark:border-white/12 p-8 sm:p-12 lg:p-14 flex flex-col lg:flex-row lg:items-center justify-between gap-8 shadow-sm hover:border-[#ED6F2C]/35 transition-colors duration-300">
            <div className="max-w-2xl space-y-3">
              <p className="type-kicker text-[#ED6F2C]">
                Approche transversale
              </p>
              <h2 className="type-h2 text-[#073D37] dark:text-white">
                Un projet qui croise plusieurs pôles ?
              </h2>
              <p className="type-body text-[#102825]/80 dark:text-[#E4DDD2]/85">
                Un coffret bois peut combiner découpe laser, impression UV-DTF, papeterie créative et pochon textile brodé. Nous coordonnons l&apos;ensemble en un devis unique.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/services"
                className="font-display px-5 py-3 rounded-full border border-[#073D37]/20 dark:border-white/25 text-sm font-semibold text-[#073D37] dark:text-white hover:border-[#ED6F2C] hover:text-[#ED6F2C] transition-colors duration-200 whitespace-nowrap"
              >
                Voir nos techniques
              </Link>
              <Link
                to="/devis"
                className="font-display group inline-flex items-center gap-2.5 pl-6 pr-2 py-2 rounded-full bg-[#ED6F2C] text-white text-sm font-bold hover:bg-[#d85f1f] transition-all duration-200 whitespace-nowrap"
              >
                <span>Demander un devis</span>
                <span className="w-8 h-8 rounded-full bg-white text-[#ED6F2C] inline-flex items-center justify-center transition-transform duration-200 group-hover:translate-x-1">
                  <ArrowRight className="w-4 h-4" />
                </span>
              </Link>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
