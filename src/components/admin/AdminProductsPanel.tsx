import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  ImageOff,
  Loader2,
  Package,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AdminProductsQueryResult,
  AdminProductsStats,
  CategoryItem,
  MediaAssetItem,
  MediaFolder,
  PoleConfigItem,
  ProductItem,
  ProductSortOption,
} from '../../types.ts';

interface AdminProductsPanelProps {
  categories: CategoryItem[];
  poles: PoleConfigItem[];
  initialStats?: AdminProductsStats;
  fileStorageAvailable: boolean;
  onOpenMediaPicker: (folder: MediaFolder, cb: (asset: MediaAssetItem) => void) => void;
  onUploadSingle: (file: File, folder: MediaFolder) => Promise<MediaAssetItem | null>;
  onNotify: (type: 'ok' | 'err', text: string) => void;
  onStatsSync: (stats: AdminProductsStats) => void;
  onPublicDataChanged: () => void;
}

type PublishedFilter = 'all' | 'published' | 'draft';
type VerificationFilter = 'all' | 'needs_verification' | 'verified';
type PhotoFilter = 'all' | 'with_photo' | 'without_photo';

const EMPTY_STATS: AdminProductsStats = {
  total: 0,
  published: 0,
  draft: 0,
  needsVerification: 0,
  withoutPhoto: 0,
};

