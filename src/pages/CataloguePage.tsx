import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  FileText,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  PRODUCTION_POLES,
  type BootstrapData,
  type ProductItem,
} from '../types.ts';
import {
  getPublicCardDescription,
  getPublicProductPriceLabel,
  resolveProductPoleIllustration,
} from '../utils/productPublic.ts';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import { StudioBackdrop } from '../components/StudioBackdrop.tsx';
import { Reveal, SplitTextReveal } from '../components/MotionPrimitives.tsx';
import { useQuoteSelection } from '../context/QuoteSelectionContext.tsx';

interface CataloguePageProps {
  data: BootstrapData;
  onOpenPdf: () => void;
}

const PAGE_SIZE = 12;

export function CataloguePage({ data, onOpenPdf }: CataloguePageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = searchParams.get('cat');
  const initialPole = searchParams.get('pole');
  const initialSubcategory = searchParams.get('sub');

  const [selectedPoleId, setSelectedPoleId] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [addedId, setAddedId] = useState<string | null>(null);
  const { addProduct } = useQuoteSelection();

  const polesList = useMemo(() => {
    if (data.poles && data.poles.length > 0) {
      return data.poles.map((pole) => ({
        id: pole.id,
        number: pole.number,
        title: pole.title,
        adminImageKey: pole.adminImageKey,
        catalogueCategories: pole.catalogueCategories || [],
      }));
    }
    return PRODUCTION_POLES.map((pole) => ({
      id: pole.id,
      number: pole.number,
      title: pole.title,
      adminImageKey: pole.adminImageKey,
      catalogueCategories: pole.catalogueCategories || [],
    }));
  }, [data.poles]);

  useEffect(() => {
    const nextPoleId =
      initialPole && polesList.some((p) => p.id === initialPole) ? initialPole : 'all';
    setSelectedPoleId(nextPoleId);

    if (initialCategory) {
      const matchedCat = data.categories.find(
        (c) =>
          (c.name === initialCategory || c.slug === initialCategory) &&
          (nextPoleId === 'all' || !c.poleId || c.poleId === nextPoleId),
      );
      if (matchedCat) {
        setSelectedCategory(matchedCat.name);
        setSelectedSubcategory(initialSubcategory || 'all');
        return;
      }
    }

    setSelectedCategory('all');
    setSelectedSubcategory('all');
  }, [initialCategory, initialPole, initialSubcategory, data.categories, polesList]);

  const activePole = useMemo(
    () => polesList.find((p) => p.id === selectedPoleId) || null,
    [polesList, selectedPoleId],
  );

  const poleCategorySet = useMemo(() => {
    if (!activePole) return null;
    const allowed = new Set<string>();
    for (const cat of data.categories) {
      if (cat.poleId) {
        if (cat.poleId === activePole.id) {
          allowed.add(cat.name);
        }
      } else if (activePole.catalogueCategories.includes(cat.name)) {
        allowed.add(cat.name);
      }
    }
    for (const catName of activePole.catalogueCategories) {
      const registeredCat = data.categories.find((c) => c.name === catName);
      if (!registeredCat || !registeredCat.poleId || registeredCat.poleId === activePole.id) {
        allowed.add(catName);
      }
    }
    return allowed;
  }, [data.categories, activePole]);

  const categoriesForPole = useMemo(() => {
    if (!poleCategorySet) {
      return data.categories;
    }
    return data.categories.filter((cat) => poleCategorySet.has(cat.name));
  }, [data.categories, poleCategorySet]);

  const publishedProducts = useMemo(
    () => data.products.filter((product) => Boolean(product.published)),
    [data.products],
  );

  const selectedCategoryObj = useMemo(
    () =>
      selectedCategory === 'all'
        ? null
        : categoriesForPole.find((c) => c.name === selectedCategory) ||
          data.categories.find((c) => c.name === selectedCategory) ||
          null,
    [selectedCategory, categoriesForPole, data.categories],
  );

  const availableSubcategories = useMemo(() => {
    if (selectedCategory === 'all') {
      return [];
    }
    const subs = new Set<string>();
    if (selectedCategoryObj && Array.isArray(selectedCategoryObj.subcategories)) {
      for (const s of selectedCategoryObj.subcategories) {
        const trimmed = s.trim();
        if (trimmed) subs.add(trimmed);
      }
    }
    for (const p of publishedProducts) {
      if (p.category === selectedCategory && p.subcategory && p.subcategory.trim()) {
        subs.add(p.subcategory.trim());
      }
    }
    return Array.from(subs);
  }, [selectedCategory, selectedCategoryObj, publishedProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedProducts.filter((product) => {
      const matchesPole = !poleCategorySet || poleCategorySet.has(product.category);
      const matchesCat = selectedCategory === 'all' || product.category === selectedCategory;
      const matchesSub =
        selectedSubcategory === 'all' || product.subcategory === selectedSubcategory;
      const matchesQuery =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.code.toLowerCase().includes(q) ||
        product.description.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        (product.subcategory || '').toLowerCase().includes(q);
      return matchesPole && matchesCat && matchesSub && matchesQuery;
    });
  }, [
    publishedProducts,
    poleCategorySet,
    selectedCategory,
    selectedSubcategory,
    searchQuery,
  ]);

  const paginatedProducts = filteredProducts.slice(0, visibleCount);
  const hasMore = visibleCount < filteredProducts.length;
  const remainingCount = filteredProducts.length - paginatedProducts.length;

  const hasActiveFilters =
    selectedPoleId !== 'all' ||
    selectedCategory !== 'all' ||
    selectedSubcategory !== 'all' ||
    searchQuery.trim().length > 0;

  const syncQueryParams = (poleId: string, cat: string, sub: string) => {
    const next = new URLSearchParams();
    if (poleId !== 'all') next.set('pole', poleId);
    if (cat !== 'all') next.set('cat', cat);
    if (sub !== 'all') next.set('sub', sub);
    setSearchParams(next, { replace: true });
  };

  const handlePoleChange = (poleId: string) => {
    setSelectedPoleId(poleId);
    setSelectedCategory('all');
    setSelectedSubcategory('all');
    setVisibleCount(PAGE_SIZE);
    syncQueryParams(poleId, 'all', 'all');
  };

  const handleCategoryChange = (cat: string) => {
    setSelectedCategory(cat);
    setSelectedSubcategory('all');
    setVisibleCount(PAGE_SIZE);
    syncQueryParams(selectedPoleId, cat, 'all');
  };

  const handleSubcategoryChange = (sub: string) => {
    setSelectedSubcategory(sub);
    setVisibleCount(PAGE_SIZE);
    syncQueryParams(selectedPoleId, selectedCategory, sub);
  };

  const handleAdd = (product: ProductItem) => {
    addProduct(product, 1);
    setAddedId(product.id);
    setTimeout(() => {
      setAddedId((curr) => (curr === product.id ? null : curr));
    }, 1500);
  };

  const resetAllFilters = () => {
    setSelectedPoleId('all');
    setSelectedCategory('all');
    setSelectedSubcategory('all');
    setSearchQuery('');
    setVisibleCount(PAGE_SIZE);
    setSearchParams({}, { replace: true });
  };

  const emptyHeadline = searchQuery.trim()
    ? 'Aucun article ne correspond à votre recherche'
    : selectedSubcategory !== 'all'
      ? `Aucun article publié dans « ${selectedSubcategory} » pour le moment`
      : selectedCategory !== 'all'
        ? `Aucun article publié dans « ${selectedCategory} » pour le moment`
        : activePole
          ? `Aucun article publié dans le Pôle ${activePole.number} — ${activePole.title} pour le moment`
          : 'Aucun article publié dans le catalogue pour le moment';

  return (
    <div className="bg-[#F7F5F0] text-[#102825] dark:bg-[#073D37] dark:text-[#E4DDD2] min-h-[75vh] transition-colors duration-300">
      {/* Header Banner */}
      <section className="relative overflow-hidden">
        <StudioBackdrop variant="emerald" />

        <div className="relative z-10 max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 py-14 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_auto] gap-8 lg:gap-12 items-end">
            <div className="space-y-4 min-w-0">
              <Reveal immediate>
                <p className="type-kicker text-[#ED6F2C]">
                  Catalogue interactif 2027
                </p>
              </Reveal>
              <SplitTextReveal
                as="h1"
                immediate
                text={"Articles & supports\npersonnalisables."}
                className="type-hero text-[#073D37] dark:text-white max-w-[16ch]"
              />
              <Reveal immediate delay={0.1}>
                <p className="type-intro text-[#102825]/82 dark:text-[#E4DDD2]/85 max-w-2xl">
                  Filtrez par pôle de production, catégorie ou sous-catégorie, recherchez par nom ou référence, ajoutez vos articles à votre sélection et envoyez une demande de devis globale sans engagement.
                </p>
              </Reveal>
            </div>

            <div className="flex flex-wrap gap-3 shrink-0">
              <button
                type="button"
                onClick={onOpenPdf}
                className="font-display inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#ED6F2C] text-white text-sm font-bold hover:bg-[#d85f1f] shadow-sm transition-colors duration-200 cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                <span>Consulter le catalogue complet 2027</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Filter & Search Toolbar — Hierarchical Dropdowns Preserved */}
      <section aria-label="Filtres du catalogue" className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10">
        <div className="rounded-2xl bg-white dark:bg-[#052E29] border border-[#073D37]/10 dark:border-white/12 p-5 sm:p-6 space-y-4 shadow-[0_14px_40px_-24px_rgba(4,28,25,0.35)]">
          {/* Search Bar + Counter + Discreet Reset */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5">
            <div className="relative flex-1 max-w-lg">
              <Search className="w-4 h-4 text-[#102825]/45 dark:text-[#E4DDD2]/55 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                placeholder="Rechercher par nom ou référence SKU..."
                className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-[#073D37]/15 dark:border-white/16 bg-[#F7F5F0] dark:bg-[#042521] text-sm text-[#102825] dark:text-white placeholder:text-[#102825]/45 dark:placeholder:text-[#E4DDD2]/45 focus:outline-none focus:border-[#ED6F2C] transition-colors duration-200"
                aria-label="Rechercher un article par nom ou référence SKU"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setVisibleCount(PAGE_SIZE);
                  }}
                  aria-label="Effacer la recherche"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-[#102825]/55 dark:text-[#E4DDD2]/55 hover:text-[#ED6F2C] transition-colors duration-150 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <p
                className="text-xs font-semibold text-[#073D37]/80 dark:text-[#E4DDD2]/82 tabular-nums"
                aria-live="polite"
              >
                {filteredProducts.length === 0
                  ? '0 article correspondant'
                  : filteredProducts.length === 1
                    ? '1 article correspondant'
                    : `${filteredProducts.length.toLocaleString('fr-FR')} articles correspondants`}
              </p>

              <button
                type="button"
                onClick={resetAllFilters}
                disabled={!hasActiveFilters}
                className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors duration-200 ${
                  hasActiveFilters
                    ? 'text-[#073D37] dark:text-[#E4DDD2]/85 hover:text-[#ED6F2C] cursor-pointer'
                    : 'text-[#102825]/35 dark:text-[#E4DDD2]/35 cursor-default'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Réinitialiser les filtres</span>
              </button>
            </div>
          </div>

          {/* 3 Dependent Hierarchical Dropdowns */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-2 border-t border-[#073D37]/10 dark:border-white/10">
            <div>
              <label
                htmlFor="catalogue-pole-filter"
                className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#073D37]/70 dark:text-[#E4DDD2]/72 mb-1.5"
              >
                Pôle de production
              </label>
              <div className="relative">
                <select
                  id="catalogue-pole-filter"
                  value={selectedPoleId}
                  onChange={(e) => handlePoleChange(e.target.value)}
                  className="w-full appearance-none pl-3.5 pr-9 py-2.5 rounded-xl border border-[#073D37]/15 dark:border-white/16 bg-[#F7F5F0] dark:bg-[#042521] text-sm text-[#102825] dark:text-white hover:border-[#ED6F2C]/60 focus:outline-none focus:border-[#ED6F2C] transition-colors duration-200 cursor-pointer"
                >
                  <option value="all">Tous les pôles</option>
                  {polesList.map((pole) => (
                    <option key={pole.id} value={pole.id}>
                      {pole.number} · {pole.title}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#073D37]/60 dark:text-[#E4DDD2]/60 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div>
              <label
                htmlFor="catalogue-category-filter"
                className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#073D37]/70 dark:text-[#E4DDD2]/72 mb-1.5"
              >
                Catégorie
              </label>
              <div className="relative">
                <select
                  id="catalogue-category-filter"
                  value={selectedCategory}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full appearance-none pl-3.5 pr-9 py-2.5 rounded-xl border border-[#073D37]/15 dark:border-white/16 bg-[#F7F5F0] dark:bg-[#042521] text-sm text-[#102825] dark:text-white hover:border-[#ED6F2C]/60 focus:outline-none focus:border-[#ED6F2C] transition-colors duration-200 cursor-pointer"
                >
                  <option value="all">Toutes les catégories</option>
                  {categoriesForPole.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#073D37]/60 dark:text-[#E4DDD2]/60 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div>
              <label
                htmlFor="catalogue-subcategory-filter"
                className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#073D37]/70 dark:text-[#E4DDD2]/72 mb-1.5"
              >
                Sous-catégorie
              </label>
              <div className="relative">
                <select
                  id="catalogue-subcategory-filter"
                  value={selectedSubcategory}
                  onChange={(e) => handleSubcategoryChange(e.target.value)}
                  disabled={selectedCategory === 'all' || availableSubcategories.length === 0}
                  className="w-full appearance-none pl-3.5 pr-9 py-2.5 rounded-xl border border-[#073D37]/15 dark:border-white/16 bg-[#F7F5F0] dark:bg-[#042521] text-sm text-[#102825] dark:text-white hover:border-[#ED6F2C]/60 focus:outline-none focus:border-[#ED6F2C] transition-colors duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <option value="all">Toutes les sous-catégories</option>
                  {availableSubcategories.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#073D37]/60 dark:text-[#E4DDD2]/60 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product Grid */}
      <section className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10 py-12 pb-20">
        {paginatedProducts.length > 0 ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 transition-opacity duration-200">
              {paginatedProducts.map((product) => {
                const poleIllustration = resolveProductPoleIllustration(
                  product.category,
                  data.categories,
                  data.poles,
                );
                const publicDescription = getPublicCardDescription(product);
                const publicPrice = getPublicProductPriceLabel(product);
                return (
                  <article
                    key={product.id}
                    className="group bg-white dark:bg-[#052E29] rounded-3xl border border-[#073D37]/10 dark:border-white/12 overflow-hidden flex flex-col hover:-translate-y-1.5 hover:border-[#ED6F2C]/45 hover:shadow-[0_22px_48px_-24px_rgba(4,28,25,0.48)] transition-all duration-300 ease-out shadow-sm"
                  >
                    <Link to={`/catalogue/${product.id}`} className="block overflow-hidden">
                      <ImageWithFallback
                        key={`${product.id}-${product.imageUrl || 'illus'}`}
                        src={product.imageUrl}
                        editorialVariant={poleIllustration}
                        alt={product.name}
                        imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                      />
                    </Link>

                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-[#102825]/65 dark:text-[#E4DDD2]/65">
                          <span className="font-display tabular-nums font-semibold text-[#ED6F2C] shrink-0">
                            {product.code}
                          </span>
                          <span className="truncate">{product.category}</span>
                        </div>

                        {product.subcategory && (
                          <p className="text-[11px] text-[#102825]/55 dark:text-[#E4DDD2]/55 truncate mt-0.5">
                            {product.subcategory}
                          </p>
                        )}

                        <Link to={`/catalogue/${product.id}`}>
                          <h2 className="font-display font-bold text-base text-[#073D37] dark:text-white mt-1.5 group-hover:text-[#ED6F2C] transition-colors duration-200">
                            {product.name}
                          </h2>
                        </Link>

                        <p className="text-xs text-[#102825]/76 dark:text-[#E4DDD2]/78 mt-2 line-clamp-2 leading-relaxed">
                          {publicDescription}
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-[#073D37]/10 dark:border-white/10 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#102825] dark:text-[#E4DDD2]">
                            {publicPrice}
                          </span>
                          <Link
                            to={`/catalogue/${product.id}`}
                            className="font-semibold text-[#ED6F2C] hover:underline"
                          >
                            Voir la fiche
                          </Link>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleAdd(product)}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-[#ED6F2C] text-white text-xs font-semibold hover:bg-[#d85f1f] transition-colors duration-200 cursor-pointer"
                        >
                          {addedId === product.id ? (
                            <>
                              <CheckCircle2 className="w-4 h-4 text-white" />
                              <span>Ajouté à ma demande</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-4 h-4" />
                              <span>Ajouter à ma demande</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {hasMore && (
              <div className="mt-10 text-center space-y-2">
                <p className="text-xs text-[#102825]/65 dark:text-[#E4DDD2]/65 tabular-nums">
                  Affichage de {paginatedProducts.length.toLocaleString('fr-FR')} sur{' '}
                  {filteredProducts.length.toLocaleString('fr-FR')} articles
                </p>
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="px-6 py-3 rounded-full border border-[#073D37]/20 dark:border-white/25 bg-white dark:bg-[#052E29] text-sm font-semibold text-[#073D37] dark:text-white hover:bg-[#ED6F2C] hover:text-white hover:border-[#ED6F2C] transition-colors duration-200 cursor-pointer"
                >
                  Afficher plus d&apos;articles ({remainingCount.toLocaleString('fr-FR')} restant
                  {remainingCount > 1 ? 's' : ''})
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="bg-white dark:bg-[#052E29] rounded-2xl border border-[#073D37]/12 dark:border-white/12 p-10 text-center max-w-2xl mx-auto shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-[#F7F5F0] dark:bg-[#042521] border border-[#073D37]/12 dark:border-white/12 flex items-center justify-center text-[#ED6F2C] mx-auto mb-4">
              <FileText className="w-6 h-6" />
            </div>
            <h2 className="font-display font-bold text-xl text-[#073D37] dark:text-white">
              {emptyHeadline}
            </h2>
            <p className="text-sm text-[#102825]/76 dark:text-[#E4DDD2]/80 mt-2 leading-relaxed">
              {hasActiveFilters
                ? 'Essayez une autre sélection, vérifiez la référence SKU ou réinitialisez les filtres pour consulter tous les articles publiés.'
                : 'Les articles officiels du Catalogue 2027 publiés depuis l’administration apparaîtront ici. Vous pouvez consulter le PDF complet ou nous adresser directement votre besoin sur mesure.'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-4 py-2.5 rounded-full border border-[#073D37]/20 dark:border-white/25 text-sm font-medium text-[#073D37] dark:text-[#E4DDD2] hover:border-[#ED6F2C] transition-colors duration-200 cursor-pointer"
                >
                  Réinitialiser les filtres
                </button>
              )}
              <button
                type="button"
                onClick={onOpenPdf}
                className="px-5 py-2.5 rounded-full bg-[#073D37] dark:bg-[#042521] border border-white/15 text-white text-sm font-semibold hover:bg-[#052E29] transition-colors duration-200 cursor-pointer"
              >
                Consulter le catalogue complet 2027
              </button>
              <Link
                to={`/devis${activePole ? `?service=${encodeURIComponent(activePole.title)}` : selectedCategory !== 'all' ? `?service=${encodeURIComponent(selectedCategory)}` : ''}`}
                className="px-5 py-2.5 rounded-full bg-[#ED6F2C] text-white text-sm font-semibold hover:bg-[#d85f1f] transition-colors duration-200"
              >
                Demander un devis sur mesure
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
