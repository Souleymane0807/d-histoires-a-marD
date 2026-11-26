import React, { useState } from 'react';
import { BellRing, FileVideo, Lock, LockOpen, Play, Plus, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { formatFCFA, isEpisodeRestricted } from '../data/catalog';
import { PosterMotif, RideauConfig, Series, VideosMap } from '../types';

interface StudioModalProps {
  config: RideauConfig;
  seriesList: Series[];
  videos: VideosMap;
  initialSeriesId?: string;
  initialEpisodeNum?: number;
  onClose: () => void;
  onUpdateConfig: (next: RideauConfig) => void;
  onUpdateEpisodeVideo: (seriesId: string, episodeNum: number, value: string) => void;
  onUpdateEpisodeRestriction: (seriesId: string, episodeNum: number, restricted: boolean) => void;
  onUploadEpisodeVideo: (
    seriesId: string,
    episodeNum: number,
    file: File,
    onProgress?: (percent: number) => void
  ) => Promise<{ ok: boolean; videoUrl?: string; error?: string }>;
  onNotifyEpisode: (series: Series, episodeNum: number) => void;
  onAddSeries: (series: Series) => void;
  onTestPlay: (seriesId: string, episodeNum: number) => void;
  onClearUnlocks: () => void;
  onResetAll: () => void;
}

export const StudioModal: React.FC<StudioModalProps> = ({
  config,
  seriesList,
  videos,
  initialSeriesId,
  initialEpisodeNum,
  onClose,
  onUpdateConfig,
  onUpdateEpisodeVideo,
  onUpdateEpisodeRestriction,
  onUploadEpisodeVideo,
  onNotifyEpisode,
  onAddSeries,
  onTestPlay,
  onClearUnlocks,
  onResetAll,
}) => {
  const [tab, setTab] = useState<'videos' | 'config' | 'nouvelle'>(
    seriesList.length === 0 ? 'nouvelle' : 'videos'
  );
  const [selectedSeriesId, setSelectedSeriesId] = useState<string>(
    initialSeriesId || seriesList[0]?.id || ''
  );
  const [selectedEp, setSelectedEp] = useState<number>(initialEpisodeNum || 1);
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const selectedSeries = seriesList.find((s) => s.id === selectedSeriesId) || seriesList[0];
  const currentVideoVal = selectedSeries ? (videos[selectedSeries.id] || [])[selectedEp - 1] || '' : '';
  const isLocalUpload = currentVideoVal.startsWith('/api/media/');

  // Config state
  const [waInput, setWaInput] = useState(config.wa);
  const [prixSerieInput, setPrixSerieInput] = useState(String(config.prixSerie));
  const [prixToutInput, setPrixToutInput] = useState(String(config.prixTout));
  const [newCodeKey, setNewCodeKey] = useState('');
  const [newCodeTarget, setNewCodeTarget] = useState('*');
  const [savedToast, setSavedToast] = useState<string | null>(null);

  // New series state
  const [newTitle, setNewTitle] = useState('');
  const [newCat, setNewCat] = useState('Famille');
  const [newLoc, setNewLoc] = useState('Abidjan');
  const [newSyn, setNewSyn] = useState('');
  const [newEps, setNewEps] = useState('8');
  const [newFree, setNewFree] = useState('4');

  const notify = (msg: string) => {
    setSavedToast(msg);
    window.setTimeout(() => setSavedToast(null), 2400);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateConfig({
      ...config,
      wa: waInput.trim() || config.wa,
      prixSerie: Math.max(100, Number(prixSerieInput) || config.prixSerie),
      prixTout: Math.max(100, Number(prixToutInput) || config.prixTout),
    });
    notify('Paramètres enregistrés');
  };

  const handleAddCode = () => {
    const clean = newCodeKey.trim().toUpperCase();
    if (!clean) return;
    onUpdateConfig({
      ...config,
      codes: { ...config.codes, [clean]: newCodeTarget },
    });
    setNewCodeKey('');
    notify(`Code ${clean} ajouté`);
  };

  const handleDeleteCode = (code: string) => {
    const nextCodes = { ...config.codes };
    delete nextCodes[code];
    onUpdateConfig({ ...config, codes: nextCodes });
  };

  const handleCreateSeries = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newSyn.trim()) return;
    const slug =
      newTitle
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') +
      '-' +
      Math.floor(100 + Math.random() * 899);

    const palettes: [string, string][] = [
      ['#ff4d6d', '#4a1a6b'],
      ['#ffb020', '#8a1c4a'],
      ['#2dd4bf', '#1b2a6b'],
      ['#a78bfa', '#7a1f3d'],
    ];
    const motifs: PosterMotif[] = ['curtain', 'ring', 'prism', 'silhouette'];
    const idx = seriesList.length % palettes.length;

    const epsCount = Math.max(1, Math.min(60, Number(newEps) || 8));
    const parsedFree = Number(newFree);
    const freeCount = Number.isFinite(parsedFree)
      ? Math.max(0, Math.min(epsCount, Math.round(parsedFree)))
      : Math.min(epsCount, 4);

    const created: Series = {
      id: slug,
      t: newTitle.trim(),
      cat: newCat.trim() || 'Drame',
      c: palettes[idx],
      eps: epsCount,
      free: freeCount,
      location: newLoc.trim() || 'Abidjan',
      durationPerEp: '2 min',
      motif: motifs[idx],
      rating: 4.8,
      addedAt: Date.now(),
      syn: newSyn.trim(),
    };
    onAddSeries(created);
    setSelectedSeriesId(created.id);
    setSelectedEp(1);
    setNewTitle('');
    setNewSyn('');
    setTab('videos');
    notify(`Série « ${created.t} » créée`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--rideau-overlay)] p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Studio d’administration Rideau"
    >
      <div className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-serif text-2xl font-bold text-[var(--rideau-text)]">
              Studio d’administration
            </h3>
            <p className="mt-1 text-sm text-[var(--rideau-muted)]">
              Édition rapide des vidéos, tarifs Mobile Money et codes d’accès réservée à l’administration.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le Studio"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--rideau-surface-2)] text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {savedToast && (
          <div role="status" className="mt-4 rounded-xl bg-[var(--rideau-bg)] px-4 py-2.5 text-xs font-semibold text-[#5be3a0]">
            {savedToast}
          </div>
        )}

        {/* Segmented tabs */}
        <div className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-[var(--rideau-bg)] p-1">
          <button
            type="button"
            onClick={() => setTab('videos')}
            className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'videos' ? 'bg-[var(--rideau-surface-2)] text-[var(--rideau-text)]' : 'text-[var(--rideau-muted)] hover:text-[var(--rideau-text)]'
            }`}
          >
            Vidéos
          </button>
          <button
            type="button"
            onClick={() => setTab('config')}
            className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'config' ? 'bg-[var(--rideau-surface-2)] text-[var(--rideau-text)]' : 'text-[var(--rideau-muted)] hover:text-[var(--rideau-text)]'
            }`}
          >
            Paiement & Codes
          </button>
          <button
            type="button"
            onClick={() => setTab('nouvelle')}
            className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'nouvelle' ? 'bg-[var(--rideau-surface-2)] text-[var(--rideau-text)]' : 'text-[var(--rideau-muted)] hover:text-[var(--rideau-text)]'
            }`}
          >
            + Série
          </button>
        </div>

        {/* Tab 1: Videos */}
        {tab === 'videos' && (
          !selectedSeries ? (
            <div className="mt-5 rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] p-6 text-center space-y-3">
              <p className="text-sm text-[var(--rideau-muted)]">
                Aucune série n’est encore créée. Créez votre première série pour lier des vidéos aux épisodes.
              </p>
              <button
                type="button"
                onClick={() => setTab('nouvelle')}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#ffb020] px-5 py-2 text-xs font-bold text-[#2a1a00] hover:bg-[#ffc048]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Créer la première série</span>
              </button>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="studio-series" className="block text-xs font-medium text-[var(--rideau-muted)]">
                    Série
                  </label>
                  <select
                    id="studio-series"
                    value={selectedSeries.id}
                    onChange={(e) => {
                      setSelectedSeriesId(e.target.value);
                      setSelectedEp(1);
                    }}
                    className="mt-1.5 w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3 py-2.5 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                  >
                    {seriesList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="studio-ep" className="block text-xs font-medium text-[var(--rideau-muted)]">
                    Épisode
                  </label>
                  <select
                    id="studio-ep"
                    value={selectedEp}
                    onChange={(e) => setSelectedEp(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3 py-2.5 text-sm text-[var(--rideau-text)] tabular-nums focus:border-[#ffb020] focus:outline-none"
                  >
                    {Array.from({ length: selectedSeries.eps }, (_, idx) => (
                      <option key={idx + 1} value={idx + 1}>
                        Épisode {idx + 1} {(videos[selectedSeries.id] || [])[idx] ? '· Vidéo liée' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <p className="block text-xs font-medium text-[var(--rideau-muted)]">
                    Vidéo depuis cet appareil (MP4, WebM, MOV · max 250 Mo)
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <input
                      id="studio-video-file"
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,video/*"
                      disabled={uploadPercent !== null}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file || !selectedSeries) return;
                        setUploadError(null);
                        setUploadPercent(1);
                        const res = await onUploadEpisodeVideo(
                          selectedSeries.id,
                          selectedEp,
                          file,
                          (pct) => setUploadPercent(pct)
                        );
                        setUploadPercent(null);
                        if (!res.ok) {
                          setUploadError(res.error || 'Échec du téléchargement de la vidéo.');
                        } else {
                          notify(`Vidéo importée pour l’épisode ${selectedEp}`);
                        }
                      }}
                      className="sr-only"
                    />
                    <label
                      htmlFor="studio-video-file"
                      className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#ffb020] px-5 py-2 text-xs font-bold text-[#2a1a00] transition-colors hover:bg-[#ffc048] whitespace-nowrap ${
                        uploadPercent !== null ? 'opacity-70 cursor-wait' : ''
                      }`}
                    >
                      <Upload className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {uploadPercent !== null
                          ? `Importation ${uploadPercent}%...`
                          : isLocalUpload
                          ? 'Remplacer depuis l’appareil'
                          : 'Choisir une vidéo sur l’appareil'}
                      </span>
                    </label>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onTestPlay(selectedSeries.id, selectedEp);
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--rideau-surface-2)] px-4 py-2 text-xs font-bold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)] whitespace-nowrap shrink-0"
                    >
                      <Play className="h-3.5 w-3.5 text-[#ffb020]" />
                      <span>Lire</span>
                    </button>

                    {(() => {
                      const restricted = isEpisodeRestricted(selectedSeries, selectedEp);
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateEpisodeRestriction(selectedSeries.id, selectedEp, !restricted);
                            notify(
                              `Épisode ${selectedEp} défini comme ${
                                !restricted ? 'restreint' : 'gratuit'
                              }`
                            );
                          }}
                          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
                            restricted
                              ? 'border-[#ffb020]/40 bg-[#ffb020]/10 text-[#ffb020]'
                              : 'border-[#5be3a0]/40 bg-[#5be3a0]/10 text-[#5be3a0]'
                          }`}
                        >
                          {restricted ? (
                            <>
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Restreint</span>
                            </>
                          ) : (
                            <>
                              <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Gratuit</span>
                            </>
                          )}
                        </button>
                      );
                    })()}
                  </div>
                </div>

                {uploadError && (
                  <p role="alert" className="text-xs font-medium text-[#ff4d6d]">
                    {uploadError}
                  </p>
                )}

                {isLocalUpload && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#5be3a0]/35 bg-[var(--rideau-bg)] px-3.5 py-2.5 text-xs">
                    <span className="inline-flex items-center gap-2 font-medium text-[#5be3a0]">
                      <FileVideo className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Vidéo de l’appareil liée à l’épisode {selectedEp}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateEpisodeVideo(selectedSeries.id, selectedEp, '')}
                      className="text-xs font-medium text-[var(--rideau-muted)] hover:text-[#ff4d6d]"
                    >
                      Retirer
                    </button>
                  </div>
                )}

                <div>
                  <label htmlFor="studio-video-url" className="block text-xs font-medium text-[var(--rideau-muted)]">
                    Ou coller un ID YouTube / une URL directe (.mp4 / .webm)
                  </label>
                  <input
                    id="studio-video-url"
                    type="text"
                    value={isLocalUpload ? '' : currentVideoVal}
                    onChange={(e) => onUpdateEpisodeVideo(selectedSeries.id, selectedEp, e.target.value)}
                    placeholder="Ex : dQw4w9WgXcQ ou https://.../ep1.mp4"
                    className="mt-1.5 w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2.5 text-sm text-[var(--rideau-text)] placeholder:text-[var(--rideau-muted)]/50 focus:border-[#ffb020] focus:outline-none"
                  />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] p-3.5">
                  <p className="text-xs text-[var(--rideau-muted)]">
                    Annoncer la sortie de l’épisode {selectedEp} via notification push :
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onNotifyEpisode(selectedSeries, selectedEp);
                      notify(`Notification envoyée pour l’épisode ${selectedEp}`);
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--rideau-surface-2)] px-4 py-1.5 text-xs font-semibold text-[#ffb020] hover:bg-[var(--rideau-surface-3)] whitespace-nowrap"
                  >
                    <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Notifier les abonnés</span>
                  </button>
                </div>
              </div>
            </div>
          )
        )}

        {/* Tab 2: Config & Codes */}
        {tab === 'config' && (
          <div className="mt-5 space-y-6">
            <form onSubmit={handleSaveSettings} className="space-y-3">
              <div>
                <label htmlFor="cfg-wa" className="block text-xs font-medium text-[var(--rideau-muted)]">
                  Numéro WhatsApp (format international sans +)
                </label>
                <input
                  id="cfg-wa"
                  type="text"
                  value={waInput}
                  onChange={(e) => setWaInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2.5 font-mono text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cfg-prix-serie" className="block text-xs font-medium text-[var(--rideau-muted)]">
                    Prix 1 série (FCFA)
                  </label>
                  <input
                    id="cfg-prix-serie"
                    type="number"
                    value={prixSerieInput}
                    onChange={(e) => setPrixSerieInput(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2.5 font-mono text-sm text-[var(--rideau-text)] tabular-nums focus:border-[#ffb020] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cfg-prix-tout" className="block text-xs font-medium text-[var(--rideau-muted)]">
                    Prix Pass 30j (FCFA)
                  </label>
                  <input
                    id="cfg-prix-tout"
                    type="number"
                    value={prixToutInput}
                    onChange={(e) => setPrixToutInput(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2.5 font-mono text-sm text-[var(--rideau-text)] tabular-nums focus:border-[#ffb020] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="min-h-[42px] rounded-full bg-[#ffb020] px-5 py-2 text-xs font-bold text-[#2a1a00] hover:bg-[#ffc048]"
              >
                Enregistrer ({formatFCFA(Number(prixSerieInput) || config.prixSerie)} / {formatFCFA(Number(prixToutInput) || config.prixTout)})
              </button>
            </form>

            <div className="border-t border-[var(--rideau-border)] pt-4 space-y-3">
              <p className="text-xs font-semibold text-[var(--rideau-muted)]">Codes d’accès actifs</p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newCodeKey}
                  onChange={(e) => setNewCodeKey(e.target.value.toUpperCase())}
                  placeholder="Nouveau code (ex: VIP-ABIDJAN)"
                  className="min-w-0 flex-1 rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3 py-2 font-mono text-xs uppercase text-[var(--rideau-text)]"
                />
                <select
                  value={newCodeTarget}
                  onChange={(e) => setNewCodeTarget(e.target.value)}
                  className="rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3 py-2 text-xs text-[var(--rideau-text)]"
                >
                  <option value="*">Toutes les séries (30j)</option>
                  {seriesList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.t}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddCode}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[var(--rideau-surface-2)] px-4 py-1.5 text-xs font-semibold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Ajouter</span>
                </button>
              </div>

              <div className="divide-y divide-[var(--rideau-border)] rounded-xl bg-[var(--rideau-bg)] px-3">
                {Object.entries(config.codes).map(([code, target]) => (
                  <div key={code} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <span className="font-mono font-semibold text-[#ffb020]">{code}</span>
                      <span className="ml-2 text-[var(--rideau-muted)]">
                        → {target === '*' ? 'Tout débloqué' : seriesList.find((s) => s.id === target)?.t || target}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteCode(code)}
                      aria-label={`Supprimer le code ${code}`}
                      className="p-1.5 text-[var(--rideau-muted)] hover:text-[#ff4d6d]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-[var(--rideau-border)] pt-4">
              <button
                type="button"
                onClick={() => {
                  onClearUnlocks();
                  notify('Déblocages réinitialisés');
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--rideau-surface-2)] px-4 py-2 text-xs font-medium text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reverrouiller les séries</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  notify('Catalogue restauré par défaut');
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--rideau-surface-2)] px-4 py-2 text-xs font-medium text-[#ff4d6d] hover:bg-[var(--rideau-surface-3)]"
              >
                <span>Tout réinitialiser</span>
              </button>
            </div>
          </div>
        )}

        {/* Tab 3: New Series */}
        {tab === 'nouvelle' && (
          <form onSubmit={handleCreateSeries} className="mt-5 space-y-3">
            <div>
              <label htmlFor="new-title" className="block text-xs font-medium text-[var(--rideau-muted)]">
                Titre de la série
              </label>
              <input
                id="new-title"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Ex : Les secrets de Yopougon"
                className="mt-1 w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2.5 text-sm text-[var(--rideau-text)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-cat" className="block text-xs font-medium text-[var(--rideau-muted)]">
                  Catégorie
                </label>
                <input
                  id="new-cat"
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2.5 text-sm text-[var(--rideau-text)]"
                />
              </div>
              <div>
                <label htmlFor="new-loc" className="block text-xs font-medium text-[var(--rideau-muted)]">
                  Lieu
                </label>
                <input
                  id="new-loc"
                  value={newLoc}
                  onChange={(e) => setNewLoc(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2.5 text-sm text-[var(--rideau-text)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-eps" className="block text-xs font-medium text-[var(--rideau-muted)]">
                  Nombre d’épisodes
                </label>
                <input
                  id="new-eps"
                  type="number"
                  min="1"
                  max="60"
                  value={newEps}
                  onChange={(e) => setNewEps(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2.5 text-sm text-[var(--rideau-text)] tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="new-free" className="block text-xs font-medium text-[var(--rideau-muted)]">
                  Épisodes gratuits
                </label>
                <input
                  id="new-free"
                  type="number"
                  min="0"
                  max="60"
                  value={newFree}
                  onChange={(e) => setNewFree(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2.5 text-sm text-[var(--rideau-text)] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label htmlFor="new-syn" className="block text-xs font-medium text-[var(--rideau-muted)]">
                Synopsis
              </label>
              <textarea
                id="new-syn"
                required
                rows={3}
                value={newSyn}
                onChange={(e) => setNewSyn(e.target.value)}
                placeholder="Résumé dramatique en 2 phrases..."
                className="mt-1 w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2.5 text-sm text-[var(--rideau-text)]"
              />
            </div>

            <button
              type="submit"
              className="min-h-[44px] w-full rounded-full bg-[#ffb020] py-2.5 text-sm font-bold text-[#2a1a00] hover:bg-[#ffc048]"
            >
              Ajouter au catalogue
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
