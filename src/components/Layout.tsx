import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ArrowRight, ClipboardList, Mail, MapPin, Menu, Moon, Phone, Sun, X } from 'lucide-react';
import { useQuoteSelection } from '../context/QuoteSelectionContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { SocialLinks } from './SocialLinks.tsx';
import type { SiteSettings } from '../types.ts';

interface LayoutProps {
  children: ReactNode;
  settings: SiteSettings;
}

const NAV_ITEMS = [
  { to: '/', label: 'Accueil' },
  { to: '/a-propos', label: 'À propos' },
  { to: '/poles', label: 'Nos pôles' },
  { to: '/services', label: 'Nos services' },
  { to: '/catalogue', label: 'Catalogue' },
  { to: '/contact', label: 'Contact' },
];

export function Layout({ children, settings }: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { totalQuantity, openDrawer } = useQuoteSelection();
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const isAdminRoute = location.pathname.startsWith('/admin');
  if (isAdminRoute) {
    return <>{children}</>;
  }

  const isHome = location.pathname === '/' || location.pathname === '';
  const isOverHero = isHome && !scrolled && !mobileMenuOpen;

  const headerSurfaceClass = isHome
    ? `fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
        isOverHero
          ? 'bg-transparent'
          : isDark
            ? 'bg-[#052E29]/95 backdrop-blur-md shadow-[0_8px_30px_rgba(4,28,25,0.28)]'
            : 'bg-white/95 backdrop-blur-md shadow-[0_8px_28px_rgba(7,61,55,0.08)]'
      }`
    : `sticky top-0 z-40 transition-all duration-300 ${
        isDark
          ? 'bg-[#052E29]/95 backdrop-blur-md shadow-[0_8px_30px_rgba(4,28,25,0.22)]'
          : 'bg-white/95 backdrop-blur-md shadow-[0_6px_24px_rgba(7,61,55,0.07)]'
      }`;

  const headerTextLight = isOverHero || isDark;
  const headerLogoSrc = headerTextLight
    ? '/assets/aistudio/Logo-beige-2_6856e0b4.png'
    : '/assets/aistudio/Logo-vert-2_472352d2.png';

  const footerLogoSrc = isDark
    ? '/assets/aistudio/Logo-beige-2_6856e0b4.png'
    : '/assets/aistudio/Logo-vert-2_472352d2.png';

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F5F0] text-[#102825] dark:bg-[#073D37] dark:text-[#E4DDD2] transition-colors duration-300">
      {/* Header */}
      <header className={headerSurfaceClass}>
        <div className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 h-16 md:h-[78px] flex items-center justify-between gap-3 lg:gap-6">
          {/* Official Round 4EVER Logo */}
          <Link
            to="/"
            className="shrink-0 flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ED6F2C] rounded-full"
            aria-label="4EVER Madagascar — Accueil"
          >
            <img
              src={headerLogoSrc}
              alt="4EVER modern handcraft"
              className="h-10 w-10 md:h-11 md:w-11 object-contain"
            />
          </Link>

          {/* Desktop Navigation (Montserrat) */}
          <nav
            className="hidden xl:flex items-center gap-7 font-display"
            aria-label="Navigation principale"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `group relative text-[13px] tracking-[0.015em] whitespace-nowrap shrink-0 py-1.5 transition-colors duration-200 ${
                    headerTextLight
                      ? isActive
                        ? 'text-white font-bold'
                        : 'text-white/82 font-medium hover:text-white'
                      : isActive
                        ? 'text-[#073D37] font-bold'
                        : 'text-[#102825]/75 font-medium hover:text-[#073D37]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    <span
                      className={`absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full transition-transform duration-200 ease-out origin-left ${
                        isOverHero ? 'bg-white' : 'bg-[#ED6F2C]'
                      } ${isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'}`}
                    />
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Compact Desktop Nav for 1024px–1279px */}
          <nav
            className="hidden lg:flex xl:hidden items-center gap-4 font-display"
            aria-label="Navigation principale"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `group relative text-xs tracking-wide whitespace-nowrap shrink-0 py-1.5 transition-colors duration-200 ${
                    headerTextLight
                      ? isActive
                        ? 'text-white font-bold'
                        : 'text-white/82 font-medium hover:text-white'
                      : isActive
                        ? 'text-[#073D37] font-bold'
                        : 'text-[#102825]/75 font-medium hover:text-[#073D37]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    <span
                      className={`absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full transition-transform duration-200 ease-out origin-left ${
                        isOverHero ? 'bg-white' : 'bg-[#ED6F2C]'
                      } ${isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'}`}
                    />
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Selection Drawer & Capsule CTA */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={openDrawer}
              className={`font-display inline-flex items-center gap-2 px-3.5 py-2 rounded-full border transition-colors duration-200 text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer ${
                headerTextLight
                  ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                  : 'border-[#073D37]/18 bg-[#F7F5F0] text-[#073D37] hover:bg-[#EFEBE2]'
              }`}
              aria-label={`Ouvrir ma sélection de devis (${totalQuantity} articles)`}
            >
              <ClipboardList className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Ma sélection</span>
              <span
                className={`tabular-nums font-bold ${
                  isOverHero ? 'text-white' : 'text-[#ED6F2C]'
                }`}
              >
                ({totalQuantity})
              </span>
            </button>

            <Link
              to="/devis"
              className={`font-display group hidden sm:inline-flex items-center gap-2.5 pl-4 pr-1.5 py-1.5 rounded-full text-xs xl:text-[13px] font-bold shadow-sm transition-all duration-200 whitespace-nowrap shrink-0 min-h-[40px] ${
                headerTextLight
                  ? 'bg-white text-[#073D37] hover:bg-[#FAF8F5]'
                  : 'bg-[#073D37] text-white hover:bg-[#052E29]'
              }`}
            >
              <span>Demander un devis</span>
              <span className="w-7 h-7 rounded-full bg-[#ED6F2C] text-white inline-flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className={`lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-full border transition-colors cursor-pointer ${
                headerTextLight
                  ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                  : 'border-[#073D37]/20 text-[#073D37] hover:bg-[#EFEBE2]'
              }`}
              aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white text-[#102825] dark:bg-[#052E29] dark:text-[#E4DDD2] border-t border-black/10 dark:border-white/12 px-5 py-5 space-y-1.5 shadow-xl">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `font-display block px-4 py-3 rounded-xl text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#ED6F2C] text-white'
                      : 'text-[#102825] hover:bg-black/5 dark:text-[#E4DDD2] dark:hover:bg-white/10'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}

            <div className="pt-3">
              <Link
                to="/devis"
                onClick={() => setMobileMenuOpen(false)}
                className="font-display flex items-center justify-center gap-2 w-full px-4 py-3.5 rounded-full bg-[#073D37] text-white hover:bg-[#052E29] dark:bg-white dark:text-[#073D37] dark:hover:bg-[#FAF8F5] text-sm font-bold transition-colors"
              >
                <span>Demander un devis</span>
                <span className="w-6 h-6 rounded-full bg-[#ED6F2C] text-white inline-flex items-center justify-center">
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            </div>

            <div className="pt-4 mt-3 border-t border-black/10 dark:border-white/12 flex items-center justify-between gap-4">
              <span className="text-xs text-[#102825]/70 dark:text-[#E4DDD2]/75">Suivez 4EVER</span>
              <SocialLinks socialLinks={settings.socialLinks} tone={isDark ? 'light' : 'dark'} size="sm" />
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Complete Official Multi-Column 4EVER Footer */}
      <footer className="relative overflow-hidden bg-[#ECE7DC] text-[#102825] dark:bg-[#042521] dark:text-[#E4DDD2] transition-colors duration-300">
        <div className="relative z-10 max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 py-16 lg:py-20">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-12">
            {/* Brand Column — Real Round 4EVER Logo */}
            <div className="lg:col-span-4 space-y-5">
              <Link to="/" className="inline-flex items-center gap-3">
                <img
                  src={footerLogoSrc}
                  alt="4EVER modern handcraft"
                  className="h-12 w-12 object-contain"
                />
              </Link>
              <p className="text-sm text-[#102825]/80 dark:text-[#E4DDD2]/85 leading-relaxed max-w-sm">
                4EVER — Modern Handcraft. Atelier de création, personnalisation, impression et fabrication sur mesure à Antananarivo pour entreprises et particuliers.
              </p>
              <p className="font-display text-xs tracking-[0.18em] uppercase text-[#073D37]/75 dark:text-[#E4DDD2]/75 font-semibold pt-1">
                Antananarivo · Madagascar
              </p>
            </div>

            {/* Navigation Column */}
            <div className="lg:col-span-2">
              <h2 className="font-display font-bold text-[#073D37] dark:text-white text-xs uppercase tracking-[0.18em] mb-5">
                Navigation
              </h2>
              <ul className="space-y-2.5 text-sm">
                {NAV_ITEMS.map((item) => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="text-[#102825]/80 dark:text-[#E4DDD2]/80 hover:text-[#ED6F2C] transition-colors"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    to="/devis"
                    className="font-display text-[#ED6F2C] font-semibold hover:underline"
                  >
                    Demander un devis
                  </Link>
                </li>
              </ul>
            </div>

            {/* Pôles & Services Column */}
            <div className="lg:col-span-3">
              <h2 className="font-display font-bold text-[#073D37] dark:text-white text-xs uppercase tracking-[0.18em] mb-5">
                Nos pôles &amp; services
              </h2>
              <ul className="space-y-2.5 text-sm text-[#102825]/80 dark:text-[#E4DDD2]/80">
                <li>
                  <Link
                    to="/poles?pole=matieres-rigides"
                    className="hover:text-[#ED6F2C] transition-colors"
                  >
                    01. Matières rigides
                  </Link>
                </li>
                <li>
                  <Link
                    to="/poles?pole=textiles-matieres-souples"
                    className="hover:text-[#ED6F2C] transition-colors"
                  >
                    02. Textiles &amp; matières souples
                  </Link>
                </li>
                <li>
                  <Link
                    to="/poles?pole=goodies-objets-personnalises"
                    className="hover:text-[#ED6F2C] transition-colors"
                  >
                    03. Goodies &amp; objets personnalisés
                  </Link>
                </li>
                <li>
                  <Link
                    to="/poles?pole=papeterie-impression"
                    className="hover:text-[#ED6F2C] transition-colors"
                  >
                    04. Papeterie &amp; impression
                  </Link>
                </li>
                <li className="pt-2.5 border-t border-[#073D37]/12 dark:border-[#E4DDD2]/15">
                  <Link
                    to="/services"
                    className="font-display text-[#073D37] dark:text-white font-semibold hover:text-[#ED6F2C] transition-colors"
                  >
                    Voir nos 12 techniques &amp; services →
                  </Link>
                </li>
              </ul>
            </div>

            {/* Showroom, Contact & Social Column */}
            <div className="lg:col-span-3 space-y-4">
              <h2 className="font-display font-bold text-[#073D37] dark:text-white text-xs uppercase tracking-[0.18em] mb-5">
                Showroom &amp; Contact
              </h2>
              <div className="flex items-start gap-2.5 text-sm text-[#102825]/85 dark:text-[#E4DDD2]/90">
                <MapPin className="w-4 h-4 text-[#ED6F2C] shrink-0 mt-1" />
                <span>Showroom 4EVER — Ampandrana, Antananarivo, Madagascar</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm">
                <Phone className="w-4 h-4 text-[#ED6F2C] shrink-0" />
                <a
                  href="tel:+261383266411"
                  className="text-[#102825]/90 dark:text-[#E4DDD2]/90 hover:text-[#ED6F2C] tabular-nums font-medium transition-colors"
                >
                  038 32 664 11
                </a>
              </div>
              <div className="flex items-center gap-2.5 text-sm">
                <Mail className="w-4 h-4 text-[#ED6F2C] shrink-0" />
                <a
                  href="mailto:commercial4ever@gmail.com"
                  className="text-[#102825]/90 dark:text-[#E4DDD2]/90 hover:text-[#ED6F2C] break-all transition-colors"
                >
                  commercial4ever@gmail.com
                </a>
              </div>

              <div className="pt-3 border-t border-[#073D37]/12 dark:border-[#E4DDD2]/15 space-y-2.5">
                <p className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-[#073D37]/70 dark:text-[#E4DDD2]/70">
                  Suivez 4EVER
                </p>
                <SocialLinks
                  socialLinks={settings.socialLinks}
                  tone={isDark ? 'light' : 'dark'}
                  size="md"
                />
              </div>
            </div>
          </div>

          <div className="mt-14 pt-6 border-t border-[#073D37]/12 dark:border-[#E4DDD2]/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#102825]/70 dark:text-[#E4DDD2]/70">
            <p>© {new Date().getFullYear()} 4EVER Madagascar — modern handcraft. Tous droits réservés.</p>

            <div className="flex flex-wrap items-center justify-center gap-5 sm:gap-6">
              <Link
                to="/mentions-legales"
                className="hover:text-[#073D37] dark:hover:text-white transition-colors"
              >
                Mentions légales
              </Link>
              <Link
                to="/politique-confidentialite"
                className="hover:text-[#073D37] dark:hover:text-white transition-colors"
              >
                Politique de confidentialité
              </Link>

              {/* Discreet Light / Dark Mode Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#073D37]/18 dark:border-[#E4DDD2]/20 bg-white/70 dark:bg-[#052E29] text-[#073D37] dark:text-[#E4DDD2] hover:border-[#ED6F2C] hover:text-[#ED6F2C] transition-colors duration-200 cursor-pointer"
                aria-label={isDark ? 'Passer en mode clair' : 'Passer en mode sombre'}
              >
                {isDark ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-[#ED6F2C]" />
                    <span>Mode clair</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-[#ED6F2C]" />
                    <span>Mode sombre</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
