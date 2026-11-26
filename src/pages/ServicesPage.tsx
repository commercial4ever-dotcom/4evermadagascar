import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Cpu,
  Droplets,
  Gift,
  Layers,
  Palette,
  PenTool,
  Printer,
  Scissors,
  Shirt,
  Signpost,
  Sparkles,
  Trees,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { SERVICES_LIST, type SiteSettings } from '../types.ts';
import { SERVICE_ILLUSTRATIONS } from '../data/visuals.ts';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import { StudioBackdrop } from '../components/StudioBackdrop.tsx';
import { Reveal, SplitTextReveal, StaggerGrid, StaggerItem } from '../components/MotionPrimitives.tsx';

interface ServicesPageProps {
  settings: SiteSettings;
}

const SERVICE_ICONS: Record<string, LucideIcon> = {
  'design-graphique-pao': PenTool,
  'decoupe-gravure-laser': Sparkles,
  'usinage-cnc-bois': Cpu,
  'impression-uv-dtf': Layers,
  'impression-dtf-textile': Shirt,
  sublimation: Droplets,
  'impression-sur-bois': Trees,
  'couture-textile': Scissors,
  'enseignes-signaletique': Signpost,
  'packaging-coffrets': Gift,
  'creations-evenementielles': Palette,
  'photographie-videographie': Camera,
};

