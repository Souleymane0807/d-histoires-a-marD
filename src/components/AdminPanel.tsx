import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileVideo,
  Film,
  Handshake,
  KeyRound,
  LayoutDashboard,
  Lock,
  LockOpen,
  Pencil,
  Percent,
  Play,
  Plus,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
  Upload,
  Users,
  Video,
  Wallet,
} from 'lucide-react';
import {
  countFreeEpisodes,
  formatFCFA,
  isEpisodeRestricted,
  isSeriesUnlocked,
} from '../data/catalog';
import { PushAlertRecord, PushPreferences } from '../hooks/usePushNotifications';
import {
  AffiliateApplication,
  AffiliateCreator,
  AffiliateSaleRecord,
  PosterMotif,
  RideauConfig,
  Series,
  UnlockMap,
  VideosMap,
  WatchProgressMap,
} from '../types';
import { PushPreferencesCard } from './PushNotificationsPanel';

type AdminTab = 'overview' | 'series' | 'episodes' | 'monetization' | 'affiliates' | 'alerts';

interface AdminPanelProps {
  config: RideauConfig;
  seriesList: Series[];
  videos: VideosMap;
  leads: string[];
  affiliates: AffiliateCreator[];
  affiliateSales: AffiliateSaleRecord[];
  affiliateApplications: AffiliateApplication[];
  unlocks: UnlockMap;
  passExpiry: number | null;
  progress: WatchProgressMap;
  pushPermission: NotificationPermission | 'unsupported';
  pushPreferences: PushPreferences;
  pushStatusMessage: string | null;
  pushHistory: PushAlertRecord[];
  onBackToCatalog: () => void;
  onLogoutAdmin: () => void;
  onOpenSeries: (seriesId: string) => void;
  onPlayEpisode: (seriesId: string, episodeNum: number) => void;
  onUpdateConfig: (next: RideauConfig) => void;
  onAddSeries: (series: Series) => void;
  onUpdateSeries: (series: Series) => void;
  onDeleteSeries: (seriesId: string) => void;
  onUpdateEpisodeTitle: (seriesId: string, episodeNum: number, title: string) => void;
  onUpdateEpisodeVideo: (seriesId: string, episodeNum: number, value: string) => void;
  onUpdateEpisodeRestriction: (seriesId: string, episodeNum: number, restricted: boolean) => void;
  onUploadEpisodeVideo: (
    seriesId: string,
    episodeNum: number,
    file: File,
    onProgress?: (percent: number) => void
  ) => Promise<{ ok: boolean; videoUrl?: string; error?: string }>;
  onNotifyEpisode: (series: Series, episodeNum: number) => void;
  onBroadcastNotification: (payload: {
    kind: 'new_series' | 'new_episode';
    title: string;
    body: string;
    seriesId?: string;
    episodeNum?: number;
  }) => void;
  onEnablePush: () => void;
  onDisablePush: () => void;
  onTogglePushCategory: (key: 'newSeries' | 'newEpisodes') => void;
  onTestPush: () => void;
  onOpenAlert: (alert: PushAlertRecord) => void;
  onClearPushHistory: () => void;
  onDeleteLead: (contact: string) => void;
  onCreateAffiliate: (payload: {
    name: string;
    contact: string;
    code: string;
    commissionRate: number;
    active?: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  onUpdateAffiliate: (
    id: string,
    payload: Partial<Pick<AffiliateCreator, 'name' | 'contact' | 'code' | 'commissionRate' | 'active'>>
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteAffiliate: (id: string) => void;
  onRecordAffiliateSale: (payload: {
    creatorId: string;
    plan: 'series' | 'all';
    seriesId?: string;
    grossAmount?: number;
    status?: 'pending' | 'paid';
  }) => Promise<{ ok: boolean; error?: string }>;
  onToggleAffiliateSaleStatus: (saleId: string, nextStatus: 'pending' | 'paid') => void;
  onDeleteAffiliateSale: (saleId: string) => void;
  onPayoutAffiliate: (creatorId: string) => void;
  onApproveAffiliateApplication: (
    appId: string,
    commissionRate?: number
  ) => Promise<{ ok: boolean; error?: string }>;
  onDismissAffiliateApplication: (appId: string) => void;
  onClearUnlocks: () => void;
  onResetAll: () => void;
  onOpenStudio: (seriesId?: string, episodeNum?: number) => void;
}

const PALETTES: { label: string; colors: [string, string] }[] = [
  { label: 'Carmin & Prune', colors: ['#ff4d6d', '#4a1a6b'] },
  { label: 'Ambre & Grenat', colors: ['#ffb020', '#8a1c4a'] },
  { label: 'Émeraude & Indigo', colors: ['#2dd4bf', '#1b2a6b'] },
  { label: 'Lavande & Bordeaux', colors: ['#a78bfa', '#7a1f3d'] },
];

const MOTIFS: { value: PosterMotif; label: string }[] = [
  { value: 'curtain', label: 'Rideau de scène' },
  { value: 'ring', label: 'Alliances' },
  { value: 'prism', label: 'Prisme' },
  { value: 'silhouette', label: 'Arche' },
];

export const AdminPanel: React.FC<AdminPanelProps> = ({
  config,
  seriesList,
  videos,
  leads,
  affiliates,
  affiliateSales,
  affiliateApplications,
  unlocks,
  passExpiry,
  progress,
  pushPermission,
  pushPreferences,
  pushStatusMessage,
  pushHistory,
  onBackToCatalog,
  onLogoutAdmin,
  onOpenSeries,
  onPlayEpisode,
  onUpdateConfig,
  onAddSeries,
  onUpdateSeries,
  onDeleteSeries,
  onUpdateEpisodeTitle,
  onUpdateEpisodeVideo,
  onUpdateEpisodeRestriction,
  onUploadEpisodeVideo,
  onNotifyEpisode,
  onBroadcastNotification,
  onEnablePush,
  onDisablePush,
  onTogglePushCategory,
  onTestPush,
  onOpenAlert,
  onClearPushHistory,
  onDeleteLead,
  onCreateAffiliate,
  onUpdateAffiliate,
  onDeleteAffiliate,
  onRecordAffiliateSale,
  onToggleAffiliateSaleStatus,
  onDeleteAffiliateSale,
  onPayoutAffiliate,
  onApproveAffiliateApplication,
  onDismissAffiliateApplication,
  onClearUnlocks,
  onResetAll,
  onOpenStudio,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  // Series tab state
  const [seriesQuery, setSeriesQuery] = useState('');
  const [editingSeriesId, setEditingSeriesId] = useState<string | null>(null);
  const [isCreatingSeries, setIsCreatingSeries] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Series form state (shared for create/edit)
  const [formTitle, setFormTitle] = useState('');
  const [formCat, setFormCat] = useState('Famille');
  const [formLoc, setFormLoc] = useState('Abidjan');
  const [formEps, setFormEps] = useState('8');
  const [formFree, setFormFree] = useState('4');
  const [formDuration, setFormDuration] = useState('2 min');
  const [formRating, setFormRating] = useState('4.8');
  const [formMotif, setFormMotif] = useState<PosterMotif>('curtain');
  const [formPaletteIdx, setFormPaletteIdx] = useState(0);
  const [formSyn, setFormSyn] = useState('');

  // Episodes tab state
  const [epSeriesId, setEpSeriesId] = useState<string>(seriesList[0]?.id || '');
  const [epSearch, setEpSearch] = useState('');
  const [uploadProgressMap, setUploadProgressMap] = useState<Record<string, number>>({});
  const [uploadErrorMsg, setUploadErrorMsg] = useState<string | null>(null);

  // Monetization tab state
  const [brandInput, setBrandInput] = useState(config.nom);
  const [waInput, setWaInput] = useState(config.wa);
  const [prixSerieInput, setPrixSerieInput] = useState(String(config.prixSerie));
  const [prixToutInput, setPrixToutInput] = useState(String(config.prixTout));
  const [newCodeKey, setNewCodeKey] = useState('');
  const [newCodeTarget, setNewCodeTarget] = useState('*');
  const [newCodeCreatorId, setNewCodeCreatorId] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Affiliates tab state
  const [defaultRateInput, setDefaultRateInput] = useState(String(config.defaultAffiliateRate ?? 20));
  const [editingAffId, setEditingAffId] = useState<string | null>(null);
  const [affName, setAffName] = useState('');
  const [affContact, setAffContact] = useState('');
  const [affCode, setAffCode] = useState('');
  const [affRate, setAffRate] = useState(String(config.defaultAffiliateRate ?? 20));
  const [affActive, setAffActive] = useState(true);
  const [affFormError, setAffFormError] = useState<string | null>(null);
  const [copiedAffLinkId, setCopiedAffLinkId] = useState<string | null>(null);

  // Manual sale attribution state
  const [saleCreatorId, setSaleCreatorId] = useState<string>(affiliates[0]?.id || '');
  const [salePlan, setSalePlan] = useState<'series' | 'all'>('series');
  const [saleSeriesId, setSaleSeriesId] = useState<string>(seriesList[0]?.id || '');

  useEffect(() => {
    setBrandInput(config.nom);
    setWaInput(config.wa);
    setPrixSerieInput(String(config.prixSerie));
    setPrixToutInput(String(config.prixTout));
    setDefaultRateInput(String(config.defaultAffiliateRate ?? 20));
  }, [config.nom, config.wa, config.prixSerie, config.prixTout, config.defaultAffiliateRate]);

  useEffect(() => {
    if (affiliates.length > 0 && !affiliates.some((a) => a.id === saleCreatorId)) {
      setSaleCreatorId(affiliates[0].id);
    }
  }, [affiliates, saleCreatorId]);

  useEffect(() => {
    if (seriesList.length > 0 && !seriesList.some((s) => s.id === saleSeriesId)) {
      setSaleSeriesId(seriesList[0].id);
    }
  }, [seriesList, saleSeriesId]);

  // Alerts / Leads tab state
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [broadcastSeriesId, setBroadcastSeriesId] = useState<string>(seriesList[0]?.id || '');
  const [broadcastKind, setBroadcastKind] = useState<'new_episode' | 'new_series'>('new_episode');
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  // Computed metrics (real data only)
  const metrics = useMemo(() => {
    const totalEpisodes = seriesList.reduce((acc, s) => acc + s.eps, 0);
    const linkedVideos = seriesList.reduce((acc, s) => {
      const arr = videos[s.id] || [];
      return acc + arr.filter((v) => Boolean(v && v.trim())).length;
    }, 0);
    const totalCodes = Object.keys(config.codes).length;
    const unlockedSeriesCount = seriesList.filter((s) => isSeriesUnlocked(s.id, unlocks)).length;
    const watchedCount = Object.values(progress).reduce((acc, p) => acc + p.watched.length, 0);

    return {
      totalSeries: seriesList.length,
      totalEpisodes,
      linkedVideos,
      totalCodes,
      unlockedSeriesCount,
      watchedCount,
      leadsCount: leads.length,
      pushCount: pushHistory.length,
    };
  }, [config.codes, leads.length, progress, pushHistory.length, seriesList, unlocks, videos]);

  const filteredAdminSeries = useMemo(() => {
    const q = seriesQuery.trim().toLowerCase();
    if (!q) return seriesList;
    return seriesList.filter(
      (s) =>
        s.t.toLowerCase().includes(q) ||
        s.cat.toLowerCase().includes(q) ||
        s.location.toLowerCase().includes(q)
    );
  }, [seriesList, seriesQuery]);

  useEffect(() => {
    if (seriesList.length > 0 && !seriesList.some((s) => s.id === epSeriesId)) {
      setEpSeriesId(seriesList[0].id);
    }
  }, [epSeriesId, seriesList]);

  const activeEpisodeSeries = useMemo(
    () => seriesList.find((s) => s.id === epSeriesId) || seriesList[0],
    [epSeriesId, seriesList]
  );

  const tabMeta: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Vue d’ensemble', icon: LayoutDashboard },
    { id: 'series', label: 'Séries & Catalogue', icon: Film },
    { id: 'episodes', label: 'Épisodes & Vidéos', icon: Video },
    { id: 'monetization', label: 'Tarifs & Codes', icon: KeyRound },
    { id: 'affiliates', label: 'Affiliation créateurs', icon: Handshake },
    { id: 'alerts', label: 'Alertes & Abonnés', icon: Users },
  ];

  const currentTabLabel = tabMeta.find((t) => t.id === activeTab)?.label || 'Administration';

  const startCreateSeries = () => {
    setEditingSeriesId(null);
    setIsCreatingSeries(true);
    setFormTitle('');
    setFormCat('Famille');
    setFormLoc('Cocody, Abidjan');
    setFormEps('8');
    setFormFree('4');
    setFormDuration('2 min');
    setFormRating('4.8');
    setFormMotif('curtain');
    setFormPaletteIdx(seriesList.length % PALETTES.length);
    setFormSyn('');
    setActiveTab('series');
  };

  const startEditSeries = (s: Series) => {
    setIsCreatingSeries(false);
    setEditingSeriesId(s.id);
    setFormTitle(s.t);
    setFormCat(s.cat);
    setFormLoc(s.location);
    setFormEps(String(s.eps));
    setFormFree(String(s.free));
    setFormDuration(s.durationPerEp);
    setFormRating(String(s.rating ?? 4.8));
    setFormMotif(s.motif);
    const pIdx = PALETTES.findIndex((p) => p.colors[0] === s.c[0] && p.colors[1] === s.c[1]);
    setFormPaletteIdx(pIdx >= 0 ? pIdx : 0);
    setFormSyn(s.syn);
    setActiveTab('series');
  };

  const handleSaveSeriesForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formSyn.trim()) return;
    const epsNum = Math.max(1, Math.min(60, Number(formEps) || 8));
    const parsedFree = Number(formFree);
    const freeNum = Number.isFinite(parsedFree)
      ? Math.max(0, Math.min(epsNum, Math.round(parsedFree)))
      : Math.min(epsNum, 4);
    const ratingNum = Math.max(1, Math.min(5, Number(formRating) || 4.8));
    const chosenPalette = PALETTES[formPaletteIdx]?.colors || PALETTES[0].colors;

    if (editingSeriesId) {
      const existing = seriesList.find((s) => s.id === editingSeriesId);
      if (!existing) return;
      onUpdateSeries({
        ...existing,
        t: formTitle.trim(),
        cat: formCat.trim() || 'Drame',
        location: formLoc.trim() || 'Abidjan',
        eps: epsNum,
        free: freeNum,
        durationPerEp: formDuration.trim() || '2 min',
        rating: Number(ratingNum.toFixed(1)),
        motif: formMotif,
        c: chosenPalette,
        syn: formSyn.trim(),
      });
      setEditingSeriesId(null);
      showToast(`Série « ${formTitle.trim()} » mise à jour`);
      return;
    }

    const slug =
      formTitle
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') +
      '-' +
      Math.floor(100 + Math.random() * 899);

    const created: Series = {
      id: slug,
      t: formTitle.trim(),
      cat: formCat.trim() || 'Drame',
      location: formLoc.trim() || 'Abidjan',
      eps: epsNum,
      free: freeNum,
      durationPerEp: formDuration.trim() || '2 min',
      rating: Number(ratingNum.toFixed(1)),
      addedAt: Date.now(),
      motif: formMotif,
      c: chosenPalette,
      syn: formSyn.trim(),
    };
    onAddSeries(created);
    setEpSeriesId(created.id);
    setIsCreatingSeries(false);
    showToast(`Nouvelle série « ${created.t} » publiée`);
  };

  const handleSaveMonetization = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateConfig({
      ...config,
      nom: brandInput.trim() || config.nom,
      wa: waInput.trim() || config.wa,
      prixSerie: Math.max(100, Number(prixSerieInput) || config.prixSerie),
      prixTout: Math.max(100, Number(prixToutInput) || config.prixTout),
    });
    showToast('Paramètres commerciaux enregistrés');
  };

