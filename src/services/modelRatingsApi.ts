/**
 * Client integration contract for server-persisted star ratings on unique models.
 * Does NOT simulate fake ratings or fake counts when the D1 rating endpoint is not yet provisioned.
 */

export interface ModelRatingSummary {
  average: number;
  count: number;
}

export interface ModelRatingsFetchResult {
  apiAvailable: boolean;
  ratings: Record<string, ModelRatingSummary>;
}

export interface SubmitModelRatingResult {
  apiAvailable: boolean;
  saved: boolean;
  summary?: ModelRatingSummary;
  userRating?: number;
  message: string;
}

const LOCAL_VOTED_STORAGE_KEY = '4ever-model-votes-v1';
const LOCAL_COOLDOWN_KEY = '4ever-model-vote-cooldown-v1';
const VOTE_COOLDOWN_MS = 1500;

interface StoredVoteEntry {
  rating: number;
  submittedAt: number;
}

export function readStoredModelVote(modelId: string): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_VOTED_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, StoredVoteEntry>;
    const entry = parsed[modelId];
    if (entry && typeof entry.rating === 'number' && entry.rating >= 1 && entry.rating <= 5) {
      return entry.rating;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeStoredModelVote(modelId: string, rating: number): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(LOCAL_VOTED_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, StoredVoteEntry>) : {};
    parsed[modelId] = { rating, submittedAt: Date.now() };
    window.localStorage.setItem(LOCAL_VOTED_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage write errors
  }
}

export function canSubmitModelVote(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const lastTs = Number(window.sessionStorage.getItem(LOCAL_COOLDOWN_KEY) || '0');
    return Date.now() - lastTs >= VOTE_COOLDOWN_MS;
  } catch {
    return true;
  }
}

function markVoteCooldown(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(LOCAL_COOLDOWN_KEY, String(Date.now()));
  } catch {
    // Ignore storage restriction
  }
}

export async function fetchModelRatings(
  modelIds: string[],
  signal?: AbortSignal,
): Promise<ModelRatingsFetchResult> {
  if (modelIds.length === 0) {
    return { apiAvailable: false, ratings: {} };
  }

  try {
    const query = encodeURIComponent(modelIds.join(','));
    const res = await fetch(`/api/public/model-ratings?ids=${query}`, { signal });
    const contentType = res.headers.get('content-type') || '';

    if (!res.ok || !contentType.includes('application/json')) {
      return { apiAvailable: false, ratings: {} };
    }

    const json = (await res.json()) as {
      available?: boolean;
      ratings?: Record<string, ModelRatingSummary>;
    };

    if (json && json.available === true && json.ratings) {
      return {
        apiAvailable: true,
        ratings: json.ratings,
      };
    }

    return { apiAvailable: false, ratings: {} };
  } catch {
    return { apiAvailable: false, ratings: {} };
  }
}

export async function submitModelRating(
  modelId: string,
  rating: number,
): Promise<SubmitModelRatingResult> {
  if (rating < 1 || rating > 5 || !Number.isInteger(rating)) {
    return {
      apiAvailable: false,
      saved: false,
      message: 'Veuillez sélectionner une note comprise entre 1 et 5 étoiles.',
    };
  }

  if (readStoredModelVote(modelId) !== null) {
    return {
      apiAvailable: true,
      saved: false,
      message: 'Vous avez déjà enregistré une note pour ce modèle sur cet appareil.',
    };
  }

  if (!canSubmitModelVote()) {
    return {
      apiAvailable: false,
      saved: false,
      message: 'Merci de patienter un instant avant de soumettre une autre évaluation.',
    };
  }

  markVoteCooldown();

  try {
    const res = await fetch('/api/public/model-ratings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ modelId, rating }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        apiAvailable: false,
        saved: false,
        userRating: rating,
        message:
          'API de notation en attente de validation serveur — aucune fausse note n’est simulée.',
      };
    }

    const json = (await res.json()) as {
      ok?: boolean;
      available?: boolean;
      error?: string;
      average?: number;
      count?: number;
    };

    if (!res.ok || !json.ok) {
      return {
        apiAvailable: Boolean(json.available),
        saved: false,
        userRating: rating,
        message:
          json.error ||
          'API de notation en attente de validation serveur — aucune fausse note n’est simulée.',
      };
    }

    writeStoredModelVote(modelId, rating);

    return {
      apiAvailable: true,
      saved: true,
      userRating: rating,
      summary: {
        average: typeof json.average === 'number' ? json.average : rating,
        count: typeof json.count === 'number' ? json.count : 1,
      },
      message: `Merci, votre note (${rating}/5) a été enregistrée.`,
    };
  } catch {
    return {
      apiAvailable: false,
      saved: false,
      userRating: rating,
      message:
        'API de notation non active pour le moment — l’enregistrement réel sera activé après validation D1.',
    };
  }
}