function buildPageRange(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) pages.push('ellipsis');
  for (let p = left; p <= right; p += 1) {
    pages.push(p);
  }
  if (right < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

export function AdminProductsPanel({
  categories,
  poles,
  initialStats,
  fileStorageAvailable,
  onOpenMediaPicker,
  onUploadSingle,
  onNotify,
  onStatsSync,
  onPublicDataChanged,
}: AdminProductsPanelProps) {
  // Query / filter state
  const [poleFilter, setPoleFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [subcategoryFilter, setSubcategoryFilter] = useState<string>('all');
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedQuery, setDebouncedQuery] = useState<string>('');
  const [publishedFilter, setPublishedFilter] = useState<PublishedFilter>('all');
  const [verificationFilter, setVerificationFilter] = useState<VerificationFilter>('all');
  const [photoFilter, setPhotoFilter] = useState<PhotoFilter>('all');
  const [sortBy, setSortBy] = useState<ProductSortOption>('created_desc');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<25 | 50 | 100>(25);

  // Server data state
  const [items, setItems] = useState<ProductItem[]>([]);
  const [totalFiltered, setTotalFiltered] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [stats, setStats] = useState<AdminProductsStats>(initialStats || EMPTY_STATS);
  const [subcategoriesByCategory, setSubcategoriesByCategory] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>('');
  const [busyRowId, setBusyRowId] = useState<string | null>(null);

  // Progressive Create / Edit Drawer state
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [savingProduct, setSavingProduct] = useState<boolean>(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [formPoleHelper, setFormPoleHelper] = useState<string>('all');
  const [prodCode, setProdCode] = useState('');
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState('');
  const [prodSubcategory, setProdSubcategory] = useState('');
  const [prodDescription, setProdDescription] = useState('');
  const [prodMaterials, setProdMaterials] = useState('');
  const [prodCustom, setProdCustom] = useState('');
  const [prodImageUrl, setProdImageUrl] = useState('');
  const [prodMediaAssetId, setProdMediaAssetId] = useState('');
  const [prodShowPrice, setProdShowPrice] = useState(false);
  const [prodPriceAmount, setProdPriceAmount] = useState('');
  const [prodCurrency, setProdCurrency] = useState('MGA');
  const [prodPriceUnit, setProdPriceUnit] = useState('/ unité');
  const [prodPriceLabel, setProdPriceLabel] = useState('Prix sur devis');
  const [prodMinOrderQty, setProdMinOrderQty] = useState('');
  const [prodPublished, setProdPublished] = useState(false);
  const [prodFeatured, setProdFeatured] = useState(false);
  const [prodIsDemo, setProdIsDemo] = useState(false);
  const [prodNeedsVerification, setProdNeedsVerification] = useState(false);
  const [prodVerificationNote, setProdVerificationNote] = useState('');

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<ProductItem | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  const requestSeqRef = useRef(0);

  // Debounce instant search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Pole lookup by ID and by Category Name (using D1 categories + poles directly)
  const poleById = useMemo(() => {
    const map = new Map<string, PoleConfigItem>();
    for (const p of poles) map.set(p.id, p);
    return map;
  }, [poles]);

  const categoryToPole = useMemo(() => {
    const map = new Map<string, PoleConfigItem>();
    for (const cat of categories) {
      if (cat.poleId && poleById.has(cat.poleId)) {
        map.set(cat.name, poleById.get(cat.poleId)!);
        continue;
      }
      const matchedPole = poles.find((p) => p.catalogueCategories.includes(cat.name));
      if (matchedPole) map.set(cat.name, matchedPole);
    }
    for (const p of poles) {
      for (const catName of p.catalogueCategories) {
        if (!map.has(catName)) {
          map.set(catName, p);
        }
      }
    }
    return map;
  }, [categories, poles, poleById]);

  // Dependent Category options for selected Pole
  const categoriesForSelectedPole = useMemo(() => {
    if (poleFilter === 'all') return categories;
    const selectedPole = poleById.get(poleFilter);
    return categories.filter((c) =>
      c.poleId
        ? c.poleId === poleFilter
        : Boolean(selectedPole?.catalogueCategories.includes(c.name)),
    );
  }, [categories, poleFilter, poleById]);

  // Dependent Subcategory options for selected Category
  const subcategoriesForSelectedCategory = useMemo(() => {
    if (categoryFilter === 'all') return [];
    const fromServer = subcategoriesByCategory[categoryFilter];
    if (fromServer && fromServer.length > 0) return fromServer;
    const cat = categories.find((c) => c.name === categoryFilter);
    return cat?.subcategories || [];
  }, [categoryFilter, categories, subcategoriesByCategory]);

  // Fetch paginated & filtered products from D1 / SQLite backend
  const fetchProducts = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setLoadError('');

    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        poleId: poleFilter,
        category: categoryFilter,
        subcategory: subcategoryFilter,
        q: debouncedQuery,
        published: publishedFilter,
        verification: verificationFilter,
        photo: photoFilter,
        sort: sortBy,
      });

      const res = await fetch(`/api/admin/products?${qs.toString()}`);
      const json = (await res.json()) as AdminProductsQueryResult & { error?: string };
      if (seq !== requestSeqRef.current) return;

      if (!res.ok) {
        setLoadError(json.error || 'Impossible de charger les articles.');
        return;
      }

      setItems(json.items || []);
      setTotalFiltered(json.totalFiltered ?? 0);
      setTotalPages(json.totalPages ?? 1);
      if (json.page && json.page !== page) {
        setPage(json.page);
      }
      if (json.stats) {
        setStats(json.stats);
        onStatsSync(json.stats);
      }
      if (json.subcategoriesByCategory) {
        setSubcategoriesByCategory(json.subcategoriesByCategory);
      }
    } catch {
      if (seq === requestSeqRef.current) {
        setLoadError('Erreur réseau lors du chargement des articles.');
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [
    page,
    pageSize,
    poleFilter,
    categoryFilter,
    subcategoryFilter,
    debouncedQuery,
    publishedFilter,
    verificationFilter,
    photoFilter,
    sortBy,
    onStatsSync,
  ]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Escape key closes drawer / delete modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (deleteTarget && !deleting) setDeleteTarget(null);
        else if (drawerOpen && !savingProduct) setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteTarget, deleting, drawerOpen, savingProduct]);

  const handlePoleChange = (nextPole: string) => {
    setPoleFilter(nextPole);
    setCategoryFilter('all');
    setSubcategoryFilter('all');
    setPage(1);
  };

  const handleCategoryChange = (nextCategory: string) => {
    setCategoryFilter(nextCategory);
    setSubcategoryFilter('all');
    setPage(1);
  };

  const handleSubcategoryChange = (nextSub: string) => {
    setSubcategoryFilter(nextSub);
    setPage(1);
  };

  const hasActiveFilters =
    poleFilter !== 'all' ||
    categoryFilter !== 'all' ||
    subcategoryFilter !== 'all' ||
    searchInput.trim() !== '' ||
    publishedFilter !== 'all' ||
    verificationFilter !== 'all' ||
    photoFilter !== 'all';

  const resetAllFilters = () => {
    setPoleFilter('all');
    setCategoryFilter('all');
    setSubcategoryFilter('all');
    setSearchInput('');
    setDebouncedQuery('');
    setPublishedFilter('all');
    setVerificationFilter('all');
    setPhotoFilter('all');
    setPage(1);
  };

  // ---------- PROGRESSIVE CREATE / EDIT DRAWER ----------
  const openCreateDrawer = () => {
    const defaultCategory =
      categoryFilter !== 'all'
        ? categoryFilter
        : categoriesForSelectedPole[0]?.name || categories[0]?.name || '';
    const defaultPole = categoryToPole.get(defaultCategory)?.id || (poleFilter !== 'all' ? poleFilter : 'all');

    setEditingProduct(null);
    setFormPoleHelper(defaultPole);
    setProdCode('');
    setProdName('');
    setProdCategory(defaultCategory);
    setProdSubcategory(subcategoryFilter !== 'all' ? subcategoryFilter : '');
    setProdDescription('');
    setProdMaterials('');
    setProdCustom('');
    setProdImageUrl('');
    setProdMediaAssetId('');
    setProdShowPrice(false);
    setProdPriceAmount('');
    setProdCurrency('MGA');
    setProdPriceUnit('/ unité');
    setProdPriceLabel('Prix sur devis');
    setProdMinOrderQty('');
    // Default new items to Brouillon for progressive review & publication
    setProdPublished(false);
    setProdFeatured(false);
    setProdIsDemo(false);
    setProdNeedsVerification(false);
    setProdVerificationNote('');
    setDrawerOpen(true);
  };

  const openEditDrawer = (p: ProductItem) => {
    const matchedPole = categoryToPole.get(p.category);
    setEditingProduct(p);
    setFormPoleHelper(matchedPole?.id || 'all');
    setProdCode(p.code);
    setProdName(p.name);
    setProdCategory(p.category);
    setProdSubcategory(p.subcategory || '');
    setProdDescription(p.description || '');
    setProdMaterials((p.materials || []).join(', '));
    setProdCustom((p.customizationOptions || []).join(', '));
    setProdImageUrl(p.imageUrl || '');
    setProdMediaAssetId(p.mediaAssetId || '');
    setProdShowPrice(Boolean(p.showPrice));
    setProdPriceAmount(
      p.priceAmount !== null && p.priceAmount !== undefined ? String(p.priceAmount) : '',
    );
    setProdCurrency(p.currency || 'MGA');
    setProdPriceUnit(p.priceUnit || '/ unité');
    setProdPriceLabel(p.priceLabel || 'Prix sur devis');
    setProdMinOrderQty(p.minOrderQty ? String(p.minOrderQty) : '');
    // Preserve exact publication status (NEVER auto-publish on edit)
    setProdPublished(Boolean(p.published));
    setProdFeatured(Boolean(p.featured));
    setProdIsDemo(Boolean(p.isDemo));
    setProdNeedsVerification(Boolean(p.needsVerification));
    setProdVerificationNote(p.verificationNote || '');
    setDrawerOpen(true);
  };

  const formCategoriesList = useMemo(() => {
    if (formPoleHelper === 'all') return categories;
    const selectedPole = poleById.get(formPoleHelper);
    const filtered = categories.filter((c) =>
      c.poleId
        ? c.poleId === formPoleHelper
        : Boolean(selectedPole?.catalogueCategories.includes(c.name)),
    );
    return filtered.length > 0 ? filtered : categories;
  }, [categories, formPoleHelper, poleById]);

  const formSubcategoriesList = useMemo(() => {
    if (!prodCategory) return [];
    const fromServer = subcategoriesByCategory[prodCategory];
    if (fromServer && fromServer.length > 0) return fromServer;
    const cat = categories.find((c) => c.name === prodCategory);
    return cat?.subcategories || [];
  }, [prodCategory, categories, subcategoriesByCategory]);

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!prodCode.trim() || !prodName.trim() || !prodCategory.trim()) {
      onNotify('err', 'Le code référence, le nom et la catégorie sont requis.');
      return;
    }
    if (prodShowPrice && (!prodPriceAmount.trim() || Number.isNaN(Number(prodPriceAmount)))) {
      onNotify('err', 'Veuillez saisir un montant numérique valide ou choisir « Prix sur devis ».');
      return;
    }

    setSavingProduct(true);
    try {
      const parsedAmount =
        prodShowPrice && prodPriceAmount.trim() !== '' ? Number(prodPriceAmount) : null;

      const payload = {
        code: prodCode.trim(),
        name: prodName.trim(),
        category: prodCategory.trim(),
        subcategory: prodSubcategory.trim(),
        description: prodDescription.trim(),
        materials: prodMaterials
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        customizationOptions: prodCustom
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        imageUrl: prodImageUrl.trim(),
        mediaAssetId: prodMediaAssetId.trim(),
        showPrice: prodShowPrice,
        priceAmount: parsedAmount,
        currency: prodCurrency || 'MGA',
        priceUnit: prodShowPrice ? prodPriceUnit.trim() : '',
        priceLabel: prodShowPrice ? '' : prodPriceLabel.trim() || 'Prix sur devis',
        minOrderQty: prodMinOrderQty.trim() ? Number(prodMinOrderQty) : null,
        // Strictly preserve the explicit checkbox value; never auto-publish on edit
        published: editingProduct ? prodPublished : prodPublished,
        featured: prodFeatured,
        isDemo: prodIsDemo,
        needsVerification: prodNeedsVerification,
        verificationNote: prodNeedsVerification ? prodVerificationNote.trim() : '',
      };

      const url = editingProduct
        ? `/api/admin/products/${editingProduct.id}`
        : '/api/admin/products';
      const method = editingProduct ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        onNotify('err', json.error || "Erreur lors de l'enregistrement de l'article.");
        return;
      }

      onNotify(
        'ok',
        editingProduct
          ? `Article ${payload.code} mis à jour (${payload.published ? 'Publié' : 'Brouillon conservé'}).`
          : `Article ${payload.code} ajouté (${payload.published ? 'Publié' : 'Brouillon'}).`,
      );
      setDrawerOpen(false);
      setEditingProduct(null);
      await fetchProducts();
      onPublicDataChanged();
    } finally {
      setSavingProduct(false);
    }
  };

  const handleTogglePublished = async (p: ProductItem) => {
    setBusyRowId(p.id);
    try {
      const nextPublished = !p.published;
      const res = await fetch(`/api/admin/products/${p.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ published: nextPublished }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        onNotify('err', err.error || 'Impossible de modifier le statut de publication.');
        return;
      }
      onNotify(
        'ok',
        nextPublished
          ? `Article ${p.code} publié sur le catalogue public.`
          : `Article ${p.code} repassé en brouillon.`,
      );
      await fetchProducts();
      onPublicDataChanged();
    } finally {
      setBusyRowId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/products/${deleteTarget.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        onNotify('err', err.error || "Impossible de supprimer l'article.");
        return;
      }
      onNotify('ok', `Article ${deleteTarget.code} supprimé.`);
      setDeleteTarget(null);
      await fetchProducts();
      onPublicDataChanged();
    } finally {
      setDeleting(false);
    }
  };

  const startIndex = totalFiltered === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(page * pageSize, totalFiltered);
  const pageNumbers = buildPageRange(page, totalPages);

  return (
    <div className="space-y-5">
      {/* TOP REAL-DB KPI SUMMARY STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => {
            setPublishedFilter('all');
            setVerificationFilter('all');
            setPhotoFilter('all');
            setPage(1);
          }}
          className={`text-left bg-white rounded-lg border p-4 transition-colors cursor-pointer ${
            publishedFilter === 'all' && verificationFilter === 'all' && photoFilter === 'all'
              ? 'border-[#073D37] ring-1 ring-[#073D37]/15'
              : 'border-[#073D37]/12 hover:border-[#073D37]/30'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#073D37]/65">
            Total articles
          </p>
          <p className="font-display font-bold text-2xl text-[#073D37] mt-1 tabular-nums">
            {stats.total.toLocaleString('fr-FR')}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setPublishedFilter((prev) => (prev === 'published' ? 'all' : 'published'));
            setPage(1);
          }}
          className={`text-left bg-white rounded-lg border p-4 transition-colors cursor-pointer ${
            publishedFilter === 'published'
              ? 'border-emerald-700 ring-1 ring-emerald-700/20'
              : 'border-[#073D37]/12 hover:border-[#073D37]/30'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800/80">
            Articles publiés
          </p>
          <p className="font-display font-bold text-2xl text-emerald-800 mt-1 tabular-nums">
            {stats.published.toLocaleString('fr-FR')}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setPublishedFilter((prev) => (prev === 'draft' ? 'all' : 'draft'));
            setPage(1);
          }}
          className={`text-left bg-white rounded-lg border p-4 transition-colors cursor-pointer ${
            publishedFilter === 'draft'
              ? 'border-[#073D37] ring-1 ring-[#073D37]/20'
              : 'border-[#073D37]/12 hover:border-[#073D37]/30'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#073D37]/65">
            En brouillon
          </p>
          <p className="font-display font-bold text-2xl text-[#073D37] mt-1 tabular-nums">
            {stats.draft.toLocaleString('fr-FR')}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setVerificationFilter((prev) =>
              prev === 'needs_verification' ? 'all' : 'needs_verification',
            );
            setPage(1);
          }}
          className={`text-left bg-white rounded-lg border p-4 transition-colors cursor-pointer ${
            verificationFilter === 'needs_verification'
              ? 'border-amber-700 ring-1 ring-amber-700/20'
              : 'border-[#073D37]/12 hover:border-[#073D37]/30'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
            À vérifier
          </p>
          <p className="font-display font-bold text-2xl text-amber-800 mt-1 tabular-nums">
            {stats.needsVerification.toLocaleString('fr-FR')}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setPhotoFilter((prev) => (prev === 'without_photo' ? 'all' : 'without_photo'));
            setPage(1);
          }}
          className={`col-span-2 sm:col-span-1 text-left bg-white rounded-lg border p-4 transition-colors cursor-pointer ${
            photoFilter === 'without_photo'
              ? 'border-[#ED6F2C] ring-1 ring-[#ED6F2C]/25'
              : 'border-[#073D37]/12 hover:border-[#073D37]/30'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#ED6F2C]">
            Sans photo
          </p>
          <p className="font-display font-bold text-2xl text-[#ED6F2C] mt-1 tabular-nums">
            {stats.withoutPhoto.toLocaleString('fr-FR')}
          </p>
        </button>
      </div>

      {/* MAIN CATALOG WORKSPACE CARD */}
      <div className="bg-white rounded-lg border border-[#073D37]/12 overflow-hidden">
        {/* Header Bar */}
        <div className="px-5 py-4 border-b border-[#073D37]/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg text-[#073D37] flex items-center gap-2">
              <Package className="w-5 h-5 text-[#ED6F2C]" />
              <span>Catalogue Produits &amp; Prix</span>
            </h2>
            <p className="text-xs text-[#172824]/70 mt-0.5 tabular-nums">
              {totalFiltered.toLocaleString('fr-FR')} résultat{totalFiltered > 1 ? 's' : ''} sur{' '}
              {stats.total.toLocaleString('fr-FR')} article{stats.total > 1 ? 's' : ''} enregistré
              {stats.total > 1 ? 's' : ''} dans Cloudflare D1
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#073D37]/20 text-xs font-semibold text-[#073D37] hover:bg-[#FAF8F5] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Réinitialiser les filtres</span>
              </button>
            )}
            <button
              type="button"
              onClick={openCreateDrawer}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#ED6F2C] text-white text-xs font-semibold hover:bg-[#d85f1f] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Ajouter un article</span>
            </button>
          </div>
        </div>

        {/* Hierarchical & Multi-Criteria Filter Bar */}
        <div className="px-5 py-4 bg-[#FAF8F5] border-b border-[#073D37]/10 space-y-3">
          {/* Row 1: 3 Dependent Dropdowns (Pôle -> Catégorie -> Sous-catégorie) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="filter-pole"
                className="block text-[11px] font-semibold text-[#073D37]/80 mb-1"
              >
                1. Pôle de production
              </label>
              <select
                id="filter-pole"
                value={poleFilter}
                onChange={(e) => handlePoleChange(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-[#073D37]/20 bg-white text-xs font-medium text-[#073D37] focus:outline-none focus:border-[#073D37]"
              >
                <option value="all">Tous les pôles ({poles.length})</option>
                {poles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.number} · {p.shortTitle}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-category"
                className="block text-[11px] font-semibold text-[#073D37]/80 mb-1"
              >
                2. Catégorie ({categoriesForSelectedPole.length})
              </label>
              <select
                id="filter-category"
                value={categoryFilter}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-[#073D37]/20 bg-white text-xs font-medium text-[#073D37] focus:outline-none focus:border-[#073D37]"
              >
                <option value="all">
                  {poleFilter === 'all'
                    ? `Toutes les catégories (${categories.length})`
                    : `Toutes les catégories du pôle (${categoriesForSelectedPole.length})`}
                </option>
                {categoriesForSelectedPole.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-subcategory"
                className="block text-[11px] font-semibold text-[#073D37]/80 mb-1"
              >
                3. Sous-catégorie{' '}
                {categoryFilter !== 'all' ? `(${subcategoriesForSelectedCategory.length})` : ''}
              </label>
              <select
                id="filter-subcategory"
                value={subcategoryFilter}
                onChange={(e) => handleSubcategoryChange(e.target.value)}
                disabled={categoryFilter === 'all' || subcategoriesForSelectedCategory.length === 0}
                className="w-full px-3 py-2 rounded-md border border-[#073D37]/20 bg-white text-xs font-medium text-[#073D37] focus:outline-none focus:border-[#073D37] disabled:opacity-60 disabled:bg-[#E4DDD2]/25"
              >
                <option value="all">
                  {categoryFilter === 'all'
                    ? 'Toutes (choisir une catégorie)'
                    : subcategoriesForSelectedCategory.length === 0
                      ? 'Toutes (aucune sous-catégorie)'
                      : `Toutes les sous-catégories (${subcategoriesForSelectedCategory.length})`}
                </option>
                {subcategoriesForSelectedCategory.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Instant Search, Status Filters, Sort, Page Size */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-2 lg:col-span-4">
              <label
                htmlFor="filter-search"
                className="block text-[11px] font-semibold text-[#073D37]/80 mb-1"
              >
                Recherche instantanée (SKU ou nom)
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#073D37]/50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="filter-search"
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Ex. : 4E-001, carnet, mug, bois..."
                  className="w-full pl-8 pr-8 py-2 rounded-md border border-[#073D37]/20 bg-white text-xs text-[#073D37] focus:outline-none focus:border-[#073D37]"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput('');
                      setDebouncedQuery('');
                      setPage(1);
                    }}
                    aria-label="Effacer la recherche"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#073D37]/50 hover:text-[#073D37] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="filter-published"
                className="block text-[11px] font-semibold text-[#073D37]/80 mb-1"
              >
                Publication
              </label>
              <select
                id="filter-published"
                value={publishedFilter}
                onChange={(e) => {
                  setPublishedFilter(e.target.value as PublishedFilter);
                  setPage(1);
                }}
                className="w-full px-2.5 py-2 rounded-md border border-[#073D37]/20 bg-white text-xs text-[#073D37]"
              >
                <option value="all">Tous</option>
                <option value="published">Publié</option>
                <option value="draft">Brouillon</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="filter-verification"
                className="block text-[11px] font-semibold text-[#073D37]/80 mb-1"
              >
                Vérification
              </label>
              <select
                id="filter-verification"
                value={verificationFilter}
                onChange={(e) => {
                  setVerificationFilter(e.target.value as VerificationFilter);
                  setPage(1);
                }}
                className="w-full px-2.5 py-2 rounded-md border border-[#073D37]/20 bg-white text-xs text-[#073D37]"
              >
                <option value="all">Tous</option>
                <option value="needs_verification">À vérifier</option>
                <option value="verified">Vérifié</option>
              </select>
            </div>

            <div className="lg:col-span-1">
              <label
                htmlFor="filter-photo"
                className="block text-[11px] font-semibold text-[#073D37]/80 mb-1"
              >
                Photo
              </label>
              <select
                id="filter-photo"
                value={photoFilter}
                onChange={(e) => {
                  setPhotoFilter(e.target.value as PhotoFilter);
                  setPage(1);
                }}
                className="w-full px-2 py-2 rounded-md border border-[#073D37]/20 bg-white text-xs text-[#073D37]"
              >
                <option value="all">Tous</option>
                <option value="with_photo">Avec photo</option>
                <option value="without_photo">Sans photo</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="filter-sort"
                className="block text-[11px] font-semibold text-[#073D37]/80 mb-1"
              >
                Tri
              </label>
              <select
                id="filter-sort"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as ProductSortOption);
                  setPage(1);
                }}
                className="w-full px-2.5 py-2 rounded-md border border-[#073D37]/20 bg-white text-xs text-[#073D37]"
              >
                <option value="created_desc">Date de création (récents)</option>
                <option value="created_asc">Date de création (anciens)</option>
                <option value="name_asc">Alphabétique (A → Z)</option>
                <option value="name_desc">Alphabétique (Z → A)</option>
                <option value="code_asc">Référence (A → Z)</option>
                <option value="code_desc">Référence (Z → A)</option>
              </select>
            </div>

            <div className="lg:col-span-1">
              <label
                htmlFor="filter-pagesize"
                className="block text-[11px] font-semibold text-[#073D37]/80 mb-1"
              >
                Par page
              </label>
              <select
                id="filter-pagesize"
                value={pageSize}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setPageSize(val === 50 ? 50 : val === 100 ? 100 : 25);
                  setPage(1);
                }}
                className="w-full px-2 py-2 rounded-md border border-[#073D37]/20 bg-white text-xs font-semibold text-[#073D37] tabular-nums"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
          </div>
        </div>

        {/* Error banner */}
        {loadError && (
          <div className="px-5 py-3 bg-red-50 border-b border-red-200 text-xs text-red-800 flex items-center justify-between">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={fetchProducts}
              className="underline font-semibold cursor-pointer"
            >
              Réessayer
            </button>
          </div>
        )}

        {/* Paginated Product Table */}
        <div className="overflow-x-auto relative">
          {loading && items.length > 0 && (
            <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] z-10 flex items-center justify-center">
              <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-white border border-[#073D37]/15 shadow-sm text-xs font-semibold text-[#073D37]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#ED6F2C]" />
                Chargement...
              </span>
            </div>
          )}

          <table className="w-full text-left border-collapse min-w-[1040px]">
            <thead>
              <tr className="bg-[#FAF8F5] border-b border-[#073D37]/12 text-[11px] font-semibold uppercase tracking-wide text-[#073D37]/75">
                <th className="py-3 px-4 w-[110px]">Référence</th>
                <th className="py-3 px-3 min-w-[210px]">Article</th>
                <th className="py-3 px-3 w-[150px]">Pôle</th>
                <th className="py-3 px-3 w-[155px]">Catégorie</th>
                <th className="py-3 px-3 w-[145px]">Sous-catégorie</th>
                <th className="py-3 px-3 w-[135px]">Prix</th>
                <th className="py-3 px-3 w-[95px]">Photo</th>
                <th className="py-3 px-3 w-[145px]">Statut</th>
                <th className="py-3 px-4 text-right w-[135px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#073D37]/10 text-xs">
              {loading && items.length === 0 ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-3.5 px-4">
                      <div className="h-3.5 w-16 bg-[#E4DDD2]/60 rounded" />
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="h-4 w-44 bg-[#E4DDD2]/60 rounded mb-1.5" />
                      <div className="h-3 w-28 bg-[#E4DDD2]/40 rounded" />
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="h-3.5 w-24 bg-[#E4DDD2]/50 rounded" />
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="h-3.5 w-28 bg-[#E4DDD2]/50 rounded" />
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="h-3.5 w-24 bg-[#E4DDD2]/40 rounded" />
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="h-3.5 w-20 bg-[#E4DDD2]/50 rounded" />
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="h-9 w-9 bg-[#E4DDD2]/50 rounded" />
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="h-5 w-16 bg-[#E4DDD2]/50 rounded" />
                    </td>
                    <td className="py-3.5 px-4" />
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-14 px-6 text-center">
                    <div className="max-w-md mx-auto space-y-2.5">
                      <p className="font-display font-bold text-sm text-[#073D37]">
                        Aucun article ne correspond aux critères sélectionnés
                      </p>
                      <p className="text-xs text-[#172824]/70">
                        Ajustez la recherche, les filtres hiérarchiques ou réinitialisez les filtres
                        pour afficher l&apos;ensemble du catalogue.
                      </p>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={resetAllFilters}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#073D37]/20 text-xs font-semibold text-[#073D37] hover:bg-[#FAF8F5] cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Réinitialiser les filtres</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                items.map((p) => {
                  const matchedPole = categoryToPole.get(p.category);
                  const isBusy = busyRowId === p.id;
                  const hasNumericPrice =
                    Boolean(p.showPrice) && p.priceAmount !== null && p.priceAmount !== undefined;

                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-[#FAF8F5]/75 transition-colors align-middle"
                    >
                      {/* Référence */}
                      <td className="py-3 px-4 font-mono font-semibold text-[#073D37] tabular-nums whitespace-nowrap">
                        {p.code}
                      </td>

                      {/* Article */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-display font-bold text-[13px] text-[#073D37]">
                            {p.name}
                          </span>
                          {p.featured && (
                            <span
                              title="En vedette sur l'accueil"
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#ED6F2C]/12 text-[#ED6F2C] text-[10px] font-semibold"
                            >
                              <Star className="w-2.5 h-2.5" /> Vedette
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#172824]/65 mt-0.5 flex flex-wrap gap-x-2">
                          {p.minOrderQty ? (
                            <span className="tabular-nums">Min. {p.minOrderQty} pcs</span>
                          ) : null}
                          {p.materials.length > 0 && (
                            <span className="truncate max-w-[230px]">
                              {p.materials.join(', ')}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Pôle */}
                      <td className="py-3 px-3 text-[#172824]/85">
                        {matchedPole ? (
                          <span className="inline-block text-[11px] font-medium text-[#073D37]">
                            {matchedPole.number} · {matchedPole.shortTitle}
                          </span>
                        ) : (
                          <span className="text-[#172824]/45">—</span>
                        )}
                      </td>

                      {/* Catégorie */}
                      <td className="py-3 px-3 text-[#172824]/85 font-medium">{p.category}</td>

                      {/* Sous-catégorie */}
                      <td className="py-3 px-3 text-[#172824]/75">
                        {p.subcategory ? p.subcategory : <span className="text-[#172824]/40">—</span>}
                      </td>

                      {/* Prix */}
                      <td className="py-3 px-3 whitespace-nowrap tabular-nums">
                        {hasNumericPrice ? (
                          <span className="font-semibold text-[#073D37]">{p.priceLabel}</span>
                        ) : (
                          <span className="text-[11px] font-medium text-[#172824]/70">
                            {p.priceLabel || 'Prix sur devis'}
                          </span>
                        )}
                      </td>

                      {/* Photo */}
                      <td className="py-3 px-3">
                        {p.imageUrl ? (
                          <img
                            src={p.imageUrl}
                            alt={p.name}
                            className="w-10 h-10 rounded object-cover border border-[#073D37]/15 bg-[#FAF8F5]"
                          />
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#FAF8F5] border border-[#073D37]/12 text-[10px] font-medium text-[#172824]/60 whitespace-nowrap">
                            <ImageOff className="w-3 h-3" />
                            Sans photo
                          </span>
                        )}
                      </td>

                      {/* Statut */}
                      <td className="py-3 px-3">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                              p.published
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-[#E4DDD2]/60 text-[#073D37] border border-[#073D37]/15'
                            }`}
                          >
                            {p.published ? 'Publié' : 'Brouillon'}
                          </span>
                          {p.needsVerification ? (
                            <span
                              title={p.verificationNote || 'Vérification manuelle requise'}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 text-[10px] font-semibold"
                            >
                              <AlertTriangle className="w-3 h-3 shrink-0" />À vérifier
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700/80">
                              <CheckCircle2 className="w-3 h-3 shrink-0" />
                              Vérifié
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleTogglePublished(p)}
                            title={
                              p.published
                                ? 'Repasser en brouillon (dépublier)'
                                : 'Publier sur le catalogue'
                            }
                            aria-label={
                              p.published ? `Dépublier ${p.code}` : `Publier ${p.code}`
                            }
                            className={`p-1.5 rounded border transition-colors cursor-pointer disabled:opacity-50 ${
                              p.published
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : 'border-[#073D37]/20 bg-white text-[#073D37]/70 hover:bg-[#FAF8F5]'
                            }`}
                          >
                            {p.published ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditDrawer(p)}
                            title="Modifier l'article"
                            aria-label={`Modifier ${p.code}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#073D37]/20 bg-white text-[11px] font-semibold text-[#073D37] hover:bg-[#FAF8F5] cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Éditer</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            title="Supprimer l'article"
                            aria-label={`Supprimer ${p.code}`}
                            className="p-1.5 rounded border border-red-200/80 text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-5 py-3.5 bg-[#FAF8F5] border-t border-[#073D37]/10 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-[#172824]/75 tabular-nums">
            Affichage{' '}
            <strong className="text-[#073D37]">
              {startIndex.toLocaleString('fr-FR')}–{endIndex.toLocaleString('fr-FR')}
            </strong>{' '}
            sur <strong className="text-[#073D37]">{totalFiltered.toLocaleString('fr-FR')}</strong>{' '}
            article{totalFiltered > 1 ? 's' : ''}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage(1)}
              aria-label="Première page"
              className="p-1.5 rounded border border-[#073D37]/20 bg-white text-[#073D37] hover:bg-[#FAF8F5] disabled:opacity-40 cursor-pointer disabled:cursor-default"
            >
              <ChevronsLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Page précédente"
              className="p-1.5 rounded border border-[#073D37]/20 bg-white text-[#073D37] hover:bg-[#FAF8F5] disabled:opacity-40 cursor-pointer disabled:cursor-default"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            {pageNumbers.map((entry, idx) =>
              entry === 'ellipsis' ? (
                <span key={`e-${idx}`} className="px-2 text-[#073D37]/50 select-none">
                  …
                </span>
              ) : (
                <button
                  key={entry}
                  type="button"
                  disabled={loading}
                  onClick={() => setPage(entry)}
                  className={`min-w-[30px] h-7 px-2 rounded border text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                    entry === page
                      ? 'bg-[#073D37] border-[#073D37] text-white'
                      : 'bg-white border-[#073D37]/20 text-[#073D37] hover:bg-[#FAF8F5]'
                  }`}
                >
                  {entry}
                </button>
              ),
            )}

            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Page suivante"
              className="p-1.5 rounded border border-[#073D37]/20 bg-white text-[#073D37] hover:bg-[#FAF8F5] disabled:opacity-40 cursor-pointer disabled:cursor-default"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage(totalPages)}
              aria-label="Dernière page"
              className="p-1.5 rounded border border-[#073D37]/20 bg-white text-[#073D37] hover:bg-[#FAF8F5] disabled:opacity-40 cursor-pointer disabled:cursor-default"
            >
              <ChevronsRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* PROGRESSIVE CREATE / EDIT SLIDE-OVER DRAWER */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]"
          onClick={() => {
            if (!savingProduct) setDrawerOpen(false);
          }}
        >
          <div
            className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-[#073D37]/15 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="px-6 py-4 bg-[#073D37] text-white flex items-center justify-between gap-4 shrink-0">
              <div>
                <h3 className="font-display font-bold text-base">
                  {editingProduct
                    ? `Édition progressive · ${editingProduct.code}`
                    : 'Nouvel article du catalogue'}
                </h3>
                <p className="text-[11px] text-[#E4DDD2]/85 mt-0.5">
                  {editingProduct
                    ? 'Complétez les champs à votre rythme. La modification ne publie jamais automatiquement un brouillon.'
                    : 'Renseignez les informations disponibles. Par défaut, le nouvel article est créé en brouillon.'}
                </p>
              </div>
              <button
                type="button"
                disabled={savingProduct}
                onClick={() => setDrawerOpen(false)}
                aria-label="Fermer le panneau"
                className="p-1.5 rounded hover:bg-white/10 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Form */}
            <form onSubmit={handleSaveProduct} className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* 1. Identification */}
              <div className="space-y-3.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#073D37]/70">
                  1. Identification &amp; Classification D1
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#073D37] mb-1">
                      Référence SKU *
                    </label>
                    <input
                      type="text"
                      required
                      value={prodCode}
                      onChange={(e) => setProdCode(e.target.value)}
                      placeholder="Ex. : 4E-001"
                      className="w-full px-3 py-2 rounded border border-[#073D37]/20 bg-[#FAF8F5] text-xs font-mono text-[#073D37]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#073D37] mb-1">
                      Nom exact de l&apos;article *
                    </label>
                    <input
                      type="text"
                      required
                      value={prodName}
                      onChange={(e) => setProdName(e.target.value)}
                      placeholder="Ex. : Carnet cuir personnalisé A5"
                      className="w-full px-3 py-2 rounded border border-[#073D37]/20 bg-[#FAF8F5] text-sm text-[#073D37]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#073D37] mb-1">
                      Filtrer par pôle
                    </label>
                    <select
                      value={formPoleHelper}
                      onChange={(e) => {
                        const nextPole = e.target.value;
                        setFormPoleHelper(nextPole);
                        if (nextPole !== 'all') {
                          const targetPole = poleById.get(nextPole);
                          const validCats = categories.filter((c) =>
                            c.poleId
                              ? c.poleId === nextPole
                              : Boolean(targetPole?.catalogueCategories.includes(c.name)),
                          );
                          if (
                            validCats.length > 0 &&
                            !validCats.some((c) => c.name === prodCategory)
                          ) {
                            setProdCategory(validCats[0].name);
                            setProdSubcategory('');
                          }
                        }
                      }}
                      className="w-full px-3 py-2 rounded border border-[#073D37]/20 bg-[#FAF8F5] text-xs text-[#073D37]"
                    >
                      <option value="all">Tous les pôles</option>
                      {poles.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.number} · {p.shortTitle}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#073D37] mb-1">
                      Catégorie *
                    </label>
                    <select
                      required
                      value={prodCategory}
                      onChange={(e) => {
                        setProdCategory(e.target.value);
                        setProdSubcategory('');
                      }}
                      className="w-full px-3 py-2 rounded border border-[#073D37]/20 bg-[#FAF8F5] text-xs text-[#073D37]"
                    >
                      {!formCategoriesList.some((c) => c.name === prodCategory) && prodCategory && (
                        <option value={prodCategory}>{prodCategory}</option>
                      )}
                      {formCategoriesList.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#073D37] mb-1">
                      Sous-catégorie
                    </label>
                    <input
                      type="text"
                      list="admin-form-subcategories"
                      value={prodSubcategory}
                      onChange={(e) => setProdSubcategory(e.target.value)}
                      placeholder="Choisir ou saisir..."
                      className="w-full px-3 py-2 rounded border border-[#073D37]/20 bg-[#FAF8F5] text-xs text-[#073D37]"
                    />
                    <datalist id="admin-form-subcategories">
                      {formSubcategoriesList.map((sub) => (
                        <option key={sub} value={sub} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#073D37] mb-1">
                    Description commerciale &amp; technique
                  </label>
                  <textarea
                    rows={3}
                    value={prodDescription}
                    onChange={(e) => setProdDescription(e.target.value)}
                    placeholder="Dimensions, finitions, usages recommandés..."
                    className="w-full px-3 py-2 rounded border border-[#073D37]/20 bg-[#FAF8F5] text-xs text-[#073D37]"
                  />
                </div>
              </div>

              {/* 2. Materials & Techniques */}
              <div className="pt-4 border-t border-[#073D37]/10 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#073D37]/70">
                  2. Matières &amp; Techniques de personnalisation
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#073D37] mb-1">
                      Matières (séparées par des virgules)
                    </label>
                    <input
                      type="text"
                      value={prodMaterials}
                      onChange={(e) => setProdMaterials(e.target.value)}
                      placeholder="Ex. : Bois, Inox, Acrylique, Coton"
                      className="w-full px-3 py-2 rounded border border-[#073D37]/20 bg-[#FAF8F5] text-xs text-[#073D37]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#073D37] mb-1">
                      Techniques de personnalisation (virgules)
                    </label>
                    <input
                      type="text"
                      value={prodCustom}
                      onChange={(e) => setProdCustom(e.target.value)}
                      placeholder="Ex. : Gravure laser, UV-DTF, Broderie"
                      className="w-full px-3 py-2 rounded border border-[#073D37]/20 bg-[#FAF8F5] text-xs text-[#073D37]"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Pricing & Minimum Qty */}
              <div className="pt-4 border-t border-[#073D37]/10 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#073D37]/70">
                  3. Tarification &amp; Quantité minimum
                </h4>
                <div className="p-4 rounded-md bg-[#FAF8F5] border border-[#073D37]/12 space-y-3">
                  <div className="flex flex-wrap gap-4">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#073D37] cursor-pointer">
                      <input
                        type="radio"
                        name="price-mode"
                        checked={!prodShowPrice}
                        onChange={() => {
                          setProdShowPrice(false);
                          if (!prodPriceLabel.trim()) setProdPriceLabel('Prix sur devis');
                        }}
                      />
                      <span>Prix sur devis</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#073D37] cursor-pointer">
                      <input
                        type="radio"
                        name="price-mode"
                        checked={prodShowPrice}
                        onChange={() => setProdShowPrice(true)}
                      />
                      <span>Tarif chiffré en Ariary (MGA)</span>
                    </label>
                  </div>

                  {prodShowPrice ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#073D37]/75 mb-1">
                          Montant *
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          required={prodShowPrice}
                          value={prodPriceAmount}
                          onChange={(e) => setProdPriceAmount(e.target.value)}
                          placeholder="Ex. : 25000"
                          className="w-full px-2.5 py-2 rounded border border-[#073D37]/20 bg-white text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#073D37]/75 mb-1">
                          Devise
                        </label>
                        <select
                          value={prodCurrency}
                          onChange={(e) => setProdCurrency(e.target.value)}
                          className="w-full px-2.5 py-2 rounded border border-[#073D37]/20 bg-white text-xs"
                        >
                          <option value="MGA">MGA (Ariary)</option>
                          <option value="EUR">EUR (€)</option>
                          <option value="USD">USD ($)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#073D37]/75 mb-1">
                          Unité
                        </label>
                        <input
                          type="text"
                          value={prodPriceUnit}
                          onChange={(e) => setProdPriceUnit(e.target.value)}
                          placeholder="/ unité"
                          className="w-full px-2.5 py-2 rounded border border-[#073D37]/20 bg-white text-xs"
                        />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-semibold text-[#073D37]/75 mb-1">
                        Libellé affiché
                      </label>
                      <input
                        type="text"
                        value={prodPriceLabel}
                        onChange={(e) => setProdPriceLabel(e.target.value)}
                        placeholder="Prix sur devis"
                        className="w-full px-2.5 py-2 rounded border border-[#073D37]/20 bg-white text-xs"
                      />
                    </div>
                  )}

                  <div className="pt-1 max-w-xs">
                    <label className="block text-xs font-semibold text-[#073D37] mb-1">
                      Quantité minimum de commande (MOQ)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={prodMinOrderQty}
                      onChange={(e) => setProdMinOrderQty(e.target.value)}
                      placeholder="Optionnel (ex. : 25)"
                      className="w-full px-3 py-2 rounded border border-[#073D37]/20 bg-white text-xs tabular-nums"
                    />
                  </div>
                </div>
              </div>

              {/* 4. Product Photo (respects R2 availability) */}
              <div className="pt-4 border-t border-[#073D37]/10 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#073D37]/70">
                  4. Photographie produit
                </h4>

                {!fileStorageAvailable && (
                  <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded px-3 py-2">
                    Le téléversement de nouveaux fichiers est désactivé tant que le stockage
                    Cloudflare R2 est reporté. Vous pouvez compléter les fiches sans photo ou
                    renseigner une URL existante.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={prodImageUrl}
                    onChange={(e) => setProdImageUrl(e.target.value)}
                    placeholder={
                      fileStorageAvailable
                        ? 'URL média R2 /uploads/... ou sélection médiathèque'
                        : 'URL média existante (optionnel)'
                    }
                    className="flex-1 min-w-[200px] px-3 py-2 rounded border border-[#073D37]/20 bg-[#FAF8F5] text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onOpenMediaPicker('products', (asset) => {
                        setProdImageUrl(asset.publicUrl);
                        setProdMediaAssetId(asset.id);
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#073D37]/25 text-xs font-semibold text-[#073D37] hover:bg-[#FAF8F5] cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Médiathèque</span>
                  </button>
                  <label
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded text-white text-xs font-semibold ${
                      fileStorageAvailable
                        ? 'bg-[#073D37] hover:bg-[#042824] cursor-pointer'
                        : 'bg-[#073D37]/40 cursor-not-allowed'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Importer</span>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      disabled={!fileStorageAvailable}
                      className="sr-only"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f && fileStorageAvailable) {
                          const asset = await onUploadSingle(f, 'products');
                          if (asset) {
                            setProdImageUrl(asset.publicUrl);
                            setProdMediaAssetId(asset.id);
                          }
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* 5. Verification & Explicit Publication */}
              <div className="pt-4 border-t border-[#073D37]/10 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#073D37]/70">
                  5. Vérification &amp; Publication
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex items-center gap-2 p-2.5 rounded border border-[#073D37]/15 bg-[#FAF8F5] text-xs font-semibold text-[#073D37] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prodPublished}
                      onChange={(e) => setProdPublished(e.target.checked)}
                    />
                    <span>Publié sur le site public</span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded border border-[#073D37]/15 bg-[#FAF8F5] text-xs font-semibold text-[#073D37] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prodNeedsVerification}
                      onChange={(e) => setProdNeedsVerification(e.target.checked)}
                    />
                    <span>Marquer « À vérifier »</span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded border border-[#073D37]/15 bg-[#FAF8F5] text-xs text-[#073D37] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prodFeatured}
                      onChange={(e) => setProdFeatured(e.target.checked)}
                    />
                    <span>En vedette (Accueil)</span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded border border-[#073D37]/15 bg-[#FAF8F5] text-xs text-[#073D37] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prodIsDemo}
                      onChange={(e) => setProdIsDemo(e.target.checked)}
                    />
                    <span>Article de démonstration</span>
                  </label>
                </div>

                {!prodPublished && (
                  <p className="text-[11px] text-[#073D37]/75">
                    Statut actuel : <strong>Brouillon</strong> — cet article ne sera pas affiché
                    sur le catalogue public après enregistrement.
                  </p>
                )}

                {prodNeedsVerification && (
                  <div>
                    <label className="block text-xs font-semibold text-amber-900 mb-1">
                      Note de vérification interne
                    </label>
                    <input
                      type="text"
                      value={prodVerificationNote}
                      onChange={(e) => setProdVerificationNote(e.target.value)}
                      placeholder="Ex. : Confirmer dimensions, grammage ou prix fournisseur..."
                      className="w-full px-3 py-2 rounded border border-amber-300 bg-amber-50 text-xs text-amber-950"
                    />
                  </div>
                )}
              </div>

              {/* Sticky Footer */}
              <div className="pt-4 border-t border-[#073D37]/12 flex items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={savingProduct}
                  onClick={() => setDrawerOpen(false)}
                  className="px-4 py-2.5 rounded-md border border-[#073D37]/20 text-xs font-semibold text-[#073D37] hover:bg-[#FAF8F5] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#ED6F2C] text-white text-xs font-semibold hover:bg-[#d85f1f] disabled:opacity-60 cursor-pointer"
                >
                  {savingProduct && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {editingProduct ? 'Enregistrer les modifications' : "Créer l'article"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* IN-UI DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={() => {
            if (!deleting) setDeleteTarget(null);
          }}
        >
          <div
            className="w-full max-w-md bg-white rounded-lg border border-[#073D37]/15 shadow-xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display font-bold text-base text-[#073D37]">
              Confirmer la suppression
            </h3>
            <p className="text-xs text-[#172824]/80 leading-relaxed">
              Voulez-vous supprimer définitivement l&apos;article{' '}
              <strong className="font-mono text-[#073D37]">{deleteTarget.code}</strong> —{' '}
              <strong className="text-[#073D37]">{deleteTarget.name}</strong> du catalogue D1 ?
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-md border border-[#073D37]/20 text-xs font-semibold text-[#073D37] hover:bg-[#FAF8F5] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-red-700 text-white text-xs font-semibold hover:bg-red-800 disabled:opacity-60 cursor-pointer"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Supprimer définitivement</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
