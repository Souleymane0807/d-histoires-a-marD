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

export interface RideauConfig {
  nom: string;
  wa: string;
  prixSerie: number;
  prixTout: number;
  codes: Record<string, string>;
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
