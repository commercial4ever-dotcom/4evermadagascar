import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent, WheelEvent } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView, useReducedMotion } from 'motion/react';
import { ArrowRight, CheckCircle2, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import {
  FEATURED_SERVICE_POLES,
  PRODUCTION_POLES,
  type CategoryItem,
  type PoleConfigItem,
  type ProductItem,
  type RealisationItem,
  type SiteSettings,
} from '../types.ts';
import { POLE_ILLUSTRATIONS, VISUAL_KEY_TO_ILLUSTRATION } from '../data/visuals.ts';
import {
  getPublicCardDescription,
  getPublicProductTags,
  resolveProductPoleIllustration,
} from '../utils/productPublic.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';
import type { EditorialIllustrationVariant } from './EditorialIllustrations.tsx';
import { HighlightReveal, Reveal, SplitTextReveal } from './MotionPrimitives.tsx';
import {
  fetchModelRatings,
  readStoredModelVote,
  submitModelRating,
  type ModelRatingSummary,
} from '../services/modelRatingsApi.ts';

interface UniqueModelsAlbumProps {
  realisations: RealisationItem[];
  products: ProductItem[];
  categories?: CategoryItem[];
  poles?: PoleConfigItem[];
  settings: SiteSettings;
}

interface AlbumModelItem {
  id: string;
  title: string;
  description: string;
  details: string;
  imageUrl?: string;
  editorialVariant: EditorialIllustrationVariant;
  actionTo: string;
  actionLabel: string;
}

const EASE_OUT_AGENCY: [number, number, number, number] = [0.16, 1, 0.3, 1];

function resolveRealisationIllustration(category: string): EditorialIllustrationVariant {
  const matchedPole = PRODUCTION_POLES.find((pole) =>
    pole.realisationCategories.includes(category),
  );
  if (matchedPole) {
    return POLE_ILLUSTRATIONS[matchedPole.adminImageKey] || 'studio-craft';
  }
  return 'hero-atelier';
}

interface ModelStarRatingProps {
  modelId: string;
  modelTitle: string;
  summary?: ModelRatingSummary;
  apiAvailable: boolean;
  onRated: (modelId: string, summary: ModelRatingSummary) => void;
}

function ModelStarRating({
  modelId,
  modelTitle,
  summary,
  apiAvailable,
  onRated,
}: ModelStarRatingProps) {
  const shouldReduceMotion = useReducedMotion();
  const [hoveredStar, setHoveredStar] = useState<number>(0);
  const [focusedStar, setFocusedStar] = useState<number>(0);
  const [storedVote, setStoredVote] = useState<number | null>(() => readStoredModelVote(modelId));
  const [pendingPreviewRating, setPendingPreviewRating] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; saved: boolean } | null>(null);
  const starButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setStoredVote(readStoredModelVote(modelId));
  }, [modelId]);

  const activePreview = hoveredStar || focusedStar || storedVote || pendingPreviewRating || 0;
  const hasRealServerVotes = Boolean(apiAvailable && summary && summary.count > 0);
  const roundedAverage = hasRealServerVotes && summary ? summary.average : 0;

  const handleSelectStar = async (rating: number) => {
    if (submitting) return;
    if (storedVote !== null) {
      setFeedback({
        text: `Note déjà enregistrée (${storedVote}/5) depuis cet appareil.`,
        saved: true,
      });
      return;
    }

    setSubmitting(true);
    setPendingPreviewRating(rating);
    const result = await submitModelRating(modelId, rating);
    setSubmitting(false);

    if (result.saved && result.summary) {
      setStoredVote(rating);
      onRated(modelId, result.summary);
      setFeedback({ text: result.message, saved: true });
    } else {
      setFeedback({ text: result.message, saved: false });
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, starValue: number) => {
    let nextStar: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      nextStar = starValue < 5 ? starValue + 1 : 1;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      nextStar = starValue > 1 ? starValue - 1 : 5;
    }

    if (nextStar !== null) {
      setFocusedStar(nextStar);
      starButtonRefs.current[nextStar - 1]?.focus();
    }
  };

  return (
    <div
      className="pt-3.5 border-t border-[#073D37]/10 dark:border-white/10 space-y-2"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-3">
        <div
          role="radiogroup"
          aria-label={`Noter le modèle ${modelTitle} sur 5 étoiles`}
          className="inline-flex items-center gap-0.5"
          onMouseLeave={() => setHoveredStar(0)}
        >
          {[1, 2, 3, 4, 5].map((starValue) => {
            const isFilled =
              activePreview > 0
                ? starValue <= activePreview
                : hasRealServerVotes && starValue <= Math.round(roundedAverage);
            const isChecked = (storedVote || pendingPreviewRating) === starValue;

            return (
              <motion.button
                key={starValue}
                ref={(el) => {
                  starButtonRefs.current[starValue - 1] = el;
                }}
                type="button"
                role="radio"
                aria-checked={isChecked}
                aria-label={`${starValue} étoile${starValue > 1 ? 's' : ''} sur 5`}
                tabIndex={isChecked || (starValue === 1 && !storedVote && !pendingPreviewRating) ? 0 : -1}
                disabled={submitting}
                onMouseEnter={() => setHoveredStar(starValue)}
                onFocus={() => setFocusedStar(starValue)}
                onBlur={() => setFocusedStar(0)}
                onKeyDown={(e) => handleKeyDown(e, starValue)}
                onClick={() => handleSelectStar(starValue)}
                whileHover={shouldReduceMotion ? undefined : { scale: 1.16 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
                transition={{ duration: 0.16, ease: EASE_OUT_AGENCY }}
                className="p-1.5 -m-0.5 rounded-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#ED6F2C] disabled:opacity-60"
              >
                <Star
                  className={`w-4 h-4 transition-colors duration-150 ${
                    isFilled
                      ? 'text-[#ED6F2C] fill-[#ED6F2C]'
                      : 'text-[#073D37]/25 dark:text-[#E4DDD2]/28'
                  }`}
                />
              </motion.button>
            );
          })}
        </div>

        <div className="text-right tabular-nums text-[11px] leading-tight">
          {hasRealServerVotes && summary ? (
            <span className="font-display font-semibold text-[#073D37] dark:text-white">
              {summary.average.toFixed(1)}/5{' '}
              <span className="font-normal text-[#102825]/60 dark:text-[#E4DDD2]/65">
                ({summary.count} vote{summary.count > 1 ? 's' : ''})
              </span>
            </span>
          ) : (
            <span className="text-[#102825]/62 dark:text-[#E4DDD2]/65">
              {apiAvailable ? 'Aucun vote' : 'Évaluer (1–5)'}
            </span>
          )}
        </div>
      </div>

      {feedback && (
        <p
          role="status"
          aria-live="polite"
          className={`text-[11px] leading-snug flex items-start gap-1.5 ${
            feedback.saved
              ? 'text-emerald-700 dark:text-emerald-300'
              : 'text-[#102825]/72 dark:text-[#E4DDD2]/75'
          }`}
        >
          {feedback.saved && <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
          <span>{feedback.text}</span>
        </p>
      )}
    </div>
  );
}

export function UniqueModelsAlbum({
  realisations,
  products,
  categories = [],
  poles,
  settings,
}: UniqueModelsAlbumProps) {
  const shouldReduceMotion = useReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const trackInView = useInView(trackRef, { once: true, amount: 0.05 });
  const [albumRevealed, setAlbumRevealed] = useState(() => Boolean(shouldReduceMotion));
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (trackInView || shouldReduceMotion) {
      setAlbumRevealed(true);
      return;
    }
    const timer = window.setTimeout(() => setAlbumRevealed(true), 450);
    return () => window.clearTimeout(timer);
  }, [trackInView, shouldReduceMotion]);

  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  const [ratingsApiAvailable, setRatingsApiAvailable] = useState(false);
  const [ratingsById, setRatingsById] = useState<Record<string, ModelRatingSummary>>({});

  const albumItems: AlbumModelItem[] = useMemo(() => {
    const collected: AlbumModelItem[] = [];
    const seenIds = new Set<string>();

    // 1. Existing published client realisations from D1/R2
    for (const item of realisations) {
      if (item.published === false) continue;
      const modelId = `realisation:${item.id}`;
      if (seenIds.has(modelId)) continue;
      seenIds.add(modelId);
      collected.push({
        id: modelId,
        title: item.title,
        description:
          item.description?.trim() ||
          `Création sur mesure réalisée dans nos ateliers d’Antananarivo (${item.category}).`,
        details: item.category,
        imageUrl: item.imageUrl || undefined,
        editorialVariant: resolveRealisationIllustration(item.category),
        actionTo: `/devis?service=${encodeURIComponent(item.category)}&projet=${encodeURIComponent(item.title)}`,
        actionLabel: 'Demander un devis similaire',
      });
    }

    // 2. Supplement with real published featured / photographed catalog items if needed
    if (collected.length < 8) {
      const publishedCatalog = products
        .filter((p) => Boolean(p.published) && !p.isDemo && (Boolean(p.imageUrl) || p.featured))
        .slice(0, 8 - collected.length);

      for (const product of publishedCatalog) {
        const modelId = `product:${product.id}`;
        if (seenIds.has(modelId)) continue;
        seenIds.add(modelId);
        const materials = getPublicProductTags(product.materials).slice(0, 2);
        const techniques = getPublicProductTags(product.customizationOptions).slice(0, 1);
        const detailParts = [product.category, ...materials, ...techniques].filter(Boolean);

        collected.push({
          id: modelId,
          title: product.name,
          description: getPublicCardDescription(product),
          details: detailParts.join(' · '),
          imageUrl: product.imageUrl || undefined,
          editorialVariant: resolveProductPoleIllustration(
            product.category,
            categories,
            poles,
          ),
          actionTo: `/catalogue/${encodeURIComponent(product.id)}`,
          actionLabel: 'Voir la fiche modèle',
        });
      }
    }

    // 3. Official existing 4EVER atelier domains fallback when DB has no published realisations/photos yet
    if (collected.length === 0) {
      for (const feat of FEATURED_SERVICE_POLES) {
        const customPhoto = settings.pageContent.serviceImages?.[feat.targetHash];
        collected.push({
          id: `atelier:${feat.id}`,
          title: feat.title,
          description: feat.summary,
          details: feat.applications.slice(0, 2).join(' · '),
          imageUrl: customPhoto && customPhoto.trim().length > 0 ? customPhoto : undefined,
          editorialVariant: VISUAL_KEY_TO_ILLUSTRATION[feat.visualKey] || 'studio-craft',
          actionTo: `/devis?service=${encodeURIComponent(feat.title)}`,
          actionLabel: 'Chiffrer ce modèle',
        });
      }
    }

    return collected;
  }, [realisations, products, categories, poles, settings.pageContent.serviceImages]);

  useEffect(() => {
    const controller = new AbortController();
    const ids = albumItems.map((m) => m.id);
    fetchModelRatings(ids, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setRatingsApiAvailable(result.apiAvailable);
      if (result.apiAvailable) {
        setRatingsById(result.ratings);
      }
    });
    return () => controller.abort();
  }, [albumItems]);

  const updateScrollBounds = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 12);
    setCanScrollRight(maxScroll - el.scrollLeft > 12);
  }, []);

  useEffect(() => {
    updateScrollBounds();
    window.addEventListener('resize', updateScrollBounds, { passive: true });
    return () => window.removeEventListener('resize', updateScrollBounds);
  }, [albumItems.length, updateScrollBounds]);

  const scrollByStep = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const cardStep = Math.max(300, Math.min(440, el.clientWidth * 0.78));
    el.scrollBy({
      left: direction * cardStep,
      behavior: shouldReduceMotion ? 'auto' : 'smooth',
    });
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    const el = trackRef.current;
    if (!el) return;
    // Translate vertical wheel smoothly to horizontal scroll only while inside scrollable bounds
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && e.deltaY !== 0) {
      const scrollingRight = e.deltaY > 0;
      if ((scrollingRight && canScrollRight) || (!scrollingRight && canScrollLeft)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    }
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = trackRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    const el = trackRef.current;
    if (!state.active || !el) return;
    const delta = e.clientX - state.startX;
    if (Math.abs(delta) > 6) {
      state.moved = true;
    }
    el.scrollLeft = state.startScrollLeft - delta;
  };

  const handlePointerEnd = () => {
    dragStateRef.current.active = false;
    setIsDragging(false);
    window.setTimeout(() => {
      dragStateRef.current.moved = false;
    }, 60);
  };

  const handleRated = useCallback((modelId: string, summary: ModelRatingSummary) => {
    setRatingsApiAvailable(true);
    setRatingsById((prev) => ({ ...prev, [modelId]: summary }));
  }, []);

  return (
    <section
      id="modeles-uniques"
      className="scroll-mt-24 py-16 sm:py-20 lg:py-24 overflow-hidden"
    >
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 mb-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-3 min-w-0">
          <Reveal>
            <p className="type-kicker text-[#ED6F2C]">
              Sélection d&apos;atelier · <HighlightReveal>Savoir-faire 4EVER</HighlightReveal>
            </p>
          </Reveal>
          <SplitTextReveal
            as="h2"
            text="Nos modèles uniques"
            className="type-h2 text-[#073D37] dark:text-white"
          />
          <Reveal delay={0.08}>
            <p className="type-intro text-[#102825]/82 dark:text-[#E4DDD2]/86 max-w-2xl">
              Découvrez quelques créations qui reflètent notre savoir-faire.
            </p>
          </Reveal>
        </div>

        {/* Discreet Desktop/Mobile Arrow Controls */}
        <Reveal delay={0.1} className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => scrollByStep(-1)}
            disabled={!canScrollLeft}
            aria-label="Modèles précédents"
            className="w-11 h-11 rounded-full border border-[#073D37]/18 dark:border-white/18 bg-white/85 dark:bg-[#052E29] text-[#073D37] dark:text-white inline-flex items-center justify-center hover:border-[#ED6F2C] hover:text-[#ED6F2C] disabled:opacity-35 disabled:pointer-events-none transition-all duration-200 cursor-pointer shadow-xs"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => scrollByStep(1)}
            disabled={!canScrollRight}
            aria-label="Modèles suivants"
            className="w-11 h-11 rounded-full border border-[#073D37]/18 dark:border-white/18 bg-white/85 dark:bg-[#052E29] text-[#073D37] dark:text-white inline-flex items-center justify-center hover:border-[#ED6F2C] hover:text-[#ED6F2C] disabled:opacity-35 disabled:pointer-events-none transition-all duration-200 cursor-pointer shadow-xs"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <Link
            to="/catalogue"
            className="font-display group hidden sm:inline-flex items-center gap-2 pl-5 pr-1.5 py-1.5 rounded-full bg-[#ED6F2C] text-white text-xs font-bold hover:bg-[#d85f1f] transition-all duration-200 whitespace-nowrap shadow-sm"
          >
            <span>Tout le catalogue</span>
            <span className="w-7 h-7 rounded-full bg-white text-[#ED6F2C] inline-flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </Reveal>
      </div>

      {/* Horizontal Album Track with Left/Right Seamless Gradient Edge Fades */}
      <div className="relative max-w-[1440px] mx-auto">
        {/* Left Edge Fade */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-0 z-10 w-8 sm:w-16 lg:w-24 bg-gradient-to-r from-[#F7F5F0] via-[#F7F5F0]/75 dark:from-[#073D37] dark:via-[#073D37]/75 to-transparent transition-opacity duration-300 ${
            canScrollLeft ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Right Edge Fade */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 right-0 z-10 w-10 sm:w-20 lg:w-28 bg-gradient-to-l from-[#F7F5F0] via-[#F7F5F0]/75 dark:from-[#073D37] dark:via-[#073D37]/75 to-transparent transition-opacity duration-300 ${
            canScrollRight ? 'opacity-100' : 'opacity-0'
          }`}
        />

        <div
          ref={trackRef}
          onScroll={updateScrollBounds}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onPointerLeave={handlePointerEnd}
          className={`flex items-stretch gap-5 sm:gap-6 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth px-5 sm:px-8 lg:px-14 pb-4 ${
            isDragging ? 'cursor-grabbing select-none' : 'cursor-grab'
          }`}
          style={{ WebkitOverflowScrolling: 'touch' }}
          tabIndex={0}
          aria-label="Album horizontal des modèles uniques 4EVER"
        >
          {albumItems.map((item, idx) => (
            <motion.article
              key={item.id}
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
              animate={albumRevealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
              transition={{
                duration: 0.56,
                delay: Math.min(idx * 0.055, 0.25),
                ease: EASE_OUT_AGENCY,
              }}
              className="group snap-start shrink-0 w-[82vw] sm:w-[360px] lg:w-[400px] rounded-3xl bg-white dark:bg-[#052E29] border border-[#073D37]/10 dark:border-white/12 overflow-hidden flex flex-col justify-between shadow-[0_18px_48px_-26px_rgba(4,28,25,0.42)] hover:-translate-y-1.5 hover:border-[#ED6F2C]/45 hover:shadow-[0_26px_58px_-24px_rgba(4,28,25,0.55)] transition-all duration-300 ease-out"
            >
              <div>
                <div className="relative overflow-hidden border-b border-[#073D37]/10 dark:border-white/10">
                  <ImageWithFallback
                    src={item.imageUrl}
                    editorialVariant={item.editorialVariant}
                    alt={item.title}
                    aspectClass="aspect-[4/3]"
                    imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.045]"
                  />
                </div>

                <div className="p-5 sm:p-6 space-y-2.5">
                  <p className="font-display text-[11px] font-bold uppercase tracking-[0.14em] text-[#ED6F2C] truncate transition-colors duration-200">
                    {item.details}
                  </p>
                  <h3 className="font-display font-bold text-lg sm:text-xl text-[#073D37] dark:text-white group-hover:text-[#ED6F2C] transition-colors duration-200 leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#102825]/78 dark:text-[#E4DDD2]/80 leading-relaxed line-clamp-3">
                    {item.description}
                  </p>
                </div>
              </div>

              <div className="px-5 sm:px-6 pb-5 sm:pb-6 space-y-3.5">
                <ModelStarRating
                  modelId={item.id}
                  modelTitle={item.title}
                  summary={ratingsById[item.id]}
                  apiAvailable={ratingsApiAvailable}
                  onRated={handleRated}
                />

                <Link
                  to={item.actionTo}
                  onClick={(e) => {
                    if (dragStateRef.current.moved) {
                      e.preventDefault();
                    }
                  }}
                  className="font-display group/link inline-flex items-center gap-1.5 text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] hover:text-[#ED6F2C] transition-colors duration-200"
                >
                  <span>{item.actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/link:translate-x-1" />
                </Link>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
