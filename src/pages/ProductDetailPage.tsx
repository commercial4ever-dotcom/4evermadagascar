import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Minus,
  Plus,
} from 'lucide-react';
import type { CategoryItem, PoleConfigItem, ProductItem } from '../types.ts';
import {
  getPublicDetailDescription,
  getPublicProductPriceLabel,
  getPublicProductTags,
  resolveProductPole,
  resolveProductPoleIllustration,
} from '../utils/productPublic.ts';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import { Reveal } from '../components/MotionPrimitives.tsx';
import { useQuoteSelection } from '../context/QuoteSelectionContext.tsx';

interface ProductDetailPageProps {
  products: ProductItem[];
  categories?: CategoryItem[];
  poles?: PoleConfigItem[];
}

export function ProductDetailPage({
  products,
  categories = [],
  poles,
}: ProductDetailPageProps) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addProduct, openDrawer } = useQuoteSelection();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const product = products.find((p) => p.id === id && Boolean(p.published));

  if (!product) {
    return (
      <div className="bg-[#F7F5F0] dark:bg-[#073D37] min-h-[70vh] flex items-center justify-center px-4 py-24 text-center text-[#102825] dark:text-[#E4DDD2]">
        <div className="max-w-xl">
          <h1 className="font-display font-bold text-2xl text-[#073D37] dark:text-white">
            Article introuvable
          </h1>
          <p className="text-sm text-[#102825]/76 dark:text-[#E4DDD2]/78 mt-2">
            Cet article n&apos;est pas disponible ou a été masqué du catalogue public.
          </p>
          <Link
            to="/catalogue"
            className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#ED6F2C] text-white text-sm font-semibold hover:bg-[#d85f1f] transition-colors duration-200"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Retour au catalogue</span>
          </Link>
        </div>
      </div>
    );
  }

  const productPole = resolveProductPole(product.category, categories, poles);
  const poleIllustration = resolveProductPoleIllustration(product.category, categories, poles);
  const publicDescription = getPublicDetailDescription(product);
  const publicPrice = getPublicProductPriceLabel(product);
  const publicMaterials = getPublicProductTags(product.materials);
  const publicCustomizations = getPublicProductTags(product.customizationOptions);

  const handleAddToSelection = () => {
    addProduct(product, quantity);
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  const handleDirectQuote = () => {
    addProduct(product, quantity);
    navigate(`/devis?service=${encodeURIComponent(product.category)}`);
  };

  return (
    <div className="bg-[#F7F5F0] text-[#102825] dark:bg-[#073D37] dark:text-[#E4DDD2] py-12 lg:py-20 min-h-[75vh] transition-colors duration-300">
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-10">
        <div className="mb-8">
          <Link
            to="/catalogue"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#073D37] dark:text-[#E4DDD2] hover:text-[#ED6F2C] transition-colors duration-200 group"
          >
            <ArrowLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-1" />
            <span>Retour au catalogue</span>
          </Link>
        </div>

        <Reveal immediate>
          <div className="bg-white dark:bg-[#052E29] rounded-3xl border border-[#073D37]/12 dark:border-white/14 overflow-hidden shadow-[0_24px_60px_-24px_rgba(4,28,25,0.42)]">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Product Image or Pole Monochrome Line-Art */}
              <div className="lg:col-span-6 bg-[#F7F5F0] dark:bg-[#042521] border-b lg:border-b-0 lg:border-r border-[#073D37]/10 dark:border-white/10">
                <ImageWithFallback
                  key={`${product.id}-${product.imageUrl || 'illus'}`}
                  src={product.imageUrl}
                  editorialVariant={poleIllustration}
                  alt={product.name}
                  aspectClass="aspect-square"
                />
              </div>

              {/* Product Specs & Actions */}
              <div className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#102825]/70 dark:text-[#E4DDD2]/72">
                    <span className="font-display tabular-nums font-semibold text-[#ED6F2C]">
                      Réf. {product.code}
                    </span>
                    {productPole && productPole.title && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {productPole.number ? `Pôle ${productPole.number} — ` : ''}
                          {productPole.title}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{product.category}</span>
                    {product.subcategory && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{product.subcategory}</span>
                      </>
                    )}
                  </div>

                  <h1 className="type-h2 text-[#073D37] dark:text-white">
                    {product.name}
                  </h1>

                  <p className="text-lg font-semibold text-[#ED6F2C]">
                    {publicPrice}
                  </p>

                  <p className="text-sm sm:text-base text-[#102825]/82 dark:text-[#E4DDD2]/85 leading-relaxed">
                    {publicDescription}
                  </p>

                  {publicMaterials.length > 0 && (
                    <div className="pt-4 border-t border-[#073D37]/10 dark:border-white/10">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-[#073D37]/70 dark:text-[#E4DDD2]/70 mb-1.5">
                        Matériaux disponibles
                      </h2>
                      <p className="text-sm text-[#102825] dark:text-white/90">
                        {publicMaterials.join(' · ')}
                      </p>
                    </div>
                  )}

                  {publicCustomizations.length > 0 && (
                    <div className="pt-4 border-t border-[#073D37]/10 dark:border-white/10">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-[#073D37]/70 dark:text-[#E4DDD2]/70 mb-1.5">
                        Options de personnalisation
                      </h2>
                      <p className="text-sm text-[#102825] dark:text-white/90">
                        {publicCustomizations.join(' · ')}
                      </p>
                    </div>
                  )}

                  {typeof product.minOrderQty === 'number' && product.minOrderQty > 0 && (
                    <div className="pt-4 border-t border-[#073D37]/10 dark:border-white/10">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-[#073D37]/70 dark:text-[#E4DDD2]/70 mb-1.5">
                        Quantité minimale indicative
                      </h2>
                      <p className="text-sm text-[#102825] dark:text-white/90 tabular-nums">
                        À partir de {product.minOrderQty.toLocaleString('fr-FR')} unité
                        {product.minOrderQty > 1 ? 's' : ''}
                      </p>
                    </div>
                  )}
                </div>

                <div className="pt-6 border-t border-[#073D37]/10 dark:border-white/10 space-y-4">
                  <div className="flex items-center gap-4">
                    <label
                      htmlFor="product-qty"
                      className="text-sm font-semibold text-[#073D37] dark:text-[#E4DDD2]"
                    >
                      Quantité souhaitée
                    </label>
                    <div className="inline-flex items-center border border-[#073D37]/20 dark:border-white/20 bg-[#F7F5F0] dark:bg-[#042521] rounded-xl overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="w-10 h-10 flex items-center justify-center text-[#073D37] dark:text-[#E4DDD2] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer transition-colors"
                        aria-label="Diminuer la quantité"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <input
                        id="product-qty"
                        type="number"
                        min={1}
                        value={quantity}
                        onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                        className="w-16 h-10 text-center font-display tabular-nums text-sm font-semibold bg-transparent text-[#073D37] dark:text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => q + 1)}
                        className="w-10 h-10 flex items-center justify-center text-[#073D37] dark:text-[#E4DDD2] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer transition-colors"
                        aria-label="Augmenter la quantité"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      type="button"
                      onClick={handleAddToSelection}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#073D37] dark:bg-[#042521] border border-white/15 text-white text-sm font-semibold hover:bg-[#052E29] transition-colors duration-200 cursor-pointer"
                    >
                      {added ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-[#ED6F2C]" />
                          <span>Ajouté à ma demande</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" />
                          <span>Ajouter à ma demande</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleDirectQuote}
                      className="group flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#ED6F2C] text-white text-sm font-semibold hover:bg-[#d85f1f] transition-colors duration-200 cursor-pointer"
                    >
                      <span>Demander un devis</span>
                      <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </button>
                  </div>

                  {added && (
                    <button
                      type="button"
                      onClick={openDrawer}
                      className="text-xs font-semibold text-[#073D37] dark:text-[#E4DDD2] underline underline-offset-4 hover:text-[#ED6F2C] cursor-pointer"
                    >
                      Voir ma sélection complète
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
