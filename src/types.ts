export type PosterMotif = 'curtain' | 'ring' | 'prism' | 'silhouette';

export interface Series {
  id: string;
  t: string; // Title
  cat: string; // Category
  c: [string, string]; // Gradient colors [primary, secondary]
  eps: number; // Total episodes
  free: number; // Free episodes count
  syn: string; // Synopsis
  location: string; // Setting / City
  durationPerEp: string; // e.g. "2 min"
  motif: PosterMotif;
  rating?: number; // Average viewer rating out of 5
  addedAt?: number; // Release timestamp (ms)
  episodeTitles?: string[];
  episodeTeasers?: string[];
  episodeRestrictions?: Record<string, boolean>;
}

export interface AffiliateCreator {
  id: string;
  name: string;
  contact: string;
  code: string;
  commissionRate: number; // Percentage interest/commission rate (1..80)
  active: boolean;
  createdAt: number;
}

export interface AffiliateSaleRecord {
  id: string;
  creatorId: string;
  creatorCode: string;
  creatorName: string;
  plan: 'series' | 'all';
  seriesId?: string;
  seriesTitle?: string;
  grossAmount: number;
  commissionRate: number;
  commissionAmount: number;
  status: 'pending' | 'paid';
  source: 'code' | 'manual';
  accessCode?: string;
  createdAt: number;
  paidAt?: number;
}

export interface AffiliateApplication {
  id: string;
  name: string;
  contact: string;
  channel: string;
  desiredRate?: number;
  createdAt: number;
}

export interface PublicAffiliateSummary {
  valid: boolean;
  code: string;
  name: string;
  commissionRate: number;
  active?: boolean;
  salesCount?: number;
  pendingEarnings?: number;
  paidEarnings?: number;
  totalEarnings?: number;
}

export interface RideauConfig {
  nom: string;
  wa: string;
  prixSerie: number;
  prixTout: number;
  defaultAffiliateRate: number;
  codes: Record<string, string>;
  codeAffiliates?: Record<string, string>;
}

export type VideosMap = Record<string, string[]>;

export type UnlockMap = Record<string, boolean>;

export interface EpisodeProgress {
  lastEpisode: number;
  watched: number[];
  updatedAt: number;
}

export type WatchProgressMap = Record<string, EpisodeProgress>;

export type PaymentMethod = 'Orange Money' | 'MTN MoMo' | 'Wave';

export type AppSection = 'catalogue' | 'liste' | 'pass' | 'admin';

export interface OfflineEpisodeRecord {
  key: string; // `${seriesId}::${episodeNum}`
  seriesId: string;
  seriesTitle: string;
  episodeNum: number;
  episodeTitle: string;
  videoUrl: string;
  kind: 'video' | 'preview';
  sizeBytes: number;
  cachedAt: number;
  expiresAt: number;
}
