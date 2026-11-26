import {
  PRODUCTION_POLES,
  type CategoryItem,
  type PoleConfigItem,
  type ProductItem,
} from '../types.ts';
import type { EditorialIllustrationVariant } from '../components/EditorialIllustrations.tsx';

const POLE_ID_TO_ILLUSTRATION: Record<string, EditorialIllustrationVariant> = {
  'matieres-rigides': 'pole-matieres-rigides',
  'textiles-matieres-souples': 'pole-textiles-matieres-souples',
  'goodies-objets-personnalises': 'pole-goodies-objets-personnalises',
  'papeterie-impression': 'pole-papeterie-impression',
};

const POLE_ADMIN_KEY_TO_ILLUSTRATION: Record<string, EditorialIllustrationVariant> = {
  'pole-matieres-rigides': 'pole-matieres-rigides',
  'pole-textiles-matieres-souples': 'pole-textiles-matieres-souples',
  'pole-goodies-objets-personnalises': 'pole-goodies-objets-personnalises',
  'pole-papeterie-impression': 'pole-papeterie-impression',
};

const POLE_NUMBER_TO_ILLUSTRATION: Record<string, EditorialIllustrationVariant> = {
  '01': 'pole-matieres-rigides',
  '02': 'pole-textiles-matieres-souples',
  '03': 'pole-goodies-objets-personnalises',
  '04': 'pole-papeterie-impression',
};

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Resolves the production pole of a product exclusively from D1 category -> poleId metadata
 * (falling back to PoleConfigItem.catalogueCategories only when poleId is absent).
 */
export function resolveProductPole(
  productCategory: string,
  categories: CategoryItem[] = [],
  poles?: PoleConfigItem[],
): {
  id: string;
  number: string;
  title: string;
  adminImageKey: string;
} | null {
  const normalizedCat = normalizeText(productCategory || '');
  if (!normalizedCat) return null;

  const availablePoles =
    poles && poles.length > 0
      ? poles.map((p) => ({
          id: p.id,
          number: p.number,
          title: p.title,
          adminImageKey: p.adminImageKey,
          catalogueCategories: p.catalogueCategories || [],
        }))
      : PRODUCTION_POLES.map((p) => ({
          id: p.id,
          number: p.number,
          title: p.title,
          adminImageKey: p.adminImageKey,
          catalogueCategories: p.catalogueCategories || [],
        }));

  const matchedCategory =
    categories.find((c) => c.name === productCategory) ||
    categories.find(
      (c) =>
        normalizeText(c.name) === normalizedCat ||
        normalizeText(c.slug) === normalizedCat,
    );

  if (matchedCategory?.poleId) {
    const matchedPole = availablePoles.find((p) => p.id === matchedCategory.poleId);
    if (matchedPole) {
      return {
        id: matchedPole.id,
        number: matchedPole.number,
        title: matchedPole.title,
        adminImageKey: matchedPole.adminImageKey,
      };
    }
    return {
      id: matchedCategory.poleId,
      number: '',
      title: '',
      adminImageKey: `pole-${matchedCategory.poleId}`,
    };
  }

  const fallbackPole = availablePoles.find((p) =>
    p.catalogueCategories.some((catName) => normalizeText(catName) === normalizedCat),
  );
  if (fallbackPole) {
    return {
      id: fallbackPole.id,
      number: fallbackPole.number,
      title: fallbackPole.title,
      adminImageKey: fallbackPole.adminImageKey,
    };
  }

  return null;
}

/**
 * Resolves the monochrome pole illustration variant for a product without a real photograph.
 */
export function resolveProductPoleIllustration(
  productCategory: string,
  categories: CategoryItem[] = [],
  poles?: PoleConfigItem[],
): EditorialIllustrationVariant {
  const pole = resolveProductPole(productCategory, categories, poles);
  if (!pole) {
    return 'studio-craft';
  }
  return (
    POLE_ADMIN_KEY_TO_ILLUSTRATION[pole.adminImageKey] ||
    POLE_ID_TO_ILLUSTRATION[pole.id] ||
    POLE_NUMBER_TO_ILLUSTRATION[pole.number] ||
    'studio-craft'
  );
}

