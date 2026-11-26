import { useRef, type CSSProperties } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';

export type GasyMotifKey =
  | 'architecture'
  | 'pirogue'
  | 'lemur'
  | 'ravinala'
  | 'fossa'
  | 'village';

export type GasyMotifPlacement =
  | 'hero-sweep'
  | 'horizon-center'
  | 'top-right-corner'
  | 'right-watermark'
  | 'left-watermark'
  | 'bottom-left-corner'
  | 'bottom-right-corner';

export type GasyMotifEntrance = 'left' | 'right' | 'up';

export interface GasyMotifBackdropProps {
  motif: GasyMotifKey;
  tone?: 'dark' | 'light';
  placement?: GasyMotifPlacement;
  entrance?: GasyMotifEntrance;
  /** Desktop target opacity (automatically scaled down on mobile & tablet via CSS) */
  opacity?: number;
  immediate?: boolean;
  hideOnMobile?: boolean;
  flipX?: boolean;
  className?: string;
}

const MOTIF_ASSETS: Record<GasyMotifKey, string> = {
  architecture: '/assets/aistudio/Gravure_architecturale_en_noir_et_blanc_160c933a.png',
  pirogue: '/assets/aistudio/Pirogue_traditionnelle_sur_la_plage_1278d0e9.png',
  lemur: '/assets/aistudio/L_mur_catta_sur_une_branche_en_encre_fine_658a99f2.png',
  ravinala: '/assets/aistudio/Illustration_botanique_d_un_bananier_luxuriant_6a05e72d.png',
  fossa: '/assets/aistudio/Fossa_dans_la_for_t_en_noir_et_blanc_0f8efd70.png',
  village: '/assets/aistudio/Village_tropical_sur_pilotis_en_encre_noir_et_blanc_6f354083.png',
};

const PLACEMENT_CLASSES: Record<GasyMotifPlacement, string> = {
  'hero-sweep':
    'bottom-0 right-[-8%] sm:right-[-4%] lg:right-[-1%] w-[280px] sm:w-[520px] lg:w-[780px] xl:w-[900px] max-w-[82vw]',
  'horizon-center':
    'bottom-0 left-1/2 -translate-x-1/2 w-[320px] sm:w-[600px] lg:w-[860px] xl:w-[960px] max-w-[90vw]',
  'top-right-corner':
    'top-0 right-[-10%] sm:right-[-6%] lg:right-[-2%] w-[210px] sm:w-[340px] lg:w-[470px] max-w-[62vw]',
  'right-watermark':
    'top-1/2 -translate-y-1/2 right-[-10%] sm:right-[-5%] lg:right-[-2%] w-[220px] sm:w-[380px] lg:w-[520px] max-w-[65vw]',
  'left-watermark':
    'top-1/2 -translate-y-1/2 left-[-10%] sm:left-[-5%] lg:left-[-2%] w-[210px] sm:w-[370px] lg:w-[500px] max-w-[62vw]',
  'bottom-left-corner':
    'bottom-0 left-[-10%] sm:left-[-5%] lg:left-[-2%] w-[210px] sm:w-[350px] lg:w-[460px] max-w-[62vw]',
  'bottom-right-corner':
    'bottom-0 right-[-10%] sm:right-[-5%] lg:right-[-2%] w-[210px] sm:w-[340px] lg:w-[450px] max-w-[62vw]',
};

const PLACEMENT_MASKS: Record<GasyMotifPlacement, string> = {
  'hero-sweep':
    'radial-gradient(ellipse 76% 74% at 58% 58%, black 26%, rgba(0,0,0,0.42) 64%, transparent 94%)',
  'horizon-center':
    'radial-gradient(ellipse 76% 72% at 50% 60%, black 24%, rgba(0,0,0,0.4) 64%, transparent 94%)',
  'top-right-corner':
    'radial-gradient(ellipse 72% 72% at 62% 38%, black 22%, rgba(0,0,0,0.38) 60%, transparent 92%)',
  'right-watermark':
    'radial-gradient(ellipse 74% 74% at 60% 50%, black 24%, rgba(0,0,0,0.38) 62%, transparent 92%)',
  'left-watermark':
    'radial-gradient(ellipse 74% 74% at 40% 50%, black 24%, rgba(0,0,0,0.38) 62%, transparent 92%)',
  'bottom-left-corner':
    'radial-gradient(ellipse 72% 72% at 38% 62%, black 22%, rgba(0,0,0,0.38) 60%, transparent 92%)',
  'bottom-right-corner':
    'radial-gradient(ellipse 72% 72% at 62% 62%, black 22%, rgba(0,0,0,0.38) 60%, transparent 92%)',
};

const EASE_SMOOTH: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Renders an authentic B&W Malagasy engraving motif strictly in the background,
 * seamlessly blended with the section tone (#073D37 deep emerald or #E4DDD2 sand)
 * and animated smoothly on scroll without ever obscuring foreground content.
 */
export function GasyMotifBackdrop({
  motif,
  tone = 'dark',
  placement = 'right-watermark',
  entrance = 'right',
  opacity,
  immediate = false,
  hideOnMobile = false,
  flipX = false,
  className = '',
}: GasyMotifBackdropProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const inView = useInView(containerRef, {
    once: true,
    amount: 0.04,
    margin: '100px 0px 100px 0px',
  });

  const isVisible = immediate || shouldReduceMotion || inView;

  // Keep desktop opacities refined and never overwhelming
  const resolvedDesktopOpacity = opacity ?? (tone === 'dark' ? 0.085 : 0.055);

  const initialOffset =
    entrance === 'left'
      ? { x: -28, y: 0, opacity: 0 }
      : entrance === 'right'
        ? { x: 28, y: 0, opacity: 0 }
        : { x: 0, y: 20, opacity: 0 };

  const maskGradient = PLACEMENT_MASKS[placement];
  const responsiveVarStyle = {
    '--gasy-opacity': String(resolvedDesktopOpacity),
  } as CSSProperties;

  // Important: keep mix-blend-mode on the outer non-transforming, full-opacity layer
  // so it composites directly against <section>'s emerald/sand background cleanly.
  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`absolute inset-0 overflow-hidden pointer-events-none select-none z-[1] ${
        hideOnMobile ? 'hidden md:block' : ''
      } ${className}`}
      style={{
        mixBlendMode: tone === 'dark' ? 'screen' : 'multiply',
      }}
    >
      <div className={`absolute ${PLACEMENT_CLASSES[placement]}`}>
        <div className="gasy-motif-layer" style={responsiveVarStyle}>
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1, x: 0, y: 0 } : initialOffset}
            animate={
              isVisible
                ? { opacity: 1, x: 0, y: 0 }
                : shouldReduceMotion
                  ? { opacity: 1, x: 0, y: 0 }
                  : initialOffset
            }
            transition={{ duration: 0.95, ease: EASE_SMOOTH }}
            className="will-change-transform"
            style={{
              maskImage: maskGradient,
              WebkitMaskImage: maskGradient,
            }}
          >
            <img
              src={MOTIF_ASSETS[motif]}
              alt=""
              loading={immediate ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
              className="w-full h-auto object-contain"
              style={{
                transform: flipX ? 'scaleX(-1)' : undefined,
                filter:
                  tone === 'dark'
                    ? 'grayscale(1) contrast(1.32) invert(1) sepia(0.24) brightness(1.06)'
                    : 'grayscale(1) contrast(1.26) brightness(0.98)',
              }}
            />
          </motion.div>
        </div>
      </div>
    </div>
  );
}
