import { useTheme } from '../context/ThemeContext.tsx';

type BackdropVariant =
  | 'light'
  | 'sand'
  | 'emerald'
  | 'emerald-deep'
  | 'emerald-mid'
  | 'editorial';

interface StudioBackdropProps {
  variant?: BackdropVariant;
  showPattern?: boolean;
  className?: string;
}

/**
 * Continuous surface backdrop aligned to Light/Dark theme.
 * Keeps the continuous #073D37 dark green canvas without silhouette clutter.
 */
export function StudioBackdrop({
  variant = 'emerald',
  className = '',
}: StudioBackdropProps) {
  const { isDark } = useTheme();

  if (!isDark) {
    if (variant === 'sand') {
      return (
        <div
          className={`absolute inset-0 overflow-hidden pointer-events-none select-none ${className}`}
          aria-hidden="true"
        >
          <div
            className="w-full h-full"
            style={{
              background:
                'radial-gradient(ellipse 65% 55% at 88% 15%, rgba(237,111,44,0.045) 0%, rgba(237,111,44,0) 65%), linear-gradient(180deg, #F3EFE7 0%, #EFEAE0 100%)',
            }}
          />
        </div>
      );
    }

    return (
      <div
        className={`absolute inset-0 overflow-hidden pointer-events-none select-none ${className}`}
        aria-hidden="true"
      >
        <div
          className="w-full h-full"
          style={{
            background:
              'radial-gradient(ellipse 70% 55% at 88% 12%, rgba(237,111,44,0.04) 0%, rgba(237,111,44,0) 62%), linear-gradient(180deg, #F7F5F0 0%, #F4F1EA 100%)',
          }}
        />
      </div>
    );
  }

  if (variant === 'sand') {
    return (
      <div
        className={`absolute inset-0 overflow-hidden pointer-events-none select-none ${className}`}
        aria-hidden="true"
      >
        <div
          className="w-full h-full"
          style={{
            background:
              'radial-gradient(ellipse 70% 60% at 85% 20%, rgba(237,111,44,0.06) 0%, rgba(237,111,44,0) 64%), linear-gradient(180deg, #063832 0%, #073D37 100%)',
          }}
        />
      </div>
    );
  }

  const backgroundStyle =
    variant === 'emerald-deep'
      ? 'radial-gradient(ellipse 70% 55% at 88% 15%, rgba(237,111,44,0.07) 0%, rgba(237,111,44,0) 62%), linear-gradient(180deg, #073D37 0%, #063530 100%)'
      : 'radial-gradient(ellipse 75% 60% at 86% 12%, rgba(237,111,44,0.07) 0%, rgba(237,111,44,0) 60%), linear-gradient(180deg, #073D37 0%, #073D37 100%)';

  return (
    <div
      className={`absolute inset-0 overflow-hidden pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <div className="w-full h-full" style={{ background: backgroundStyle }} />
    </div>
  );
}