  const handleGenerateCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    for (let i = 0; i < 4; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    setNewCodeKey(`RIDEAU-${suffix}`);
  };

  const handleAddCode = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCodeKey.trim().toUpperCase();
    if (!clean) return;
    const nextCodeAffiliates = { ...(config.codeAffiliates || {}) };
    if (newCodeCreatorId) {
      nextCodeAffiliates[clean] = newCodeCreatorId;
    } else {
      delete nextCodeAffiliates[clean];
    }
    onUpdateConfig({
      ...config,
      codes: { ...config.codes, [clean]: newCodeTarget },
      codeAffiliates: nextCodeAffiliates,
    });
    setNewCodeKey('');
    setNewCodeCreatorId('');
    showToast(`Code ${clean} activé`);
  };

  const handleDeleteCode = (code: string) => {
    const next = { ...config.codes };
    delete next[code];
    const nextCodeAffiliates = { ...(config.codeAffiliates || {}) };
    delete nextCodeAffiliates[code];
    onUpdateConfig({ ...config, codes: next, codeAffiliates: nextCodeAffiliates });
    showToast(`Code ${code} supprimé`);
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const affiliateStats = useMemo(() => {
    const activeCount = affiliates.filter((a) => a.active).length;
    const grossTotal = affiliateSales.reduce((sum, s) => sum + s.grossAmount, 0);
    const pendingTotal = affiliateSales
      .filter((s) => s.status === 'pending')
      .reduce((sum, s) => sum + s.commissionAmount, 0);
    const paidTotal = affiliateSales
      .filter((s) => s.status === 'paid')
      .reduce((sum, s) => sum + s.commissionAmount, 0);
    return {
      activeCount,
      grossTotal,
      pendingTotal,
      paidTotal,
      salesCount: affiliateSales.length,
    };
  }, [affiliates, affiliateSales]);

  const handleGenerateAffCode = () => {
    const prefix =
      affName
        .trim()
        .toUpperCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 5) || 'CREA';
    const suffix = Math.floor(10 + Math.random() * 89);
    setAffCode(`${prefix}-${suffix}`);
  };

  const handleSaveDefaultRate = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.max(1, Math.min(80, Math.round(Number(defaultRateInput) || 20)));
    onUpdateConfig({ ...config, defaultAffiliateRate: parsed });
    showToast(`Taux d’intérêt par défaut fixé à ${parsed}%`);
  };

  const handleSubmitAffiliate = async (e: React.FormEvent) => {
    e.preventDefault();
    setAffFormError(null);
    const parsedRate = Number(affRate);
    const cleanRate = Number.isFinite(parsedRate)
      ? Math.max(1, Math.min(80, Number(parsedRate.toFixed(1))))
      : config.defaultAffiliateRate ?? 20;

    if (editingAffId) {
      const res = await onUpdateAffiliate(editingAffId, {
        name: affName,
        contact: affContact,
        code: affCode,
        commissionRate: cleanRate,
        active: affActive,
      });
      if (!res.ok) {
        setAffFormError(res.error || 'Modification impossible.');
        return;
      }
      setEditingAffId(null);
      setAffName('');
      setAffContact('');
      setAffCode('');
      setAffRate(String(config.defaultAffiliateRate ?? 20));
      setAffActive(true);
      showToast('Créateur affilié mis à jour');
      return;
    }

    const res = await onCreateAffiliate({
      name: affName,
      contact: affContact,
      code: affCode,
      commissionRate: cleanRate,
      active: affActive,
    });
    if (!res.ok) {
      setAffFormError(res.error || 'Création impossible.');
      return;
    }
    setAffName('');
    setAffContact('');
    setAffCode('');
    setAffRate(String(config.defaultAffiliateRate ?? 20));
    setAffActive(true);
    showToast('Nouveau créateur affilié créé');
  };

  const handleCopyAffiliateLink = async (creator: AffiliateCreator) => {
    const link = `${window.location.origin}/?ref=${encodeURIComponent(creator.code)}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedAffLinkId(creator.id);
      window.setTimeout(() => setCopiedAffLinkId(null), 2000);
      showToast(`Lien d’affiliation ${creator.code} copié`);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleRecordManualSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleCreatorId) return;
    const res = await onRecordAffiliateSale({
      creatorId: saleCreatorId,
      plan: salePlan,
      seriesId: salePlan === 'series' ? saleSeriesId : undefined,
    });
    if (res.ok) {
      showToast('Vente affiliée enregistrée et commission calculée');
    }
  };

  const handleExportAffiliatesCSV = () => {
    if (affiliateSales.length === 0) return;
    const header = 'date,createur,code,offre,brut_fcfa,taux_pct,commission_fcfa,statut,source';
    const rows = affiliateSales.map((s) =>
      [
        new Date(s.createdAt).toISOString(),
        `"${s.creatorName.replace(/"/g, '""')}"`,
        s.creatorCode,
        s.plan === 'all' ? 'Pass 30j' : `"${(s.seriesTitle || 'Série').replace(/"/g, '""')}"`,
        s.grossAmount,
        s.commissionRate,
        s.commissionAmount,
        s.status === 'paid' ? 'Versé' : 'En attente',
        s.source,
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rideau-affiliation-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Journal d’affiliation exporté en CSV');
  };

  const handleDeleteLead = (lead: string) => {
    onDeleteLead(lead);
    showToast('Contact supprimé');
  };

  const handleExportLeadsCSV = () => {
    if (leads.length === 0) return;
    const csv = ['contact', ...leads.map((l) => `"${l.replace(/"/g, '""')}"`)].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rideau-abonnes-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Export CSV téléchargé');
  };

  const handleExportBackupJSON = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      config,
      seriesList,
      videos,
      alerts: leads,
      affiliates,
      affiliateSales,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rideau-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Sauvegarde JSON téléchargée');
  };

  const handleBroadcastSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastBody.trim()) return;
    onBroadcastNotification({
      kind: broadcastKind,
      title: broadcastTitle.trim(),
      body: broadcastBody.trim(),
      seriesId: broadcastSeriesId || undefined,
      episodeNum: broadcastKind === 'new_episode' ? 1 : undefined,
    });
    setBroadcastTitle('');
    setBroadcastBody('');
    showToast('Annonce push diffusée aux abonnés');
  };

  return (
    <section aria-label="Panel d’administration Rideau" className="space-y-6 pt-2">
      {/* Contextual Top Header */}
      <div className="flex flex-col gap-4 border-b border-[var(--rideau-border)] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[var(--rideau-muted)]">
            {config.nom} <span aria-hidden="true">/</span> Administration <span aria-hidden="true">/</span>{' '}
            <span className="text-[var(--rideau-text)]">{currentTabLabel}</span>
          </p>
          <h1 className="font-serif text-3xl font-bold text-[var(--rideau-text)]">
            Panel d’administration
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[var(--rideau-border)] bg-[var(--rideau-surface)] px-4 py-2 text-xs font-semibold text-[var(--rideau-text)] transition-colors hover:bg-[var(--rideau-surface-2)] whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Voir le catalogue</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenStudio(activeEpisodeSeries?.id, 1)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[var(--rideau-surface-2)] px-4 py-2 text-xs font-semibold text-[var(--rideau-text)] transition-colors hover:bg-[var(--rideau-surface-3)] whitespace-nowrap"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#ffb020]" aria-hidden="true" />
            <span>Studio rapide</span>
          </button>
          <button
            type="button"
            onClick={startCreateSeries}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#ffb020] px-4 py-2 text-xs font-bold text-[#2a1a00] transition-colors hover:bg-[#ffc048] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Nouvelle série</span>
          </button>
          <button
            type="button"
            onClick={onLogoutAdmin}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[var(--rideau-border)] bg-[var(--rideau-surface)] px-4 py-2 text-xs font-semibold text-[var(--rideau-muted)] transition-colors hover:border-[#ff4d6d]/50 hover:text-[#ff4d6d] whitespace-nowrap"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Verrouiller</span>
          </button>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl border border-[#5be3a0]/30 bg-[var(--rideau-surface)] px-4 py-3 text-xs font-semibold text-[#5be3a0]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {/* Workspace Layout: Sidebar + Main Viewport */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* Workspace Sidebar Navigation */}
        <aside className="w-full shrink-0 lg:w-60" aria-label="Sections d’administration">
          <nav className="no-scrollbar flex gap-1.5 overflow-x-auto rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-1.5 lg:flex-col">
            {tabMeta.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex min-h-[42px] items-center gap-2.5 rounded-xl px-3.5 py-2 text-left text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[var(--rideau-surface-2)] text-[#ffb020]'
                      : 'text-[var(--rideau-muted)] hover:bg-[var(--rideau-surface-alt)] hover:text-[var(--rideau-text)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace Content */}
        <div className="min-w-0 flex-1 space-y-6">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Single-elevation 4-column KPI strip */}
              <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-5 space-y-1.5">
                  <p className="text-xs font-medium text-[var(--rideau-muted)]">Séries publiées</p>
                  <p className="font-mono text-2xl font-bold text-[var(--rideau-text)] tabular-nums">
                    {metrics.totalSeries}
                  </p>
                  <p className="text-xs text-[var(--rideau-muted)] tabular-nums">
                    {metrics.totalEpisodes} épisodes au total
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-5 space-y-1.5">
                  <p className="text-xs font-medium text-[var(--rideau-muted)]">Vidéos liées</p>
                  <p className="font-mono text-2xl font-bold text-[var(--rideau-text)] tabular-nums">
                    {metrics.linkedVideos}
                    <span className="text-sm font-normal text-[var(--rideau-muted)]">
                      /{metrics.totalEpisodes}
                    </span>
                  </p>
                  <p className="text-xs text-[var(--rideau-muted)]">Sources YouTube ou MP4</p>
                </div>

                <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-5 space-y-1.5">
                  <p className="text-xs font-medium text-[var(--rideau-muted)]">Codes d’accès actifs</p>
                  <p className="font-mono text-2xl font-bold text-[#ffb020] tabular-nums">
                    {metrics.totalCodes}
                  </p>
                  <p className="text-xs text-[var(--rideau-muted)] tabular-nums">
                    {metrics.unlockedSeriesCount} séries débloquées ici
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-5 space-y-1.5">
                  <p className="text-xs font-medium text-[var(--rideau-muted)]">Inscrits & alertes</p>
                  <p className="font-mono text-2xl font-bold text-[var(--rideau-text)] tabular-nums">
                    {metrics.leadsCount}
                  </p>
                  <p className="text-xs text-[var(--rideau-muted)] tabular-nums">
                    {metrics.pushCount} notifications envoyées
                  </p>
                </div>
              </div>

              {/* High-Density Catalog Overview Table */}
              <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rideau-border)] px-5 py-4">
                  <div>
                    <h2 className="font-serif text-xl font-bold text-[var(--rideau-text)]">
                      État du catalogue
                    </h2>
                    <p className="text-xs text-[var(--rideau-muted)]">
                      Couverture vidéo, épisodes gratuits et accès directs d’édition.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportBackupJSON}
                    className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[var(--rideau-border)] px-3.5 py-1.5 text-xs font-semibold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-2)] whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5 text-[#ffb020]" aria-hidden="true" />
                    <span>Exporter JSON</span>
                  </button>
                </div>

                {seriesList.length === 0 ? (
                  <div className="p-8 text-center space-y-3">
                    <p className="text-sm font-medium text-[var(--rideau-text)]">
                      Le catalogue est actuellement vierge.
                    </p>
                    <p className="text-xs text-[var(--rideau-muted)]">
                      Créez votre première série pour configurer les épisodes et vos vidéos.
                    </p>
                    <button
                      type="button"
                      onClick={startCreateSeries}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#ffb020] px-5 py-2 text-xs font-bold text-[#2a1a00] hover:bg-[#ffc048]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Créer la première série</span>
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--rideau-border)] text-[var(--rideau-muted)]">
                        <tr>
                          <th className="px-5 py-3 font-medium">Série</th>
                          <th className="px-4 py-3 font-medium">Catégorie</th>
                          <th className="px-4 py-3 font-medium text-right">Épisodes</th>
                          <th className="px-4 py-3 font-medium text-right">Vidéos liées</th>
                          <th className="px-4 py-3 font-medium text-right">Note</th>
                          <th className="px-5 py-3 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--rideau-border)]">
                        {seriesList.map((s) => {
                          const linked = (videos[s.id] || []).filter((v) => Boolean(v && v.trim())).length;
                          return (
                            <tr key={s.id} className="hover:bg-[var(--rideau-surface-alt)]/60">
                              <td className="px-5 py-3">
                                <button
                                  type="button"
                                  onClick={() => onOpenSeries(s.id)}
                                  className="font-semibold text-[var(--rideau-text)] hover:text-[#ffb020] text-left"
                                >
                                  {s.t}
                                </button>
                                <p className="text-[11px] text-[var(--rideau-muted)]">{s.location}</p>
                              </td>
                              <td className="px-4 py-3 text-[var(--rideau-muted)] whitespace-nowrap">
                                {s.cat}
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-[var(--rideau-text)] tabular-nums whitespace-nowrap">
                                {s.free} gratuits / {s.eps}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                                <span className={linked > 0 ? 'text-[#5be3a0]' : 'text-[var(--rideau-muted)]'}>
                                  {linked}/{s.eps}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-[var(--rideau-text)] tabular-nums whitespace-nowrap">
                                ★ {(s.rating ?? 4.5).toFixed(1).replace('.', ',')}
                              </td>
                              <td className="px-5 py-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEpSeriesId(s.id);
                                      setActiveTab('episodes');
                                    }}
                                    className="rounded-lg bg-[var(--rideau-surface-2)] px-2.5 py-1.5 font-semibold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]"
                                  >
                                    Vidéos
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => startEditSeries(s)}
                                    className="rounded-lg border border-[var(--rideau-border)] px-2.5 py-1.5 font-semibold text-[var(--rideau-muted)] hover:text-[var(--rideau-text)]"
                                  >
                                    Éditer
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: SERIES CRUD */}
          {activeTab === 'series' && (
            <div className="space-y-6">
              {(isCreatingSeries || editingSeriesId) && (
                <form
                  onSubmit={handleSaveSeriesForm}
                  className="rounded-2xl border border-[#ffb020]/40 bg-[var(--rideau-surface)] p-6 space-y-4"
                >
                  <div className="flex items-center justify-between gap-4">
                    <h2 className="font-serif text-xl font-bold text-[var(--rideau-text)]">
                      {editingSeriesId ? 'Modifier la série' : 'Créer une nouvelle série'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCreatingSeries(false);
                        setEditingSeriesId(null);
                      }}
                      className="text-xs font-semibold text-[var(--rideau-muted)] hover:text-[var(--rideau-text)]"
                    >
                      Annuler
                    </button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="adm-s-title" className="block text-xs font-medium text-[var(--rideau-muted)]">
                        Titre
                      </label>
                      <input
                        id="adm-s-title"
                        required
                        value={formTitle}
                        onChange={(e) => setFormTitle(e.target.value)}
                        placeholder="Ex : Les héritiers du Plateau"
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="adm-s-cat" className="block text-xs font-medium text-[var(--rideau-muted)]">
                        Catégorie
                      </label>
                      <input
                        id="adm-s-cat"
                        value={formCat}
                        onChange={(e) => setFormCat(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-4">
                    <div className="sm:col-span-2">
                      <label htmlFor="adm-s-loc" className="block text-xs font-medium text-[var(--rideau-muted)]">
                        Lieu / Quartier
                      </label>
                      <input
                        id="adm-s-loc"
                        value={formLoc}
                        onChange={(e) => setFormLoc(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="adm-s-eps" className="block text-xs font-medium text-[var(--rideau-muted)]">
                        Épisodes
                      </label>
                      <input
                        id="adm-s-eps"
                        type="number"
                        min="1"
                        max="60"
                        value={formEps}
                        onChange={(e) => setFormEps(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 font-mono text-sm text-[var(--rideau-text)] tabular-nums focus:border-[#ffb020] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="adm-s-free" className="block text-xs font-medium text-[var(--rideau-muted)]">
                        Gratuits
                      </label>
                      <input
                        id="adm-s-free"
                        type="number"
                        min="0"
                        max="60"
                        value={formFree}
                        onChange={(e) => setFormFree(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 font-mono text-sm text-[var(--rideau-text)] tabular-nums focus:border-[#ffb020] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-4">
                    <div>
                      <label htmlFor="adm-s-dur" className="block text-xs font-medium text-[var(--rideau-muted)]">
                        Durée moyenne
                      </label>
                      <input
                        id="adm-s-dur"
                        value={formDuration}
                        onChange={(e) => setFormDuration(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="adm-s-rating" className="block text-xs font-medium text-[var(--rideau-muted)]">
                        Note (/5)
                      </label>
                      <input
                        id="adm-s-rating"
                        type="number"
                        step="0.1"
                        min="1"
                        max="5"
                        value={formRating}
                        onChange={(e) => setFormRating(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 font-mono text-sm text-[var(--rideau-text)] tabular-nums focus:border-[#ffb020] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="adm-s-motif" className="block text-xs font-medium text-[var(--rideau-muted)]">
                        Motif d’affiche
                      </label>
                      <select
                        id="adm-s-motif"
                        value={formMotif}
                        onChange={(e) => setFormMotif(e.target.value as PosterMotif)}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3 py-2 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                      >
                        {MOTIFS.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="adm-s-palette" className="block text-xs font-medium text-[var(--rideau-muted)]">
                        Palette affiche
                      </label>
                      <select
                        id="adm-s-palette"
                        value={formPaletteIdx}
                        onChange={(e) => setFormPaletteIdx(Number(e.target.value))}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3 py-2 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                      >
                        {PALETTES.map((p, idx) => (
                          <option key={p.label} value={idx}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="adm-s-syn" className="block text-xs font-medium text-[var(--rideau-muted)]">
                      Synopsis
                    </label>
                    <textarea
                      id="adm-s-syn"
                      required
                      rows={3}
                      value={formSyn}
                      onChange={(e) => setFormSyn(e.target.value)}
                      placeholder="Résumé dramatique en 2 phrases..."
                      className="mt-1 w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2.5 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="submit"
                      className="min-h-[44px] rounded-full bg-[#ffb020] px-6 py-2 text-sm font-bold text-[#2a1a00] hover:bg-[#ffc048]"
                    >
                      {editingSeriesId ? 'Enregistrer les modifications' : 'Publier la série'}
                    </button>
                  </div>
                </form>
              )}

              <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rideau-border)] px-5 py-4">
                  <div className="relative w-full sm:w-72">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--rideau-muted)]"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={seriesQuery}
                      onChange={(e) => setSeriesQuery(e.target.value)}
                      placeholder="Filtrer par titre, catégorie, lieu..."
                      className="min-h-[40px] w-full rounded-full border border-[var(--rideau-border)] bg-[var(--rideau-bg)] pl-9 pr-4 text-xs text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                    />
                  </div>
                  {!isCreatingSeries && !editingSeriesId && (
                    <button
                      type="button"
                      onClick={startCreateSeries}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#ffb020] px-4 py-2 text-xs font-bold text-[#2a1a00] hover:bg-[#ffc048]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ajouter une série</span>
                    </button>
                  )}
                </div>

                {filteredAdminSeries.length === 0 ? (
                  <div className="p-8 text-center space-y-3">
                    <p className="text-sm text-[var(--rideau-muted)]">
                      {seriesList.length === 0
                        ? 'Le catalogue est vierge. Créez votre première série pour commencer.'
                        : 'Aucune série ne correspond à votre filtre.'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--rideau-border)]">
                    {filteredAdminSeries.map((s) => (
                      <div
                        key={s.id}
                        className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="h-3.5 w-3.5 shrink-0 rounded-full"
                              style={{ background: `linear-gradient(135deg, ${s.c[0]}, ${s.c[1]})` }}
                              aria-hidden="true"
                            />
                            <h3 className="truncate font-serif text-lg font-bold text-[var(--rideau-text)]">
                              {s.t}
                            </h3>
                          </div>
                          <p className="text-xs text-[var(--rideau-muted)] tabular-nums">
                            {s.cat} · {s.location} · {s.eps} épisodes ({s.free} gratuits) · ★{' '}
                            {(s.rating ?? 4.5).toFixed(1).replace('.', ',')}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditSeries(s)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--rideau-surface-2)] px-3.5 py-1.5 text-xs font-semibold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Modifier</span>
                          </button>

                          {confirmDeleteId === s.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteSeries(s.id);
                                  setConfirmDeleteId(null);
                                  showToast(`Série « ${s.t} » supprimée`);
                                }}
                                className="min-h-[38px] rounded-full bg-[#ff4d6d] px-3 py-1.5 text-xs font-bold text-white"
                              >
                                Confirmer
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="min-h-[38px] rounded-full border border-[var(--rideau-border)] px-3 py-1.5 text-xs font-medium text-[var(--rideau-muted)]"
                              >
                                Annuler
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(s.id)}
                              aria-label={`Supprimer ${s.t}`}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[var(--rideau-border)] px-3 py-1.5 text-xs font-medium text-[var(--rideau-muted)] hover:text-[#ff4d6d]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Supprimer</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: EPISODES & VIDEOS */}
          {activeTab === 'episodes' && !activeEpisodeSeries && (
            <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-8 text-center space-y-3">
              <p className="text-sm font-medium text-[var(--rideau-text)]">
                Aucune série disponible pour gérer les épisodes.
              </p>
              <p className="text-xs text-[var(--rideau-muted)]">
                Créez d’abord une série afin de configurer ses épisodes et liens vidéo.
              </p>
              <button
                type="button"
                onClick={startCreateSeries}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#ffb020] px-5 py-2 text-xs font-bold text-[#2a1a00] hover:bg-[#ffc048]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Créer une série</span>
              </button>
            </div>
          )}

          {activeTab === 'episodes' && activeEpisodeSeries && (
            <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] overflow-hidden">
              <div className="flex flex-col gap-3 border-b border-[var(--rideau-border)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <label htmlFor="adm-ep-series" className="text-xs font-semibold text-[var(--rideau-muted)]">
                    Série
                  </label>
                  <select
                    id="adm-ep-series"
                    value={activeEpisodeSeries.id}
                    onChange={(e) => setEpSeriesId(e.target.value)}
                    className="min-h-[40px] rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3 py-1.5 text-sm font-semibold text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                  >
                    {seriesList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.t} ({s.eps} ép.)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="relative w-full sm:w-56">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--rideau-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={epSearch}
                    onChange={(e) => setEpSearch(e.target.value)}
                    placeholder="Filtrer un épisode..."
                    className="min-h-[38px] w-full rounded-full border border-[var(--rideau-border)] bg-[var(--rideau-bg)] pl-8 pr-3 text-xs text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                  />
                </div>
              </div>

              {/* Admin global & per-episode restriction controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rideau-border)] bg-[var(--rideau-bg)]/50 px-5 py-3">
                <p className="text-xs text-[var(--rideau-muted)] tabular-nums">
                  Accès spectateurs :{' '}
                  <span className="font-semibold text-[#5be3a0]">
                    {countFreeEpisodes(activeEpisodeSeries)}/{activeEpisodeSeries.eps} gratuits
                  </span>
                  {' · '}
                  <span className="text-[var(--rideau-text)]">
                    L’administration peut lire tous les épisodes sans restriction
                  </span>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSeries({
                        ...activeEpisodeSeries,
                        free: activeEpisodeSeries.eps,
                        episodeRestrictions: {},
                      });
                      showToast(`Tous les épisodes de « ${activeEpisodeSeries.t} » sont désormais gratuits`);
                    }}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#5be3a0]/40 bg-[var(--rideau-surface)] px-3 py-1 text-xs font-semibold text-[#5be3a0] hover:bg-[var(--rideau-surface-2)] whitespace-nowrap"
                  >
                    <LockOpen className="h-3 w-3" aria-hidden="true" />
                    <span>Tout gratuit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSeries({
                        ...activeEpisodeSeries,
                        free: 0,
                        episodeRestrictions: {},
                      });
                      showToast(`Tous les épisodes de « ${activeEpisodeSeries.t} » sont restreints`);
                    }}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#ffb020]/40 bg-[var(--rideau-surface)] px-3 py-1 text-xs font-semibold text-[#ffb020] hover:bg-[var(--rideau-surface-2)] whitespace-nowrap"
                  >
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    <span>Tout restreindre</span>
                  </button>
                </div>
              </div>

              {uploadErrorMsg && (
                <div
                  role="alert"
                  className="mx-5 mt-4 rounded-xl border border-[#ff4d6d]/35 bg-[#ff4d6d]/10 px-4 py-2.5 text-xs font-medium text-[#ff4d6d]"
                >
                  {uploadErrorMsg}
                </div>
              )}

              <div className="divide-y divide-[var(--rideau-border)]">
                {Array.from({ length: activeEpisodeSeries.eps }, (_, idx) => idx + 1)
                  .filter((epNum) => {
                    const q = epSearch.trim().toLowerCase();
                    if (!q) return true;
                    const customTitle = (activeEpisodeSeries.episodeTitles?.[epNum - 1] || '').toLowerCase();
                    return String(epNum).includes(q) || customTitle.includes(q);
                  })
                  .map((epNum) => {
                    const epTitle = activeEpisodeSeries.episodeTitles?.[epNum - 1] || '';
                    const videoVal = (videos[activeEpisodeSeries.id] || [])[epNum - 1] || '';
                    const isRestricted = isEpisodeRestricted(activeEpisodeSeries, epNum);
                    const isFree = !isRestricted;
                    const isLocalUpload = videoVal.startsWith('/api/media/');
                    const uploadKey = `${activeEpisodeSeries.id}:${epNum}`;
                    const uploadingPercent = uploadProgressMap[uploadKey];
                    const isUploading = typeof uploadingPercent === 'number';

                    const handleDeviceFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setUploadErrorMsg(null);
                      setUploadProgressMap((prev) => ({ ...prev, [uploadKey]: 1 }));
                      const res = await onUploadEpisodeVideo(
                        activeEpisodeSeries.id,
                        epNum,
                        file,
                        (pct) => {
                          setUploadProgressMap((prev) => ({ ...prev, [uploadKey]: pct }));
                        }
                      );
                      setUploadProgressMap((prev) => {
                        const next = { ...prev };
                        delete next[uploadKey];
                        return next;
                      });
                      if (!res.ok) {
                        setUploadErrorMsg(res.error || 'Échec du téléchargement de la vidéo.');
                      } else {
                        showToast(`Vidéo importée depuis l’appareil pour l’épisode ${epNum}`);
                      }
                    };

                    return (
                      <div
                        key={epNum}
                        className="grid gap-3 px-5 py-4 md:grid-cols-[128px_1fr_1.45fr_auto] md:items-center"
                      >
                        <div className="flex items-center justify-between gap-2 md:block md:space-y-1.5">
                          <p className="font-mono text-xs font-bold text-[var(--rideau-text)] tabular-nums">
                            Épisode {String(epNum).padStart(2, '0')}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateEpisodeRestriction(
                                activeEpisodeSeries.id,
                                epNum,
                                !isRestricted
                              );
                              showToast(
                                `Épisode ${epNum} défini comme ${
                                  !isRestricted ? 'restreint (payant)' : 'gratuit'
                                }`
                              );
                            }}
                            aria-pressed={isRestricted}
                            title="Basculer entre Gratuit et Restreint pour les spectateurs"
                            className={`inline-flex min-h-[28px] items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                              isFree
                                ? 'border-[#5be3a0]/40 bg-[#5be3a0]/10 text-[#5be3a0] hover:bg-[#5be3a0]/20'
                                : 'border-[#ffb020]/40 bg-[#ffb020]/10 text-[#ffb020] hover:bg-[#ffb020]/20'
                            }`}
                          >
                            {isFree ? (
                              <>
                                <LockOpen className="h-3 w-3" aria-hidden="true" />
                                <span>Gratuit</span>
                              </>
                            ) : (
                              <>
                                <Lock className="h-3 w-3" aria-hidden="true" />
                                <span>Restreint</span>
                              </>
                            )}
                          </button>
                        </div>

                        <div>
                          <label htmlFor={`ep-title-${epNum}`} className="sr-only">
                            Titre de l’épisode {epNum}
                          </label>
                          <input
                            id={`ep-title-${epNum}`}
                            type="text"
                            value={epTitle}
                            onChange={(e) =>
                              onUpdateEpisodeTitle(activeEpisodeSeries.id, epNum, e.target.value)
                            }
                            placeholder={`Titre de l’épisode ${epNum}`}
                            className="min-h-[40px] w-full rounded-lg border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3 py-1.5 text-xs text-[var(--rideau-text)] placeholder:text-[var(--rideau-muted)]/50 focus:border-[#ffb020] focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              id={`ep-file-${epNum}`}
                              type="file"
                              accept="video/mp4,video/webm,video/quicktime,video/*"
                              onChange={(e) => void handleDeviceFileChange(e)}
                              disabled={isUploading}
                              className="sr-only"
                            />
                            <label
                              htmlFor={`ep-file-${epNum}`}
                              className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                                isUploading
                                  ? 'border-[#ffb020]/40 bg-[var(--rideau-surface-2)] text-[#ffb020] opacity-80 cursor-wait'
                                  : 'border-[#ffb020]/45 bg-[var(--rideau-surface-2)] text-[var(--rideau-text)] hover:border-[#ffb020] hover:bg-[var(--rideau-surface-3)]'
                              }`}
                            >
                              <Upload className="h-3.5 w-3.5 text-[#ffb020]" aria-hidden="true" />
                              <span>
                                {isUploading
                                  ? `Envoi ${uploadingPercent}%...`
                                  : isLocalUpload
                                  ? 'Remplacer le fichier'
                                  : 'Choisir sur l’appareil'}
                              </span>
                            </label>

                            {isLocalUpload ? (
                              <div className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border border-[#5be3a0]/35 bg-[var(--rideau-bg)] px-3 py-2 text-xs">
                                <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-[#5be3a0]">
                                  <FileVideo className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  <span className="truncate">Fichier vidéo importé</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onUpdateEpisodeVideo(activeEpisodeSeries.id, epNum, '')}
                                  aria-label={`Retirer la vidéo de l’épisode ${epNum}`}
                                  className="text-[11px] font-medium text-[var(--rideau-muted)] hover:text-[#ff4d6d] shrink-0"
                                >
                                  Retirer
                                </button>
                              </div>
                            ) : (
                              <>
                                <label htmlFor={`ep-vid-${epNum}`} className="sr-only">
                                  Lien vidéo ou ID YouTube de l’épisode {epNum}
                                </label>
                                <input
                                  id={`ep-vid-${epNum}`}
                                  type="text"
                                  value={videoVal}
                                  onChange={(e) =>
                                    onUpdateEpisodeVideo(activeEpisodeSeries.id, epNum, e.target.value)
                                  }
                                  placeholder="ou lien YouTube / .mp4"
                                  className="min-h-[40px] min-w-[140px] flex-1 rounded-lg border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3 py-1.5 font-mono text-xs text-[var(--rideau-text)] placeholder:text-[var(--rideau-muted)]/50 focus:border-[#ffb020] focus:outline-none"
                                />
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onPlayEpisode(activeEpisodeSeries.id, epNum)}
                            aria-label={`Tester l’épisode ${epNum}`}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[var(--rideau-surface-2)] px-3 py-1.5 text-xs font-semibold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]"
                          >
                            <Play className="h-3 w-3 text-[#ffb020]" aria-hidden="true" />
                            <span>Lire</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onNotifyEpisode(activeEpisodeSeries, epNum);
                              showToast(`Notification envoyée pour Ép. ${epNum}`);
                            }}
                            aria-label={`Notifier la sortie de l’épisode ${epNum}`}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[var(--rideau-border)] px-3 py-1.5 text-xs font-semibold text-[var(--rideau-muted)] hover:text-[#ffb020]"
                          >
                            <BellRing className="h-3 w-3" aria-hidden="true" />
                            <span>Notifier</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* TAB 4: MONETIZATION & CODES */}
          {activeTab === 'monetization' && (
            <div className="space-y-6">
              <form
                onSubmit={handleSaveMonetization}
                className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6 space-y-4"
              >
                <h2 className="font-serif text-xl font-bold text-[var(--rideau-text)]">
                  Tarifs Mobile Money & WhatsApp marchand
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="adm-brand" className="block text-xs font-medium text-[var(--rideau-muted)]">
                      Nom de la plateforme
                    </label>
                    <input
                      id="adm-brand"
                      value={brandInput}
                      onChange={(e) => setBrandInput(e.target.value)}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="adm-wa" className="block text-xs font-medium text-[var(--rideau-muted)]">
                      Numéro WhatsApp (sans +)
                    </label>
                    <input
                      id="adm-wa"
                      value={waInput}
                      onChange={(e) => setWaInput(e.target.value)}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 font-mono text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="adm-prix-serie" className="block text-xs font-medium text-[var(--rideau-muted)]">
                      Tarif 1 série (FCFA)
                    </label>
                    <input
                      id="adm-prix-serie"
                      type="number"
                      min="100"
                      value={prixSerieInput}
                      onChange={(e) => setPrixSerieInput(e.target.value)}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 font-mono text-sm text-[var(--rideau-text)] tabular-nums focus:border-[#ffb020] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="adm-prix-tout" className="block text-xs font-medium text-[var(--rideau-muted)]">
                      Tarif Pass 30 jours (FCFA)
                    </label>
                    <input
                      id="adm-prix-tout"
                      type="number"
                      min="100"
                      value={prixToutInput}
                      onChange={(e) => setPrixToutInput(e.target.value)}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 font-mono text-sm text-[var(--rideau-text)] tabular-nums focus:border-[#ffb020] focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="min-h-[44px] rounded-full bg-[#ffb020] px-6 py-2 text-sm font-bold text-[#2a1a00] hover:bg-[#ffc048]"
                >
                  Enregistrer ({formatFCFA(Number(prixSerieInput) || config.prixSerie)} /{' '}
                  {formatFCFA(Number(prixToutInput) || config.prixTout)})
                </button>
              </form>

              <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-serif text-xl font-bold text-[var(--rideau-text)]">
                      Gestion des codes d’accès
                    </h2>
                    <p className="text-xs text-[var(--rideau-muted)]">
                      Créez ou générez des codes à envoyer aux spectateurs après paiement WhatsApp.
                    </p>
                  </div>
                  {unlocks['*'] && passExpiry && (
                    <span className="text-xs font-medium text-[#5be3a0] tabular-nums">
                      Pass appareil actif jusqu’au {new Date(passExpiry).toLocaleDateString('fr-FR')}
                    </span>
                  )}
                </div>

                <form onSubmit={handleAddCode} className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newCodeKey}
                    onChange={(e) => setNewCodeKey(e.target.value.toUpperCase())}
                    placeholder="Ex : VIP-COCODY"
                    className="min-h-[42px] min-w-[150px] flex-1 rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 font-mono text-xs uppercase text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleGenerateCode}
                    className="min-h-[42px] rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--rideau-muted)] hover:text-[var(--rideau-text)] whitespace-nowrap"
                  >
                    Générer
                  </button>
                  <select
                    value={newCodeTarget}
                    onChange={(e) => setNewCodeTarget(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3 py-2 text-xs text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                  >
                    <option value="*">Pass 30 jours (Toutes les séries)</option>
                    {seriesList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.t}
                      </option>
                    ))}
                  </select>
                  {affiliates.length > 0 && (
                    <select
                      value={newCodeCreatorId}
                      onChange={(e) => setNewCodeCreatorId(e.target.value)}
                      aria-label="Attribuer à un créateur affilié"
                      className="min-h-[42px] rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3 py-2 text-xs text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                    >
                      <option value="">Sans parrain créateur</option>
                      {affiliates.map((a) => (
                        <option key={a.id} value={a.id}>
                          Parrain : {a.name} ({a.commissionRate}%)
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="submit"
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#ffb020] px-5 py-2 text-xs font-bold text-[#2a1a00] hover:bg-[#ffc048]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ajouter</span>
                  </button>
                </form>

                <div className="divide-y divide-[var(--rideau-border)] rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)]">
                  {Object.keys(config.codes).length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-[var(--rideau-muted)]">
                      Aucun code d’accès actif pour le moment.
                    </p>
                  ) : null}
                  {Object.entries(config.codes).map(([code, target]) => {
                    const targetLabel =
                      target === '*'
                        ? 'Pass 30 jours · Toutes les séries'
                        : seriesList.find((s) => s.id === target)?.t || target;
                    const linkedAffId = config.codeAffiliates?.[code];
                    const linkedAff = linkedAffId
                      ? affiliates.find((a) => a.id === linkedAffId)
                      : undefined;
                    const isCopied = copiedCode === code;
                    return (
                      <div
                        key={code}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                      >
                        <div>
                          <span className="font-mono font-bold text-[#ffb020]">{code}</span>
                          <span className="mx-2 text-[var(--rideau-muted)]">·</span>
                          <span className="text-[var(--rideau-text)]">{targetLabel}</span>
                          {linkedAff && (
                            <>
                              <span className="mx-2 text-[var(--rideau-muted)]">·</span>
                              <span className="font-medium text-[#5be3a0]">
                                Affilié : {linkedAff.name} ({linkedAff.commissionRate}%)
                              </span>
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleCopyCode(code)}
                            aria-label={`Copier le code ${code}`}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[var(--rideau-surface)] px-2.5 py-1 text-[var(--rideau-muted)] hover:text-[var(--rideau-text)]"
                          >
                            {isCopied ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-[#5be3a0]" aria-hidden="true" />
                                <span className="text-[#5be3a0]">Copié</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Copier</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCode(code)}
                            aria-label={`Supprimer le code ${code}`}
                            className="inline-flex min-h-[34px] items-center justify-center rounded-lg p-1.5 text-[var(--rideau-muted)] hover:text-[#ff4d6d]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB: CREATOR AFFILIATION & COMMISSION RATES */}
          {activeTab === 'affiliates' && (
            <div className="space-y-6">
              {/* 4-Column KPI Strip */}
              <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-5 space-y-1.5">
                  <p className="text-xs font-medium text-[var(--rideau-muted)]">Créateurs affiliés</p>
                  <p className="font-mono text-2xl font-bold text-[var(--rideau-text)] tabular-nums">
                    {affiliateStats.activeCount}
                    <span className="text-sm font-normal text-[var(--rideau-muted)]">
                      /{affiliates.length}
                    </span>
                  </p>
                  <p className="text-xs text-[var(--rideau-muted)]">Actifs sur la plateforme</p>
                </div>

                <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-5 space-y-1.5">
                  <p className="text-xs font-medium text-[var(--rideau-muted)]">Taux d’intérêt de base</p>
                  <p className="font-mono text-2xl font-bold text-[#ffb020] tabular-nums">
                    {config.defaultAffiliateRate ?? 20}%
                  </p>
                  <p className="text-xs text-[var(--rideau-muted)]">Configurable par créateur</p>
                </div>

                <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-5 space-y-1.5">
                  <p className="text-xs font-medium text-[var(--rideau-muted)]">Ventes parrainées</p>
                  <p className="font-mono text-2xl font-bold text-[var(--rideau-text)] tabular-nums">
                    {formatFCFA(affiliateStats.grossTotal)}
                  </p>
                  <p className="text-xs text-[var(--rideau-muted)] tabular-nums">
                    {affiliateStats.salesCount} {affiliateStats.salesCount > 1 ? 'conversions' : 'conversion'}
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-5 space-y-1.5">
                  <p className="text-xs font-medium text-[var(--rideau-muted)]">Intérêts à verser</p>
                  <p className="font-mono text-2xl font-bold text-[#5be3a0] tabular-nums">
                    {formatFCFA(affiliateStats.pendingTotal)}
                  </p>
                  <p className="text-xs text-[var(--rideau-muted)] tabular-nums">
                    {formatFCFA(affiliateStats.paidTotal)} déjà versés
                  </p>
                </div>
              </div>

              {/* Default Affiliate Rate Setting */}
              <form
                onSubmit={handleSaveDefaultRate}
                className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-5"
              >
                <div className="space-y-1">
                  <h2 className="font-serif text-lg font-bold text-[var(--rideau-text)]">
                    Taux d’intérêt par défaut du programme
                  </h2>
                  <p className="text-xs text-[var(--rideau-muted)]">
                    Pourcentage reversé aux créateurs sur chaque série ({formatFCFA(config.prixSerie)}) ou Pass 30 jours ({formatFCFA(config.prixTout)}).
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="relative w-28">
                    <input
                      type="number"
                      min="1"
                      max="80"
                      value={defaultRateInput}
                      onChange={(e) => setDefaultRateInput(e.target.value)}
                      aria-label="Taux d’intérêt par défaut en pourcentage"
                      className="min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] pl-3.5 pr-8 font-mono text-sm font-bold text-[var(--rideau-text)] tabular-nums focus:border-[#ffb020] focus:outline-none"
                    />
                    <Percent className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#ffb020]" />
                  </div>
                  <button
                    type="submit"
                    className="min-h-[42px] rounded-full bg-[#ffb020] px-5 py-2 text-xs font-bold text-[#2a1a00] hover:bg-[#ffc048] whitespace-nowrap"
                  >
                    Enregistrer le taux
                  </button>
                </div>
              </form>

              {/* Pending Creator Applications */}
              {affiliateApplications.length > 0 && (
                <div className="rounded-2xl border border-[#ffb020]/35 bg-[var(--rideau-surface)] overflow-hidden">
                  <div className="border-b border-[var(--rideau-border)] px-5 py-4">
                    <h2 className="font-serif text-lg font-bold text-[var(--rideau-text)]">
                      Demandes de créateurs en attente ({affiliateApplications.length})
                    </h2>
                    <p className="text-xs text-[var(--rideau-muted)]">
                      Approuvez une candidature pour générer immédiatement son code et son lien d’affiliation.
                    </p>
                  </div>
                  <div className="divide-y divide-[var(--rideau-border)]">
                    {affiliateApplications.map((appItem) => (
                      <div
                        key={appItem.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs"
                      >
                        <div className="space-y-0.5">
                          <p className="font-semibold text-[var(--rideau-text)]">{appItem.name}</p>
                          <p className="text-[var(--rideau-muted)]">
                            {appItem.contact}
                            {appItem.channel ? ` · ${appItem.channel}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await onApproveAffiliateApplication(
                                appItem.id,
                                config.defaultAffiliateRate
                              );
                              if (res.ok) showToast(`${appItem.name} approuvé en créateur affilié`);
                            }}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[#5be3a0] px-4 py-1.5 font-bold text-[#052410] hover:opacity-90"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Approuver ({config.defaultAffiliateRate}%)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDismissAffiliateApplication(appItem.id)}
                            className="min-h-[36px] rounded-full border border-[var(--rideau-border)] px-3 py-1.5 font-medium text-[var(--rideau-muted)] hover:text-[#ff4d6d]"
                          >
                            Ignorer
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Create / Edit Affiliate Creator Form */}
              <form
                onSubmit={(e) => void handleSubmitAffiliate(e)}
                className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-serif text-xl font-bold text-[var(--rideau-text)]">
                    {editingAffId ? 'Modifier le créateur affilié' : 'Ajouter un créateur affilié'}
                  </h2>
                  {editingAffId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAffId(null);
                        setAffName('');
                        setAffContact('');
                        setAffCode('');
                        setAffRate(String(config.defaultAffiliateRate ?? 20));
                        setAffActive(true);
                        setAffFormError(null);
                      }}
                      className="text-xs font-semibold text-[var(--rideau-muted)] hover:text-[var(--rideau-text)]"
                    >
                      Annuler
                    </button>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="aff-name" className="block text-xs font-medium text-[var(--rideau-muted)]">
                      Nom du créateur / partenaire
                    </label>
                    <input
                      id="aff-name"
                      required
                      value={affName}
                      onChange={(e) => setAffName(e.target.value)}
                      placeholder="Ex : Aya Drama TV"
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="aff-contact" className="block text-xs font-medium text-[var(--rideau-muted)]">
                      Contact paiement (WhatsApp / Mobile Money / E-mail)
                    </label>
                    <input
                      id="aff-contact"
                      required
                      value={affContact}
                      onChange={(e) => setAffContact(e.target.value)}
                      placeholder="Ex : 2250700000000"
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="aff-code" className="block text-xs font-medium text-[var(--rideau-muted)]">
                      Code d’affiliation unique
                    </label>
                    <div className="mt-1 flex gap-2">
                      <input
                        id="aff-code"
                        required
                        value={affCode}
                        onChange={(e) => setAffCode(e.target.value.toUpperCase())}
                        placeholder="Ex : AYA-20"
                        className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3 font-mono text-sm uppercase text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleGenerateAffCode}
                        className="min-h-[42px] rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3 text-xs font-semibold text-[var(--rideau-muted)] hover:text-[var(--rideau-text)] whitespace-nowrap"
                      >
                        Générer
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="aff-rate" className="block text-xs font-medium text-[var(--rideau-muted)]">
                      Taux d’intérêt (%)
                    </label>
                    <input
                      id="aff-rate"
                      type="number"
                      min="1"
                      max="80"
                      step="0.5"
                      required
                      value={affRate}
                      onChange={(e) => setAffRate(e.target.value)}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 font-mono text-sm text-[var(--rideau-text)] tabular-nums focus:border-[#ffb020] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-end">
                    <label className="flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--rideau-text)]">
                      <span>Programme actif</span>
                      <input
                        type="checkbox"
                        checked={affActive}
                        onChange={(e) => setAffActive(e.target.checked)}
                        className="h-4 w-4 accent-[#ffb020]"
                      />
                    </label>
                  </div>
                </div>

                {affFormError && (
                  <p className="text-xs font-medium text-[#ff4d6d]">{affFormError}</p>
                )}

                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#ffb020] px-6 py-2 text-sm font-bold text-[#2a1a00] hover:bg-[#ffc048]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>{editingAffId ? 'Enregistrer le créateur' : 'Créer le créateur affilié'}</span>
                </button>
              </form>

              {/* Creators Directory & Earnings Summary */}
              <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] overflow-hidden">
                <div className="border-b border-[var(--rideau-border)] px-5 py-4">
                  <h2 className="font-serif text-xl font-bold text-[var(--rideau-text)]">
                    Créateurs & commissions ({affiliates.length})
                  </h2>
                  <p className="text-xs text-[var(--rideau-muted)]">
                    Partagez leur lien <span className="font-mono">?ref=CODE</span> et suivez les gains générés à leur taux d’intérêt.
                  </p>
                </div>

                {affiliates.length === 0 ? (
                  <p className="px-5 py-8 text-center text-xs text-[var(--rideau-muted)]">
                    Aucun créateur affilié enregistré pour le moment.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--rideau-border)]">
                    {affiliates.map((creator) => {
                      const sales = affiliateSales.filter((s) => s.creatorId === creator.id);
                      const pendingAmt = sales
                        .filter((s) => s.status === 'pending')
                        .reduce((sum, s) => sum + s.commissionAmount, 0);
                      const paidAmt = sales
                        .filter((s) => s.status === 'paid')
                        .reduce((sum, s) => sum + s.commissionAmount, 0);
                      const isCopied = copiedAffLinkId === creator.id;

                      return (
                        <div
                          key={creator.id}
                          className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center lg:justify-between"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-serif text-lg font-bold text-[var(--rideau-text)]">
                                {creator.name}
                              </span>
                              <span className="font-mono text-xs font-bold text-[#ffb020]">
                                {creator.code}
                              </span>
                              <span className="text-xs font-semibold text-[var(--rideau-muted)] tabular-nums">
                                · Taux {creator.commissionRate}% ·{' '}
                                <span className={creator.active ? 'text-[#5be3a0]' : 'text-[#ff4d6d]'}>
                                  {creator.active ? 'Actif' : 'Suspendu'}
                                </span>
                              </span>
                            </div>
                            <p className="text-xs text-[var(--rideau-muted)] tabular-nums">
                              {creator.contact} · {sales.length} ventes ·{' '}
                              <span className="font-semibold text-[#ffb020]">
                                {formatFCFA(pendingAmt)} à verser
                              </span>{' '}
                              · <span className="text-[#5be3a0]">{formatFCFA(paidAmt)} versés</span>
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleCopyAffiliateLink(creator)}
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[var(--rideau-surface-2)] px-3.5 py-1.5 text-xs font-semibold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]"
                            >
                              {isCopied ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-[#5be3a0]" aria-hidden="true" />
                                  <span className="text-[#5be3a0]">Lien copié</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5 text-[#ffb020]" aria-hidden="true" />
                                  <span>Copier le lien</span>
                                </>
                              )}
                            </button>

                            {pendingAmt > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  onPayoutAffiliate(creator.id);
                                  showToast(`Versement validé pour ${creator.name}`);
                                }}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#5be3a0] px-3.5 py-1.5 text-xs font-bold text-[#052410] hover:opacity-90"
                              >
                                <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Solder ({formatFCFA(pendingAmt)})</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setEditingAffId(creator.id);
                                setAffName(creator.name);
                                setAffContact(creator.contact);
                                setAffCode(creator.code);
                                setAffRate(String(creator.commissionRate));
                                setAffActive(creator.active);
                                setAffFormError(null);
                              }}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[var(--rideau-border)] px-3 py-1.5 text-xs font-semibold text-[var(--rideau-muted)] hover:text-[var(--rideau-text)]"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              <span>Modifier</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                onDeleteAffiliate(creator.id);
                                showToast(`Créateur ${creator.name} supprimé`);
                              }}
                              aria-label={`Supprimer ${creator.name}`}
                              className="inline-flex min-h-[36px] items-center justify-center rounded-full border border-[var(--rideau-border)] p-2 text-[var(--rideau-muted)] hover:text-[#ff4d6d]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Manual Mobile Money Sale Attribution */}
              {affiliates.length > 0 && (
                <form
                  onSubmit={(e) => void handleRecordManualSale(e)}
                  className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6 space-y-4"
                >
                  <div>
                    <h2 className="font-serif text-lg font-bold text-[var(--rideau-text)]">
                      Attribuer une vente Mobile Money manuellement
                    </h2>
                    <p className="text-xs text-[var(--rideau-muted)]">
                      Les codes saisis par les spectateurs avec un code parrain sont crédités automatiquement ; utilisez ce formulaire pour toute commande reçue directement sur WhatsApp.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="min-w-[180px] flex-1">
                      <label htmlFor="sale-creator" className="block text-xs font-medium text-[var(--rideau-muted)]">
                        Créateur affilié
                      </label>
                      <select
                        id="sale-creator"
                        value={saleCreatorId}
                        onChange={(e) => setSaleCreatorId(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3 py-2 text-xs text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                      >
                        {affiliates.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} ({a.code} · {a.commissionRate}%)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="min-w-[160px]">
                      <label htmlFor="sale-plan" className="block text-xs font-medium text-[var(--rideau-muted)]">
                        Formule vendue
                      </label>
                      <select
                        id="sale-plan"
                        value={salePlan}
                        onChange={(e) => setSalePlan(e.target.value as 'series' | 'all')}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3 py-2 text-xs text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                      >
                        <option value="series">1 Série ({formatFCFA(config.prixSerie)})</option>
                        <option value="all">Pass 30j ({formatFCFA(config.prixTout)})</option>
                      </select>
                    </div>

                    {salePlan === 'series' && seriesList.length > 0 && (
                      <div className="min-w-[180px] flex-1">
                        <label htmlFor="sale-series" className="block text-xs font-medium text-[var(--rideau-muted)]">
                          Série concernée
                        </label>
                        <select
                          id="sale-series"
                          value={saleSeriesId}
                          onChange={(e) => setSaleSeriesId(e.target.value)}
                          className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3 py-2 text-xs text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                        >
                          {seriesList.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.t}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="min-h-[42px] rounded-full bg-[#ffb020] px-5 py-2 text-xs font-bold text-[#2a1a00] hover:bg-[#ffc048] whitespace-nowrap"
                    >
                      Créditer la commission
                    </button>
                  </div>
                </form>
              )}

              {/* Sales & Commissions Ledger */}
              <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rideau-border)] px-5 py-4">
                  <div>
                    <h2 className="font-serif text-xl font-bold text-[var(--rideau-text)]">
                      Journal des commissions
                    </h2>
                    <p className="text-xs text-[var(--rideau-muted)]">
                      Suivi détaillé des ventes parrainées et des versements effectués.
                    </p>
                  </div>
                  {affiliateSales.length > 0 && (
                    <button
                      type="button"
                      onClick={handleExportAffiliatesCSV}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--rideau-border)] px-3.5 py-1.5 text-xs font-semibold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-2)]"
                    >
                      <Download className="h-3.5 w-3.5 text-[#ffb020]" aria-hidden="true" />
                      <span>Exporter CSV</span>
                    </button>
                  )}
                </div>

                {affiliateSales.length === 0 ? (
                  <p className="px-5 py-8 text-center text-xs text-[var(--rideau-muted)]">
                    Aucune vente affiliée enregistrée pour l’instant.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--rideau-border)] text-[var(--rideau-muted)]">
                        <tr>
                          <th className="px-5 py-3 font-medium">Date</th>
                          <th className="px-4 py-3 font-medium">Créateur</th>
                          <th className="px-4 py-3 font-medium">Offre</th>
                          <th className="px-4 py-3 font-medium text-right">Brut</th>
                          <th className="px-4 py-3 font-medium text-right">Taux</th>
                          <th className="px-4 py-3 font-medium text-right">Commission</th>
                          <th className="px-5 py-3 font-medium text-right">Statut</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--rideau-border)]">
                        {affiliateSales.map((sale) => (
                          <tr key={sale.id} className="hover:bg-[var(--rideau-surface-alt)]/60">
                            <td className="px-5 py-3 text-[var(--rideau-muted)] tabular-nums whitespace-nowrap">
                              {new Date(sale.createdAt).toLocaleDateString('fr-FR')}
                            </td>
                            <td className="px-4 py-3">
                              <span className="font-semibold text-[var(--rideau-text)]">
                                {sale.creatorName}
                              </span>
                              <span className="ml-1.5 font-mono text-[11px] text-[#ffb020]">
                                {sale.creatorCode}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-[var(--rideau-muted)]">
                              {sale.plan === 'all' ? 'Pass 30 jours' : sale.seriesTitle || '1 Série'}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-[var(--rideau-muted)] tabular-nums whitespace-nowrap">
                              {formatFCFA(sale.grossAmount)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-[var(--rideau-text)] tabular-nums whitespace-nowrap">
                              {sale.commissionRate}%
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold text-[#ffb020] tabular-nums whitespace-nowrap">
                              {formatFCFA(sale.commissionAmount)}
                            </td>
                            <td className="px-5 py-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onToggleAffiliateSaleStatus(
                                      sale.id,
                                      sale.status === 'paid' ? 'pending' : 'paid'
                                    )
                                  }
                                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                                    sale.status === 'paid'
                                      ? 'bg-[#5be3a0]/15 text-[#5be3a0] hover:bg-[#5be3a0]/25'
                                      : 'bg-[#ffb020]/15 text-[#ffb020] hover:bg-[#ffb020]/25'
                                  }`}
                                >
                                  {sale.status === 'paid' ? 'Versé' : 'Marquer versé'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteAffiliateSale(sale.id)}
                                  aria-label="Supprimer cette ligne"
                                  className="p-1 text-[var(--rideau-muted)] hover:text-[#ff4d6d]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: ALERTS, LEADS & MAINTENANCE */}
          {activeTab === 'alerts' && (
            <div className="space-y-6">
              {/* Custom Push Broadcast */}
              <form
                onSubmit={handleBroadcastSubmit}
                className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6 space-y-4"
              >
                <div>
                  <h2 className="font-serif text-xl font-bold text-[var(--rideau-text)]">
                    Diffuser une alerte push
                  </h2>
                  <p className="text-xs text-[var(--rideau-muted)]">
                    Envoie une notification immédiate via le Service Worker aux spectateurs abonnés.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="adm-push-kind" className="block text-xs font-medium text-[var(--rideau-muted)]">
                      Type d’alerte
                    </label>
                    <select
                      id="adm-push-kind"
                      value={broadcastKind}
                      onChange={(e) => setBroadcastKind(e.target.value as 'new_episode' | 'new_series')}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3 py-2 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                    >
                      <option value="new_episode">Nouvel épisode</option>
                      <option value="new_series">Nouvelle série</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="adm-push-series" className="block text-xs font-medium text-[var(--rideau-muted)]">
                      Série associée
                    </label>
                    <select
                      id="adm-push-series"
                      value={broadcastSeriesId}
                      onChange={(e) => setBroadcastSeriesId(e.target.value)}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3 py-2 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                    >
                      <option value="">Aucune série spécifique</option>
                      {seriesList.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="adm-push-title" className="block text-xs font-medium text-[var(--rideau-muted)]">
                    Titre de la notification
                  </label>
                  <input
                    id="adm-push-title"
                    required
                    value={broadcastTitle}
                    onChange={(e) => setBroadcastTitle(e.target.value)}
                    placeholder="Ex : Épisode 6 disponible ce soir"
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="adm-push-body" className="block text-xs font-medium text-[var(--rideau-muted)]">
                    Message
                  </label>
                  <textarea
                    id="adm-push-body"
                    required
                    rows={2}
                    value={broadcastBody}
                    onChange={(e) => setBroadcastBody(e.target.value)}
                    placeholder="Ex : Aya découvre enfin la vérité sur le testament..."
                    className="mt-1 w-full rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 text-sm text-[var(--rideau-text)] focus:border-[#ffb020] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#ffb020] px-5 py-2 text-xs font-bold text-[#2a1a00] hover:bg-[#ffc048]"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Envoyer la notification</span>
                </button>
              </form>

              {/* WhatsApp / Email Alert Leads captured from Landing Page */}
              <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-xl font-bold text-[var(--rideau-text)]">
                      Inscrits aux alertes (WhatsApp & E-mail)
                    </h2>
                    <p className="text-xs text-[var(--rideau-muted)] tabular-nums">
                      {leads.length} {leads.length > 1 ? 'contacts enregistrés' : 'contact enregistré'} depuis la page d’accueil.
                    </p>
                  </div>
                  {leads.length > 0 && (
                    <button
                      type="button"
                      onClick={handleExportLeadsCSV}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--rideau-border)] px-3.5 py-1.5 text-xs font-semibold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-2)]"
                    >
                      <Download className="h-3.5 w-3.5 text-[#ffb020]" aria-hidden="true" />
                      <span>Exporter CSV</span>
                    </button>
                  )}
                </div>

                {leads.length === 0 ? (
                  <p className="rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-4 py-6 text-center text-xs text-[var(--rideau-muted)]">
                    Aucun spectateur inscrit pour l’instant via le formulaire d’alertes de l’accueil.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--rideau-border)] rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)]">
                    {leads.map((lead) => (
                      <div key={lead} className="flex items-center justify-between px-4 py-2.5 text-xs">
                        <span className="font-mono text-[var(--rideau-text)]">{lead}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteLead(lead)}
                          aria-label={`Retirer ${lead}`}
                          className="p-1.5 text-[var(--rideau-muted)] hover:text-[#ff4d6d]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Service Worker Push Status & History */}
              <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6">
                <PushPreferencesCard
                  permission={pushPermission}
                  preferences={pushPreferences}
                  statusMessage={pushStatusMessage}
                  history={pushHistory}
                  onEnable={onEnablePush}
                  onDisable={onDisablePush}
                  onToggleCategory={onTogglePushCategory}
                  onTestPush={onTestPush}
                  onOpenAlert={onOpenAlert}
                  onClearHistory={onClearPushHistory}
                />
              </div>

              {/* Maintenance & Reset */}
              <div className="rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6 space-y-3">
                <h2 className="font-serif text-lg font-bold text-[var(--rideau-text)]">
                  Maintenance et réinitialisation
                </h2>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onClearUnlocks();
                      showToast('Tous les déblocages de cet appareil ont été réinitialisés');
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--rideau-surface-2)] px-4 py-2 text-xs font-semibold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reverrouiller les séries</span>
                  </button>

                  {confirmResetAll ? (
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onResetAll();
                          setConfirmResetAll(false);
                          showToast('Catalogue et tarifs restaurés par défaut');
                        }}
                        className="min-h-[40px] rounded-full bg-[#ff4d6d] px-4 py-2 text-xs font-bold text-white"
                      >
                        Confirmer la réinitialisation complète
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetAll(false)}
                        className="min-h-[40px] rounded-full border border-[var(--rideau-border)] px-4 py-2 text-xs font-medium text-[var(--rideau-muted)]"
                      >
                        Annuler
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmResetAll(true)}
                      className="min-h-[40px] rounded-full border border-[#ff4d6d]/40 px-4 py-2 text-xs font-semibold text-[#ff4d6d] hover:bg-[#ff4d6d]/10"
                    >
                      Tout réinitialiser par défaut
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