const INTERNAL_SEGMENT_PATTERNS: RegExp[] = [
  /élément\s+signalé\s+à\s+vérifier/i,
  /element\s+signale\s+a\s+verifier/i,
  /faisabilit[ée]\s+à\s+confirmer/i,
  /faisabilit[ée]\s+a\s+confirmer/i,
  /faisabilit[ée]\s+non\s+(vérifi[ée]e?|confirm[ée]e?)/i,
  /tarification\s+non\s+vérifi[ée]e/i,
  /tarification\s+non\s+verifiee/i,
  /tarif(?:ication)?\s+(?:à|a)\s+(?:vérifier|verifier|confirmer)/i,
  /prix\s+(?:non\s+vérifi[ée]|à\s+vérifier|a\s+verifier)/i,
  /priorit[ée]\s+(?:commerciale|interne|de\s+production)?\s*[:=\-–—]/i,
  /priorit[ée]\s+(?:commerciale|interne|haute|moyenne|basse|critique|p[123])/i,
  /note(?:s)?\s+(?:de\s+production|atelier|interne(?:s)?|commerciale(?:s)?|admin(?:istrative)?(?:s)?)/i,
  /commentaire(?:s)?\s+(?:interne(?:s)?|admin(?:istratif)?(?:s)?|atelier|production)/i,
  /remarque(?:s)?\s+(?:interne(?:s)?|atelier|production)/i,
  /observation(?:s)?\s+(?:interne(?:s)?|atelier|production)/i,
  /(?:à|a)\s+(?:vérifier|verifier|confirmer)\s+(?:en\s+atelier|en\s+interne|avec\s+l['’]atelier|avant\s+publication)?$/i,
  /^(?:à|a)\s+(?:vérifier|verifier)\b/i,
  /statut\s+(?:interne|de\s+vérification|catalogue)\s*:/i,
  /validation\s+(?:interne|atelier|requise|en\s+attente)/i,
  /en\s+attente\s+de\s+(?:validation|vérification|confirmation)/i,
  /(?:usage|champ|document)\s+interne/i,
  /source\s+(?:pdf|import)\s*:/i,
  /ambigu[ïi]t[ée]\s+d[ée]tect[ée]e/i,
  /\b(?:todo|tbd|n\/a)\b/i,
];

function isInternalAdminSegment(segment: string, verificationNote?: string): boolean {
  const trimmed = segment.trim();
  if (!trimmed) return true;

  if (verificationNote && verificationNote.trim().length >= 4) {
    const normSeg = normalizeText(trimmed);
    const normNote = normalizeText(verificationNote);
    if (normSeg === normNote || (normNote.length >= 8 && normSeg.includes(normNote))) {
      return true;
    }
  }

  return INTERNAL_SEGMENT_PATTERNS.some((pattern) => pattern.test(trimmed));
}

function cleanPublicDescriptionRaw(product: ProductItem): string {
  let raw = (product.description || '').trim();
  if (!raw) return '';

  const note = (product.verificationNote || '').trim();
  if (note.length >= 4) {
    raw = raw.replace(new RegExp(escapeRegExp(note), 'gi'), ' ');
  }

  // Strip bracketed or parenthetical administrative annotations
  raw = raw
    .replace(
      /\[[^\]]*(?:vérif|verif|interne|priorit|faisabilit|tarif|note\s+de\s+prod|atelier|admin|confirm)[^\]]*\]/gi,
      ' ',
    )
    .replace(
      /\([^)]*(?:vérif|verif|interne|priorit|faisabilit|tarification\s+non|note\s+de\s+prod|admin)[^)]*\)/gi,
      ' ',
    );

  // Split by structural delimiters first (lines, pipes, bullets, semicolons)
  const blocks = raw.split(/\r?\n|\s*\|\s*|\s*[•·]\s*|\s*;\s*/);
  const keptSentences: string[] = [];

  for (const block of blocks) {
    const trimmedBlock = block.trim();
    if (!trimmedBlock) continue;

    // Inspect sentence by sentence within a block so valid copy next to an internal note survives
    const sentences = trimmedBlock.split(/(?<=[.!?])\s+/);
    for (const sentence of sentences) {
      const cleaned = sentence
        .replace(/^[\s\-–—:,]+|[\s\-–—:,]+$/g, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
      if (!cleaned || cleaned.length < 3) continue;
      if (!isInternalAdminSegment(cleaned, note)) {
        keptSentences.push(cleaned);
      }
    }
  }

  const joined = keptSentences.join(' ').replace(/\s{2,}/g, ' ').trim();
  if (!joined || /^[\W_]+$/.test(joined)) {
    return '';
  }
  return joined;
}

function buildNeutralCardFallback(product: ProductItem): string {
  const category = (product.category || '').trim();
  const subcategory = (product.subcategory || '').trim();
  if (category && subcategory) {
    return `Support personnalisable ${subcategory.toLowerCase()} (${category}), réalisable sur devis.`;
  }
  if (category) {
    return `Support personnalisable de la catégorie ${category}, réalisable sur devis.`;
  }
  return 'Article personnalisable de l’atelier 4EVER, réalisable sur devis.';
}

function buildNeutralDetailFallback(product: ProductItem): string {
  const category = (product.category || '').trim();
  const subcategory = (product.subcategory || '').trim();
  if (category && subcategory) {
    return `Référence personnalisable de notre gamme « ${category} — ${subcategory} ». Nos équipes vous conseillent sur les finitions, le marquage et le chiffrage sur mesure lors de votre demande de devis.`;
  }
  if (category) {
    return `Référence personnalisable de notre gamme « ${category} ». Nos équipes vous conseillent sur les finitions, le marquage et le chiffrage sur mesure lors de votre demande de devis.`;
  }
  return 'Référence personnalisable de notre catalogue. Nos équipes vous conseillent sur les finitions, le marquage et le chiffrage sur mesure lors de votre demande de devis.';
}

export function getPublicCardDescription(product: ProductItem): string {
  const cleaned = cleanPublicDescriptionRaw(product);
  if (!cleaned) {
    return buildNeutralCardFallback(product);
  }
  if (cleaned.length <= 155) {
    return cleaned;
  }
  const sliced = cleaned.slice(0, 152);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 90 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

export function getPublicDetailDescription(product: ProductItem): string {
  const cleaned = cleanPublicDescriptionRaw(product);
  return cleaned || buildNeutralDetailFallback(product);
}

export function getPublicProductTags(values: string[] | undefined): string[] {
  if (!Array.isArray(values)) return [];
  return values
    .map((item) => (item || '').trim())
    .filter((item) => item.length > 0 && !isInternalAdminSegment(item));
}

export function getPublicProductPriceLabel(product: ProductItem): string {
  const raw = (product.priceLabel || '').trim();
  if (!raw) return 'Prix sur devis';
  if (isInternalAdminSegment(raw, product.verificationNote)) {
    return 'Prix sur devis';
  }
  return raw;
}