export function ServicesPage({ settings }: ServicesPageProps) {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.replace('#', '');
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [location.hash]);

  return (
    <div className="bg-[#F7F5F0] text-[#102825] dark:bg-[#073D37] dark:text-[#E4DDD2] transition-colors duration-300">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <StudioBackdrop variant="emerald" />

        <div className="relative z-10 max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.95fr)] gap-8 lg:gap-16 items-end">
            <div className="space-y-4 min-w-0">
              <Reveal immediate>
                <p className="type-kicker text-[#ED6F2C]">
                  SAVOIR-FAIRE TECHNIQUES · ATELIER 4EVER
                </p>
              </Reveal>
              <SplitTextReveal
                as="h1"
                immediate
                text="Nos 12 techniques & services."
                className="type-hero text-[#073D37] dark:text-white max-w-[18ch]"
              />
            </div>

            <Reveal immediate delay={0.1} className="space-y-4 min-w-0">
              <p className="font-display font-bold text-lg sm:text-xl text-[#073D37] dark:text-white">
                Création, impression, gravure, fabrication sur mesure, photo &amp; vidéo.
              </p>
              <p className="type-intro text-[#102825]/82 dark:text-[#E4DDD2]/85">
                Ces 12 techniques et services interviennent transversalement sur nos quatre pôles de production : matières rigides, textiles, goodies et papeterie.
              </p>
              <div className="pt-1">
                <Link
                  to="/poles"
                  className="font-display inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#ED6F2C] hover:underline transition-colors duration-200"
                >
                  <Layers className="w-4 h-4" />
                  <span>Voir l&apos;organisation par Pôles de production</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </Reveal>
          </div>

          {/* Quick Anchor Navigation */}
          <div className="mt-10 flex flex-wrap gap-2">
            {SERVICES_LIST.map((srv) => (
              <a
                key={srv.id}
                href={`#${srv.id}`}
                className="font-display px-3.5 py-2 rounded-full bg-white dark:bg-[#052E29] border border-[#073D37]/12 dark:border-white/12 hover:bg-[#ED6F2C] hover:border-[#ED6F2C] text-xs font-medium text-[#073D37] dark:text-[#E4DDD2] hover:text-white transition-colors duration-200 whitespace-nowrap"
              >
                {srv.number}. {srv.title}
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 12 Official Techniques & Services — Modern 2-Column Card Grid */}
      <section className="relative z-10 max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 py-6 sm:py-10 pb-20">
        <StaggerGrid className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {SERVICES_LIST.map((service, index) => {
            const customImage = settings.pageContent.serviceImages?.[service.id];
            const editorialVariant = SERVICE_ILLUSTRATIONS[service.id] || 'studio-craft';
            const Icon = SERVICE_ICONS[service.id] || Printer;

            return (
              <StaggerItem key={service.id} className="min-w-0">
                <article
                  id={service.id}
                  className="group scroll-mt-24 h-full bg-white dark:bg-[#052E29] rounded-3xl border border-[#073D37]/10 dark:border-white/12 p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-[0_18px_45px_-28px_rgba(4,28,25,0.42)] hover:-translate-y-1 hover:border-[#ED6F2C]/45 hover:shadow-[0_26px_54px_-24px_rgba(4,28,25,0.52)] transition-all duration-300 ease-out"
                >
                  <div className="space-y-5">
                    {/* Top Icon + Number Badge + Optional Custom Preview */}
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <span className="w-11 h-11 rounded-xl bg-[#ED6F2C]/14 text-[#ED6F2C] inline-flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                          <Icon className="w-5 h-5" strokeWidth={1.8} />
                        </span>
                        <div>
                          <div className="flex items-center gap-2 text-xs font-display font-bold">
                            <span className="tabular-nums text-[#ED6F2C]">
                              {service.number}.
                            </span>
                            <span className="uppercase tracking-[0.14em] text-[#102825]/55 dark:text-[#E4DDD2]/60 text-[11px]">
                              {index === 11 ? 'Service Studio 4EVER' : 'Technique 4EVER'}
                            </span>
                          </div>
                          <h2 className="font-display font-bold text-xl sm:text-[22px] text-[#073D37] dark:text-white leading-snug mt-0.5 group-hover:text-[#ED6F2C] transition-colors duration-200">
                            {service.title}
                          </h2>
                        </div>
                      </div>
                    </div>

                    {customImage && (
                      <div className="rounded-2xl overflow-hidden border border-[#073D37]/10 dark:border-white/10">
                        <ImageWithFallback
                          src={customImage}
                          editorialVariant={editorialVariant}
                          alt={service.title}
                          aspectClass="aspect-[16/9]"
                          imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.035]"
                        />
                      </div>
                    )}

                    <p className="text-sm text-[#102825]/82 dark:text-[#E4DDD2]/82 leading-relaxed">
                      {service.description}
                    </p>

                    {/* Checkmarked Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#073D37]/10 dark:border-white/10">
                      <div className="min-w-0">
                        <h3 className="font-display text-[11px] font-bold uppercase tracking-[0.14em] text-[#ED6F2C] mb-2">
                          Savoir-faire &amp; supports
                        </h3>
                        <ul className="space-y-1.5 text-xs sm:text-[13px] text-[#102825]/82 dark:text-[#E4DDD2]/85">
                          {service.materialsAndTechniques.map((m) => (
                            <li key={m} className="flex items-start gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#ED6F2C] shrink-0 mt-0.5" />
                              <span>{m}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="min-w-0">
                        <h3 className="font-display text-[11px] font-bold uppercase tracking-[0.14em] text-[#073D37] dark:text-[#E4DDD2]/90 mb-2">
                          Applications courantes
                        </h3>
                        <ul className="space-y-1.5 text-xs sm:text-[13px] text-[#102825]/82 dark:text-[#E4DDD2]/85">
                          {service.examples.map((ex) => (
                            <li key={ex} className="flex items-start gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#073D37]/60 dark:text-[#E4DDD2]/55 shrink-0 mt-0.5" />
                              <span>{ex}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Action Row */}
                  <div className="pt-4 border-t border-[#073D37]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                    <Link
                      to="/catalogue"
                      className="font-display text-xs font-semibold text-[#102825]/70 dark:text-[#E4DDD2]/75 hover:text-[#ED6F2C] transition-colors"
                    >
                      Exemples dans le catalogue →
                    </Link>

                    <Link
                      to={`/devis?service=${encodeURIComponent(service.title)}`}
                      className="font-display group/btn inline-flex items-center gap-2 pl-4 pr-1.5 py-1.5 rounded-full bg-[#ED6F2C] text-white text-xs font-bold hover:bg-[#d85f1f] transition-all duration-200 whitespace-nowrap"
                    >
                      <span>Chiffrer ce besoin</span>
                      <span className="w-6 h-6 rounded-full bg-white text-[#ED6F2C] inline-flex items-center justify-center transition-transform duration-200 group-hover/btn:translate-x-1">
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    </Link>
                  </div>
                </article>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </section>

      {/* Bottom Custom Project Banner */}
      <section className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 pb-20">
        <div className="rounded-3xl bg-white dark:bg-[#052E29] border border-[#073D37]/10 dark:border-white/10 p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-8 shadow-sm">
          <div className="max-w-2xl space-y-3">
            <p className="type-kicker text-[#ED6F2C]">
              Étude technique sur mesure
            </p>
            <h2 className="type-h2 text-[#073D37] dark:text-white">
              Associer plusieurs techniques pour votre projet ?
            </h2>
            <p className="type-body text-[#102825]/80 dark:text-[#E4DDD2]/82">
              Découpe laser, impression UV-DTF, broderie ou façonnage : nos équipes vous conseillent selon votre matière et votre budget.
            </p>
          </div>
          <Link
            to="/devis"
            className="font-display group inline-flex items-center gap-2.5 pl-6 pr-2 py-2 rounded-full bg-[#ED6F2C] text-white text-sm font-bold hover:bg-[#d85f1f] transition-all duration-200 whitespace-nowrap shrink-0"
          >
            <span>Demander un devis</span>
            <span className="w-8 h-8 rounded-full bg-white text-[#ED6F2C] inline-flex items-center justify-center transition-transform duration-200 group-hover:translate-x-1">
              <ArrowRight className="w-4 h-4" />
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
}
