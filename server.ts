import 'dotenv/config';
import crypto from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';

type PosterMotif = 'curtain' | 'ring' | 'prism' | 'silhouette';

interface SeriesRecord {
  id: string;
  t: string;
  cat: string;
  c: [string, string];
  eps: number;
  free: number;
  syn: string;
  location: string;
  durationPerEp: string;
  motif: PosterMotif;
  rating?: number;
  addedAt?: number;
  episodeTitles?: string[];
  episodeTeasers?: string[];
  episodeRestrictions?: Record<string, boolean>;
}

interface AffiliateCreatorRecord {
  id: string;
  name: string;
  contact: string;
  code: string;
  commissionRate: number;
  active: boolean;
  createdAt: number;
}

interface AffiliateSaleRecord {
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

interface AffiliateApplicationRecord {
  id: string;
  name: string;
  contact: string;
  channel: string;
  desiredRate?: number;
  createdAt: number;
}

interface RideauConfigRecord {
  nom: string;
  wa: string;
  prixSerie: number;
  prixTout: number;
  defaultAffiliateRate: number;
  codes: Record<string, string>;
  codeAffiliates?: Record<string, string>;
}

interface AdminCredentialRecord {
  salt: string;
  hash: string;
  claimedAt: number;
}

interface ServerState {
  config: RideauConfigRecord;
  seriesList: SeriesRecord[];
  videos: Record<string, string[]>;
  leads: string[];
  affiliates: AffiliateCreatorRecord[];
  affiliateSales: AffiliateSaleRecord[];
  affiliateApplications: AffiliateApplicationRecord[];
  adminCredential: AdminCredentialRecord | null;
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.resolve(DATA_DIR, 'rideau-server-state.json');
const MEDIA_DIR = path.resolve(DATA_DIR, 'media');
const MAX_VIDEO_UPLOAD_BYTES = 250 * 1024 * 1024; // 250 MB

if (!STATE_FILE.startsWith(DATA_DIR + path.sep) || !MEDIA_DIR.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Chemin de stockage invalide.');
}

const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_AUTH_ATTEMPTS = 8;
const RATE_WINDOW_MS = 15 * 60 * 1000;

const revokedTokenIds = new Set<string>();
const failedAuthAttempts = new Map<string, { count: number; resetAt: number }>();

const DEFAULT_SERVER_CONFIG: RideauConfigRecord = {
  nom: 'Rideau',
  wa: '2250700000000',
  prixSerie: 500,
  prixTout: 2000,
  defaultAffiliateRate: 20,
  codes: {},
  codeAffiliates: {},
};

const DEFAULT_SERVER_SERIES: SeriesRecord[] = [];

const DEFAULT_SERVER_VIDEOS: Record<string, string[]> = {};

function createInitialState(): ServerState {
  return {
    config: structuredClone(DEFAULT_SERVER_CONFIG),
    seriesList: structuredClone(DEFAULT_SERVER_SERIES),
    videos: structuredClone(DEFAULT_SERVER_VIDEOS),
    leads: [],
    affiliates: [],
    affiliateSales: [],
    affiliateApplications: [],
    adminCredential: null,
  };
}

function loadState(): ServerState {
  try {
    if (!fs.existsSync(STATE_FILE)) {
      return createInitialState();
    }
    const raw = fs.readFileSync(STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerState>;
    const base = createInitialState();
    return {
      config: parsed.config ? { ...base.config, ...parsed.config } : base.config,
      seriesList: Array.isArray(parsed.seriesList) ? parsed.seriesList : base.seriesList,
      videos: parsed.videos ? { ...base.videos, ...parsed.videos } : base.videos,
      leads: Array.isArray(parsed.leads)
        ? parsed.leads.filter((x): x is string => typeof x === 'string')
        : [],
      affiliates: Array.isArray(parsed.affiliates) ? parsed.affiliates : [],
      affiliateSales: Array.isArray(parsed.affiliateSales) ? parsed.affiliateSales : [],
      affiliateApplications: Array.isArray(parsed.affiliateApplications)
        ? parsed.affiliateApplications
        : [],
      adminCredential:
        parsed.adminCredential &&
        typeof parsed.adminCredential.salt === 'string' &&
        typeof parsed.adminCredential.hash === 'string'
          ? parsed.adminCredential
          : null,
    };
  } catch {
    return createInitialState();
  }
}

function saveState(nextState: ServerState): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempFile = path.resolve(DATA_DIR, `rideau-tmp-${process.pid}.json`);
  if (!tempFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Chemin temporaire invalide.');
  }
  fs.writeFileSync(tempFile, JSON.stringify(nextState, null, 2), { mode: 0o600 });
  fs.renameSync(tempFile, STATE_FILE);
}

let serverState: ServerState = loadState();

function getEnvPasscode(): string | null {
  const raw = (process.env.ADMIN_PASSCODE || '').trim();
  if (!raw || raw.startsWith('MY_')) return null;
  return raw;
}

function getAuthMode(): 'env' | 'claimed' | 'setup' {
  if (getEnvPasscode()) return 'env';
  if (serverState.adminCredential) return 'claimed';
  return 'setup';
}

function verifyPasscode(candidate: string): boolean {
  const envPasscode = getEnvPasscode();
  if (envPasscode) {
    const a = crypto.scryptSync(candidate, 'rideau-env-passcode-salt', 64);
    const b = crypto.scryptSync(envPasscode, 'rideau-env-passcode-salt', 64);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  if (!serverState.adminCredential) return false;
  const candidateBuf = crypto.scryptSync(candidate, serverState.adminCredential.salt, 64);
  const storedBuf = Buffer.from(serverState.adminCredential.hash, 'hex');
  return candidateBuf.length === storedBuf.length && crypto.timingSafeEqual(candidateBuf, storedBuf);
}

function issueAdminToken(): { token: string; expiresAt: number } {
  const now = Date.now();
  const expiresAt = now + TOKEN_TTL_MS;
  const payload = {
    jti: crypto.randomUUID(),
    iat: now,
    exp: expiresAt,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return {
    token: `${encodedPayload}.${signature}`,
    expiresAt,
  };
}

function verifyAdminToken(authHeader?: string): { jti: string; exp: number } | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encodedPayload = token.slice(0, dotIdx);
  const signature = token.slice(dotIdx + 1);
  if (!encodedPayload || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as { jti?: string; exp?: number };
    if (!parsed.jti || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    if (revokedTokenIds.has(parsed.jti)) return null;
    return { jti: parsed.jti, exp: parsed.exp };
  } catch {
    return null;
  }
}

function getClientKey(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function isRateLimited(clientKey: string): boolean {
  const rec = failedAuthAttempts.get(clientKey);
  if (!rec) return false;
  if (Date.now() > rec.resetAt) {
    failedAuthAttempts.delete(clientKey);
    return false;
  }
  return rec.count >= MAX_AUTH_ATTEMPTS;
}

function recordFailedAuth(clientKey: string): void {
  const now = Date.now();
  const rec = failedAuthAttempts.get(clientKey);
  if (!rec || now > rec.resetAt) {
    failedAuthAttempts.set(clientKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
  } else {
    rec.count += 1;
  }
}

function clearFailedAuth(clientKey: string): void {
  failedAuthAttempts.delete(clientKey);
}

interface AuthedRequest extends Request {
  adminSession?: { jti: string; exp: number };
}

function requireAdminAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const verified = verifyAdminToken(req.headers.authorization);
  if (!verified) {
    res.status(401).json({ error: 'Authentification administrateur requise.' });
    return;
  }
  req.adminSession = verified;
  next();
}

function isValidVideoSource(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (/^\/api\/media\/[0-9a-f-]{36}\.(mp4|webm|ogv|mov)$/i.test(trimmed)) return true;
  if (/^[A-Za-z0-9_-]{6,20}$/.test(trimmed)) return true;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const host = u.hostname.toLowerCase();
    const isYouTube =
      host === 'youtu.be' ||
      host === 'youtube.com' ||
      host === 'www.youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtube-nocookie.com' ||
      host === 'www.youtube-nocookie.com';
    const isDirectVideo = /\.(mp4|webm|ogg|mov|m4v)$/i.test(u.pathname);
    return isYouTube || isDirectVideo;
  } catch {
    return false;
  }
}

function resolveVideoExtension(contentType?: string, fileNameHeader?: string): { ext: string; mime: string } | null {
  const ct = (contentType || '').split(';')[0].trim().toLowerCase();
  if (ct === 'video/mp4' || ct === 'video/x-m4v') return { ext: '.mp4', mime: 'video/mp4' };
  if (ct === 'video/webm') return { ext: '.webm', mime: 'video/webm' };
  if (ct === 'video/ogg') return { ext: '.ogv', mime: 'video/ogg' };
  if (ct === 'video/quicktime') return { ext: '.mov', mime: 'video/quicktime' };

  const extMatch = (fileNameHeader || '').toLowerCase().match(/\.(mp4|m4v|webm|ogg|ogv|mov)$/);
  if (extMatch) {
    const ext = extMatch[1];
    if (ext === 'mp4' || ext === 'm4v') return { ext: '.mp4', mime: 'video/mp4' };
    if (ext === 'webm') return { ext: '.webm', mime: 'video/webm' };
    if (ext === 'ogg' || ext === 'ogv') return { ext: '.ogv', mime: 'video/ogg' };
    if (ext === 'mov') return { ext: '.mov', mime: 'video/quicktime' };
  }
  return null;
}

function removeLocalMediaFileIfUnused(mediaUrl: string | undefined): void {
  if (!mediaUrl || !/^\/api\/media\/[0-9a-f-]{36}\.(mp4|webm|ogv|mov)$/i.test(mediaUrl)) {
    return;
  }
  const stillReferenced = Object.values(serverState.videos).some((list) =>
    list.some((item) => item === mediaUrl)
  );
  if (stillReferenced) return;
  const fileName = mediaUrl.slice('/api/media/'.length);
  const fullPath = path.resolve(MEDIA_DIR, fileName);
  if (!fullPath.startsWith(MEDIA_DIR + path.sep)) return;
  try {
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch {
    // Ignore cleanup errors
  }
}

function sanitizeSeriesInput(body: Record<string, unknown>, existing?: SeriesRecord): SeriesRecord | null {
  const title = typeof body.t === 'string' ? body.t.trim().slice(0, 120) : '';
  const syn = typeof body.syn === 'string' ? body.syn.trim().slice(0, 800) : '';
  if (!title || !syn) return null;

  const cat = typeof body.cat === 'string' && body.cat.trim() ? body.cat.trim().slice(0, 40) : 'Drame';
  const location =
    typeof body.location === 'string' && body.location.trim()
      ? body.location.trim().slice(0, 80)
      : 'Abidjan';
  const durationPerEp =
    typeof body.durationPerEp === 'string' && body.durationPerEp.trim()
      ? body.durationPerEp.trim().slice(0, 20)
      : '2 min';
  const eps = Math.max(1, Math.min(60, Math.round(Number(body.eps) || 8)));
  const freeRaw = Number(body.free);
  const free = Number.isFinite(freeRaw)
    ? Math.max(0, Math.min(eps, Math.round(freeRaw)))
    : Math.min(eps, 4);
  const ratingRaw = Number(body.rating);
  const rating = Number.isFinite(ratingRaw)
    ? Number(Math.max(1, Math.min(5, ratingRaw)).toFixed(1))
    : existing?.rating ?? 4.8;

  const validMotifs: PosterMotif[] = ['curtain', 'ring', 'prism', 'silhouette'];
  const motif: PosterMotif = validMotifs.includes(body.motif as PosterMotif)
    ? (body.motif as PosterMotif)
    : existing?.motif ?? 'curtain';

  const rawColors = Array.isArray(body.c) ? body.c : [];
  const color0 = rawColors[0];
  const color1 = rawColors[1];
  const c: [string, string] =
    rawColors.length === 2 &&
    typeof color0 === 'string' &&
    typeof color1 === 'string' &&
    /^#[0-9a-fA-F]{6}$/.test(color0) &&
    /^#[0-9a-fA-F]{6}$/.test(color1)
      ? [color0, color1]
      : existing?.c ?? ['#ff4d6d', '#4a1a6b'];

  const slug =
    existing?.id ||
    (typeof body.id === 'string' && /^[a-z0-9-]{2,80}$/.test(body.id)
      ? body.id
      : title
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '') +
        '-' +
        Math.floor(100 + Math.random() * 899));

  let episodeRestrictions = existing?.episodeRestrictions;
  if (body.episodeRestrictions && typeof body.episodeRestrictions === 'object' && !Array.isArray(body.episodeRestrictions)) {
    const cleaned: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(body.episodeRestrictions as Record<string, unknown>)) {
      const ep = Math.round(Number(k));
      if (Number.isInteger(ep) && ep >= 1 && ep <= eps && typeof v === 'boolean') {
        cleaned[String(ep)] = v;
      }
    }
    episodeRestrictions = cleaned;
  }

  return {
    id: slug,
    t: title,
    cat,
    c,
    eps,
    free,
    syn,
    location,
    durationPerEp,
    motif,
    rating,
    addedAt: existing?.addedAt ?? (typeof body.addedAt === 'number' ? body.addedAt : Date.now()),
    episodeTitles: existing?.episodeTitles,
    episodeTeasers: existing?.episodeTeasers,
    episodeRestrictions,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  // Malformed JSON error handler
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Corps JSON invalide.' });
      return;
    }
    next(err);
  });

  // --- Public Viewer Endpoints (never expose secret codes, leads, or credentials) ---
  app.get('/api/public/catalog', (_req, res) => {
    res.json({
      config: {
        nom: serverState.config.nom,
        wa: serverState.config.wa,
        prixSerie: serverState.config.prixSerie,
        prixTout: serverState.config.prixTout,
        defaultAffiliateRate: serverState.config.defaultAffiliateRate,
      },
      seriesList: serverState.seriesList,
      videos: serverState.videos,
    });
  });

  app.get('/api/public/affiliate-check', (req, res) => {
    const raw = typeof req.query.code === 'string' ? req.query.code : '';
    const code = raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
    if (!code) {
      res.json({ valid: false });
      return;
    }
    const creator = serverState.affiliates.find((a) => a.code === code);
    if (!creator) {
      res.json({ valid: false });
      return;
    }
    const sales = serverState.affiliateSales.filter((s) => s.creatorId === creator.id);
    const pendingEarnings = sales
      .filter((s) => s.status === 'pending')
      .reduce((sum, s) => sum + s.commissionAmount, 0);
    const paidEarnings = sales
      .filter((s) => s.status === 'paid')
      .reduce((sum, s) => sum + s.commissionAmount, 0);

    res.json({
      valid: creator.active,
      code: creator.code,
      name: creator.name,
      commissionRate: creator.commissionRate,
      active: creator.active,
      salesCount: sales.length,
      pendingEarnings,
      paidEarnings,
      totalEarnings: pendingEarnings + paidEarnings,
    });
  });

  app.post('/api/public/affiliate-apply', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
    const contact = typeof req.body?.contact === 'string' ? req.body.contact.trim().slice(0, 120) : '';
    const channel = typeof req.body?.channel === 'string' ? req.body.channel.trim().slice(0, 140) : '';

    if (name.length < 2) {
      res.status(400).json({ error: 'Veuillez saisir votre nom complet ou pseudo de créateur.' });
      return;
    }
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
    const digits = contact.replace(/[^0-9]/g, '');
    const isPhone = digits.length >= 8 && digits.length <= 15;
    if (!isEmail && !isPhone) {
      res.status(400).json({ error: 'Indiquez un numéro WhatsApp / Mobile Money ou e-mail valide.' });
      return;
    }

    const exists = serverState.affiliateApplications.some(
      (a) => a.contact.toLowerCase() === contact.toLowerCase()
    );
    if (!exists) {
      const entry: AffiliateApplicationRecord = {
        id: crypto.randomUUID(),
        name,
        contact,
        channel,
        desiredRate: serverState.config.defaultAffiliateRate,
        createdAt: Date.now(),
      };
      serverState.affiliateApplications = [entry, ...serverState.affiliateApplications].slice(0, 200);
      saveState(serverState);
    }
    res.status(201).json({
      ok: true,
      message: 'Votre demande d’affiliation a bien été enregistrée. L’administration vous contactera très vite.',
    });
  });

  app.post('/api/public/redeem', (req, res) => {
    const rawCode = typeof req.body?.code === 'string' ? req.body.code : '';
    const normalized = rawCode.trim().toUpperCase();
    const rawRef = typeof req.body?.refCode === 'string' ? req.body.refCode : '';
    const refNormalized = rawRef.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);

    if (!normalized || normalized.length > 64) {
      res.status(400).json({ ok: false, message: 'Code invalide. Vérifie les lettres et les tirets.' });
      return;
    }
    const target = serverState.config.codes[normalized];
    if (!target) {
      res.status(404).json({ ok: false, message: 'Code invalide. Vérifie les lettres et les tirets.' });
      return;
    }

    // Attribute affiliate commission once per access code if linked or referred
    const linkedCreatorId = serverState.config.codeAffiliates?.[normalized];
    const creator = linkedCreatorId
      ? serverState.affiliates.find((a) => a.id === linkedCreatorId && a.active)
      : refNormalized
      ? serverState.affiliates.find((a) => a.code === refNormalized && a.active)
      : undefined;

    let attributedCreator: { code: string; name: string; commissionRate: number } | undefined;
    if (creator) {
      const alreadyCredited = serverState.affiliateSales.some((s) => s.accessCode === normalized);
      if (!alreadyCredited) {
        const isAllPass = target === '*';
        const matchedSeries = !isAllPass
          ? serverState.seriesList.find((s) => s.id === target)
          : undefined;
        const grossAmount = isAllPass ? serverState.config.prixTout : serverState.config.prixSerie;
        const commissionAmount = Math.round((grossAmount * creator.commissionRate) / 100);
        const sale: AffiliateSaleRecord = {
          id: crypto.randomUUID(),
          creatorId: creator.id,
          creatorCode: creator.code,
          creatorName: creator.name,
          plan: isAllPass ? 'all' : 'series',
          seriesId: matchedSeries?.id || (isAllPass ? undefined : target),
          seriesTitle: matchedSeries?.t,
          grossAmount,
          commissionRate: creator.commissionRate,
          commissionAmount,
          status: 'pending',
          source: 'code',
          accessCode: normalized,
          createdAt: Date.now(),
        };
        serverState.affiliateSales = [sale, ...serverState.affiliateSales];
        saveState(serverState);
      }
      attributedCreator = {
        code: creator.code,
        name: creator.name,
        commissionRate: creator.commissionRate,
      };
    }

    res.json({
      ok: true,
      target,
      attributedCreator,
      message: 'Code accepté. Bon visionnage !',
    });
  });

  app.post('/api/public/alerts', (req, res) => {
    const rawContact = typeof req.body?.contact === 'string' ? req.body.contact.trim() : '';
    if (!rawContact || rawContact.length > 120) {
      res.status(400).json({ error: 'Contact invalide.' });
      return;
    }
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawContact);
    const digits = rawContact.replace(/[^0-9]/g, '');
    const isPhone = digits.length >= 8 && digits.length <= 15;
    if (!isEmail && !isPhone) {
      res.status(400).json({ error: 'Format e-mail ou WhatsApp invalide.' });
      return;
    }
    if (!serverState.leads.includes(rawContact)) {
      serverState.leads = [...serverState.leads, rawContact];
      saveState(serverState);
    }
    res.json({ ok: true });
  });

  app.post('/api/public/rate', (req, res) => {
    const seriesId = typeof req.body?.seriesId === 'string' ? req.body.seriesId.trim() : '';
    const starsRaw = Number(req.body?.stars);
    const prevRaw = req.body?.previousRating !== undefined ? Number(req.body.previousRating) : NaN;

    if (!seriesId || !Number.isInteger(starsRaw) || starsRaw < 1 || starsRaw > 5) {
      res.status(400).json({ error: 'Note invalide. Veuillez choisir entre 1 et 5 étoiles.' });
      return;
    }

    const target = serverState.seriesList.find((s) => s.id === seriesId);
    if (!target) {
      res.status(404).json({ error: 'Série introuvable.' });
      return;
    }

    const current = typeof target.rating === 'number' && Number.isFinite(target.rating) ? target.rating : 4.8;
    const hasPrev = Number.isInteger(prevRaw) && prevRaw >= 1 && prevRaw <= 5;
    const nextRaw = hasPrev ? (current * 25 - prevRaw + starsRaw) / 25 : (current * 24 + starsRaw) / 25;
    const nextRating = Number(Math.max(1, Math.min(5, nextRaw)).toFixed(1));

    serverState.seriesList = serverState.seriesList.map((s) =>
      s.id === seriesId ? { ...s, rating: nextRating } : s
    );
    saveState(serverState);
    res.json({ ok: true, rating: nextRating, seriesList: serverState.seriesList });
  });

  app.get('/api/media/:filename', (req, res) => {
    const filename = req.params.filename || '';
    if (!/^[0-9a-f-]{36}\.(mp4|webm|ogv|mov)$/i.test(filename)) {
      res.status(404).end();
      return;
    }
    const filePath = path.resolve(MEDIA_DIR, filename);
    if (!filePath.startsWith(MEDIA_DIR + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).end();
      return;
    }

    const stat = fs.statSync(filePath);
    const totalSize = stat.size;
    const ext = path.extname(filename).toLowerCase();
    const mime =
      ext === '.webm'
        ? 'video/webm'
        : ext === '.ogv'
        ? 'video/ogg'
        : ext === '.mov'
        ? 'video/quicktime'
        : 'video/mp4';

    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = Math.max(0, parseInt(parts[0], 10) || 0);
      const end = parts[1] ? Math.min(totalSize - 1, parseInt(parts[1], 10)) : totalSize - 1;
      if (start >= totalSize || start > end) {
        res.status(416).set('Content-Range', `bytes */${totalSize}`).end();
        return;
      }
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${totalSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': mime,
        'Cache-Control': 'public, max-age=86400',
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Length': totalSize,
      'Content-Type': mime,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=86400',
    });
    fs.createReadStream(filePath).pipe(res);
  });

  // --- Admin Auth Endpoints ---
  app.get('/api/admin/status', (req, res) => {
    const mode = getAuthMode();
    const verified = verifyAdminToken(req.headers.authorization);
    res.json({
      configured: mode !== 'setup',
      mode,
      authenticated: Boolean(verified),
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    const clientKey = getClientKey(req);
    if (isRateLimited(clientKey)) {
      res.status(429).json({ error: 'Trop de tentatives. Réessayez dans quelques minutes.' });
      return;
    }
    if (getEnvPasscode()) {
      res.status(409).json({ error: 'Un mot de passe serveur est déjà configuré.' });
      return;
    }
    if (serverState.adminCredential) {
      res.status(409).json({ error: 'Le mot de passe administrateur a déjà été défini.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (passcode.length < 8 || passcode.length > 128) {
      res.status(400).json({
        error: 'Le mot de passe administrateur doit contenir entre 8 et 128 caractères.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
    serverState.adminCredential = {
      salt,
      hash,
      claimedAt: Date.now(),
    };
    saveState(serverState);
    clearFailedAuth(clientKey);
    const session = issueAdminToken();
    res.status(201).json({ ...session, mode: 'claimed' });
  });

  app.post('/api/admin/login', (req, res) => {
    const clientKey = getClientKey(req);
    if (isRateLimited(clientKey)) {
      res.status(429).json({
        error: 'Trop de tentatives échouées. Veuillez patienter 15 minutes avant de réessayer.',
      });
      return;
    }
    const mode = getAuthMode();
    if (mode === 'setup') {
      res.status(403).json({ error: 'Veuillez d’abord configurer un mot de passe administrateur.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!passcode || passcode.length > 128 || !verifyPasscode(passcode)) {
      recordFailedAuth(clientKey);
      res.status(401).json({ error: 'Mot de passe administrateur incorrect.' });
      return;
    }

    clearFailedAuth(clientKey);
    const session = issueAdminToken();
    res.json({ ...session, mode });
  });

  app.post('/api/admin/logout', requireAdminAuth, (req: AuthedRequest, res) => {
    if (req.adminSession) {
      revokedTokenIds.add(req.adminSession.jti);
    }
    res.json({ ok: true });
  });

  // --- Protected Admin Data & Mutation Endpoints ---
  app.get('/api/admin/state', requireAdminAuth, (_req, res) => {
    res.json({
      config: serverState.config,
      seriesList: serverState.seriesList,
      videos: serverState.videos,
      leads: serverState.leads,
      affiliates: serverState.affiliates,
      affiliateSales: serverState.affiliateSales,
      affiliateApplications: serverState.affiliateApplications,
    });
  });

  app.put('/api/admin/config', requireAdminAuth, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const nom = typeof body.nom === 'string' && body.nom.trim() ? body.nom.trim().slice(0, 60) : serverState.config.nom;
    const waRaw = typeof body.wa === 'string' ? body.wa.replace(/[^0-9]/g, '').slice(0, 20) : serverState.config.wa;
    const wa = waRaw || serverState.config.wa;
    const prixSerie = Math.max(100, Math.min(1000000, Math.round(Number(body.prixSerie) || serverState.config.prixSerie)));
    const prixTout = Math.max(100, Math.min(1000000, Math.round(Number(body.prixTout) || serverState.config.prixTout)));
    const rawDefRate = Number(body.defaultAffiliateRate);
    const defaultAffiliateRate = Number.isFinite(rawDefRate)
      ? Math.max(1, Math.min(80, Math.round(rawDefRate)))
      : serverState.config.defaultAffiliateRate;

    const nextCodes: Record<string, string> = {};
    if (body.codes && typeof body.codes === 'object' && !Array.isArray(body.codes)) {
      for (const [k, v] of Object.entries(body.codes as Record<string, unknown>)) {
        const cleanCode = k.trim().toUpperCase().slice(0, 48);
        if (cleanCode && typeof v === 'string' && v.trim()) {
          nextCodes[cleanCode] = v.trim().slice(0, 80);
        }
      }
    } else {
      Object.assign(nextCodes, serverState.config.codes);
    }

    const nextCodeAffiliates: Record<string, string> = {};
    if (body.codeAffiliates && typeof body.codeAffiliates === 'object' && !Array.isArray(body.codeAffiliates)) {
      for (const [k, v] of Object.entries(body.codeAffiliates as Record<string, unknown>)) {
        const cleanCode = k.trim().toUpperCase().slice(0, 48);
        if (cleanCode && nextCodes[cleanCode] && typeof v === 'string' && v.trim()) {
          nextCodeAffiliates[cleanCode] = v.trim().slice(0, 80);
        }
      }
    } else if (serverState.config.codeAffiliates) {
      for (const [k, v] of Object.entries(serverState.config.codeAffiliates)) {
        if (nextCodes[k]) nextCodeAffiliates[k] = v;
      }
    }

    serverState.config = {
      nom,
      wa,
      prixSerie,
      prixTout,
      defaultAffiliateRate,
      codes: nextCodes,
      codeAffiliates: nextCodeAffiliates,
    };
    saveState(serverState);
    res.json({ config: serverState.config });
  });

  // --- Admin Affiliate Creator Management Endpoints ---
  app.post('/api/admin/affiliates', requireAdminAuth, (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
    const contact = typeof body.contact === 'string' ? body.contact.trim().slice(0, 120) : '';
    const rawCode = typeof body.code === 'string' ? body.code : '';
    const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
    const rateNum = Number(body.commissionRate);
    const commissionRate = Number.isFinite(rateNum)
      ? Math.max(1, Math.min(80, Number(rateNum.toFixed(1))))
      : serverState.config.defaultAffiliateRate;
    const active = typeof body.active === 'boolean' ? body.active : true;

    if (name.length < 2 || !contact || code.length < 3) {
      res.status(400).json({
        error: 'Nom, contact (WhatsApp/e-mail) et code d’affiliation (min. 3 caractères) requis.',
      });
      return;
    }

    if (serverState.affiliates.some((a) => a.code === code)) {
      res.status(409).json({ error: `Le code créateur « ${code} » est déjà utilisé.` });
      return;
    }

    const created: AffiliateCreatorRecord = {
      id: crypto.randomUUID(),
      name,
      contact,
      code,
      commissionRate,
      active,
      createdAt: Date.now(),
    };
    serverState.affiliates = [created, ...serverState.affiliates];
    saveState(serverState);
    res.status(201).json({ affiliate: created, affiliates: serverState.affiliates });
  });

  app.put('/api/admin/affiliates/:id', requireAdminAuth, (req, res) => {
    const existing = serverState.affiliates.find((a) => a.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Créateur affilié introuvable.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const name =
      typeof body.name === 'string' && body.name.trim()
        ? body.name.trim().slice(0, 80)
        : existing.name;
    const contact =
      typeof body.contact === 'string' && body.contact.trim()
        ? body.contact.trim().slice(0, 120)
        : existing.contact;
    const rawCode = typeof body.code === 'string' ? body.code : existing.code;
    const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32) || existing.code;

    if (serverState.affiliates.some((a) => a.id !== existing.id && a.code === code)) {
      res.status(409).json({ error: `Le code créateur « ${code} » est déjà utilisé.` });
      return;
    }

    const rateNum = Number(body.commissionRate);
    const commissionRate = Number.isFinite(rateNum)
      ? Math.max(1, Math.min(80, Number(rateNum.toFixed(1))))
      : existing.commissionRate;
    const active = typeof body.active === 'boolean' ? body.active : existing.active;

    const updated: AffiliateCreatorRecord = {
      ...existing,
      name,
      contact,
      code,
      commissionRate,
      active,
    };
    serverState.affiliates = serverState.affiliates.map((a) => (a.id === updated.id ? updated : a));
    saveState(serverState);
    res.json({ affiliate: updated, affiliates: serverState.affiliates });
  });

  app.delete('/api/admin/affiliates/:id', requireAdminAuth, (req, res) => {
    const exists = serverState.affiliates.some((a) => a.id === req.params.id);
    if (!exists) {
      res.status(404).json({ error: 'Créateur affilié introuvable.' });
      return;
    }
    serverState.affiliates = serverState.affiliates.filter((a) => a.id !== req.params.id);
    if (serverState.config.codeAffiliates) {
      const cleaned: Record<string, string> = {};
      for (const [k, v] of Object.entries(serverState.config.codeAffiliates)) {
        if (v !== req.params.id) cleaned[k] = v;
      }
      serverState.config = { ...serverState.config, codeAffiliates: cleaned };
    }
    saveState(serverState);
    res.json({ affiliates: serverState.affiliates, config: serverState.config });
  });

  app.post('/api/admin/affiliate-sales', requireAdminAuth, (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const creatorId = typeof body.creatorId === 'string' ? body.creatorId : '';
    const creator = serverState.affiliates.find((a) => a.id === creatorId);
    if (!creator) {
      res.status(404).json({ error: 'Créateur affilié introuvable.' });
      return;
    }
    const plan: 'series' | 'all' = body.plan === 'all' ? 'all' : 'series';
    const seriesId = typeof body.seriesId === 'string' ? body.seriesId : undefined;
    const matchedSeries = seriesId
      ? serverState.seriesList.find((s) => s.id === seriesId)
      : undefined;

    const defaultGross = plan === 'all' ? serverState.config.prixTout : serverState.config.prixSerie;
    const rawGross = Number(body.grossAmount);
    const grossAmount =
      Number.isFinite(rawGross) && rawGross >= 100
        ? Math.min(10000000, Math.round(rawGross))
        : defaultGross;
    const commissionRate = creator.commissionRate;
    const commissionAmount = Math.round((grossAmount * commissionRate) / 100);

    const sale: AffiliateSaleRecord = {
      id: crypto.randomUUID(),
      creatorId: creator.id,
      creatorCode: creator.code,
      creatorName: creator.name,
      plan,
      seriesId: matchedSeries?.id,
      seriesTitle: matchedSeries?.t,
      grossAmount,
      commissionRate,
      commissionAmount,
      status: body.status === 'paid' ? 'paid' : 'pending',
      source: 'manual',
      createdAt: Date.now(),
      paidAt: body.status === 'paid' ? Date.now() : undefined,
    };

    serverState.affiliateSales = [sale, ...serverState.affiliateSales];
    saveState(serverState);
    res.status(201).json({ sale, affiliateSales: serverState.affiliateSales });
  });

  app.put('/api/admin/affiliate-sales/:id', requireAdminAuth, (req, res) => {
    const sale = serverState.affiliateSales.find((s) => s.id === req.params.id);
    if (!sale) {
      res.status(404).json({ error: 'Transaction d’affiliation introuvable.' });
      return;
    }
    const nextStatus: 'pending' | 'paid' = req.body?.status === 'paid' ? 'paid' : 'pending';
    serverState.affiliateSales = serverState.affiliateSales.map((s) =>
      s.id === sale.id
        ? {
            ...s,
            status: nextStatus,
            paidAt: nextStatus === 'paid' ? Date.now() : undefined,
          }
        : s
    );
    saveState(serverState);
    res.json({ affiliateSales: serverState.affiliateSales });
  });

  app.delete('/api/admin/affiliate-sales/:id', requireAdminAuth, (req, res) => {
    serverState.affiliateSales = serverState.affiliateSales.filter((s) => s.id !== req.params.id);
    saveState(serverState);
    res.json({ affiliateSales: serverState.affiliateSales });
  });

  app.post('/api/admin/affiliates/:id/payout', requireAdminAuth, (req, res) => {
    const creator = serverState.affiliates.find((a) => a.id === req.params.id);
    if (!creator) {
      res.status(404).json({ error: 'Créateur affilié introuvable.' });
      return;
    }
    const now = Date.now();
    serverState.affiliateSales = serverState.affiliateSales.map((s) =>
      s.creatorId === creator.id && s.status === 'pending'
        ? { ...s, status: 'paid', paidAt: now }
        : s
    );
    saveState(serverState);
    res.json({ affiliateSales: serverState.affiliateSales });
  });

  app.post('/api/admin/affiliate-applications/:id/approve', requireAdminAuth, (req, res) => {
    const appRecord = serverState.affiliateApplications.find((a) => a.id === req.params.id);
    if (!appRecord) {
      res.status(404).json({ error: 'Demande introuvable.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const rawRate = Number(body.commissionRate);
    const commissionRate = Number.isFinite(rawRate)
      ? Math.max(1, Math.min(80, Number(rawRate.toFixed(1))))
      : serverState.config.defaultAffiliateRate;

    const basePrefix = appRecord.name
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6) || 'CREA';
    let candidateCode =
      typeof body.code === 'string' && body.code.trim()
        ? body.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32)
        : `${basePrefix}-${Math.floor(10 + Math.random() * 89)}`;
    while (serverState.affiliates.some((a) => a.code === candidateCode)) {
      candidateCode = `${basePrefix}-${Math.floor(100 + Math.random() * 899)}`;
    }

    const created: AffiliateCreatorRecord = {
      id: crypto.randomUUID(),
      name: appRecord.name,
      contact: appRecord.contact,
      code: candidateCode,
      commissionRate,
      active: true,
      createdAt: Date.now(),
    };
    serverState.affiliates = [created, ...serverState.affiliates];
    serverState.affiliateApplications = serverState.affiliateApplications.filter(
      (a) => a.id !== appRecord.id
    );
    saveState(serverState);
    res.status(201).json({
      affiliate: created,
      affiliates: serverState.affiliates,
      affiliateApplications: serverState.affiliateApplications,
    });
  });

  app.delete('/api/admin/affiliate-applications/:id', requireAdminAuth, (req, res) => {
    serverState.affiliateApplications = serverState.affiliateApplications.filter(
      (a) => a.id !== req.params.id
    );
    saveState(serverState);
    res.json({ affiliateApplications: serverState.affiliateApplications });
  });

  app.post('/api/admin/series', requireAdminAuth, (req, res) => {
    const created = sanitizeSeriesInput((req.body || {}) as Record<string, unknown>);
    if (!created) {
      res.status(400).json({ error: 'Titre et synopsis requis.' });
      return;
    }
    serverState.seriesList = [...serverState.seriesList, created];
    serverState.videos = { ...serverState.videos, [created.id]: [] };
    saveState(serverState);
    res.status(201).json({ series: created, seriesList: serverState.seriesList });
  });

  app.put('/api/admin/series/:id', requireAdminAuth, (req, res) => {
    const existing = serverState.seriesList.find((s) => s.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Série introuvable.' });
      return;
    }
    const updated = sanitizeSeriesInput((req.body || {}) as Record<string, unknown>, existing);
    if (!updated) {
      res.status(400).json({ error: 'Données de série invalides.' });
      return;
    }
    serverState.seriesList = serverState.seriesList.map((s) => (s.id === updated.id ? updated : s));
    saveState(serverState);
    res.json({ series: updated, seriesList: serverState.seriesList });
  });

  app.delete('/api/admin/series/:id', requireAdminAuth, (req, res) => {
    const exists = serverState.seriesList.some((s) => s.id === req.params.id);
    if (!exists) {
      res.status(404).json({ error: 'Série introuvable.' });
      return;
    }
    const removedVideos = serverState.videos[req.params.id] || [];
    serverState.seriesList = serverState.seriesList.filter((s) => s.id !== req.params.id);
    const nextVideos = { ...serverState.videos };
    delete nextVideos[req.params.id];
    serverState.videos = nextVideos;
    saveState(serverState);
    for (const v of removedVideos) {
      removeLocalMediaFileIfUnused(v);
    }
    res.json({ seriesList: serverState.seriesList, videos: serverState.videos });
  });

  app.post('/api/admin/upload-video/:seriesId/:episodeNum', requireAdminAuth, (req, res) => {
    const series = serverState.seriesList.find((s) => s.id === req.params.seriesId);
    if (!series) {
      res.status(404).json({ error: 'Série introuvable.' });
      return;
    }
    const epNum = Math.round(Number(req.params.episodeNum));
    if (!Number.isFinite(epNum) || epNum < 1 || epNum > series.eps) {
      res.status(400).json({ error: 'Numéro d’épisode invalide.' });
      return;
    }

    const rawFileNameHeader =
      typeof req.headers['x-file-name'] === 'string' ? req.headers['x-file-name'] : '';
    const resolvedFormat = resolveVideoExtension(req.headers['content-type'], rawFileNameHeader);
    if (!resolvedFormat) {
      res.status(400).json({
        error: 'Format vidéo non pris en charge. Utilisez un fichier MP4, WebM, MOV ou OGG.',
      });
      return;
    }

    const declaredLength = Number(req.headers['content-length']);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_VIDEO_UPLOAD_BYTES) {
      res.status(413).json({
        error: 'Fichier trop volumineux (maximum 250 Mo par épisode).',
      });
      return;
    }

    fs.mkdirSync(MEDIA_DIR, { recursive: true });
    const tempPath = path.resolve(MEDIA_DIR, `tmp-${crypto.randomUUID()}${resolvedFormat.ext}`);
    const finalName = `${crypto.randomUUID()}${resolvedFormat.ext}`;
    const finalPath = path.resolve(MEDIA_DIR, finalName);

    if (!tempPath.startsWith(MEDIA_DIR + path.sep) || !finalPath.startsWith(MEDIA_DIR + path.sep)) {
      res.status(500).json({ error: 'Chemin de stockage invalide.' });
      return;
    }

    const writeStream = fs.createWriteStream(tempPath, { mode: 0o644 });
    let totalReceived = 0;
    let aborted = false;

    const cleanupTemp = () => {
      try {
        if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
      } catch {
        // Ignore cleanup errors
      }
    };

    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      totalReceived += chunk.length;
      if (totalReceived > MAX_VIDEO_UPLOAD_BYTES) {
        aborted = true;
        writeStream.destroy();
        cleanupTemp();
        if (!res.headersSent) {
          res.status(413).json({ error: 'Fichier trop volumineux (maximum 250 Mo par épisode).' });
        }
        req.destroy();
        return;
      }
      if (!writeStream.write(chunk)) {
        req.pause();
      }
    });

    writeStream.on('drain', () => {
      if (!aborted) req.resume();
    });

    req.on('aborted', () => {
      aborted = true;
      writeStream.destroy();
      cleanupTemp();
    });

    req.on('error', () => {
      aborted = true;
      writeStream.destroy();
      cleanupTemp();
      if (!res.headersSent) {
        res.status(500).json({ error: 'Erreur pendant le transfert du fichier vidéo.' });
      }
    });

    writeStream.on('error', () => {
      aborted = true;
      cleanupTemp();
      if (!res.headersSent) {
        res.status(500).json({ error: 'Impossible d’enregistrer le fichier vidéo.' });
      }
    });

    req.on('end', () => {
      if (aborted) return;
      writeStream.end(() => {
        if (aborted) return;
        if (totalReceived === 0) {
          cleanupTemp();
          res.status(400).json({ error: 'Le fichier vidéo sélectionné est vide.' });
          return;
        }
        try {
          fs.renameSync(tempPath, finalPath);
          const videoUrl = `/api/media/${finalName}`;
          const arr = [...(serverState.videos[series.id] || [])];
          const previousUrl = arr[epNum - 1];
          while (arr.length < epNum) arr.push('');
          arr[epNum - 1] = videoUrl;
          serverState.videos = { ...serverState.videos, [series.id]: arr };
          saveState(serverState);
          removeLocalMediaFileIfUnused(previousUrl);
          res.status(201).json({
            ok: true,
            videoUrl,
            videos: serverState.videos,
          });
        } catch {
          cleanupTemp();
          res.status(500).json({ error: 'Échec de finalisation du fichier vidéo.' });
        }
      });
    });
  });

  app.put('/api/admin/episodes/:seriesId/:episodeNum', requireAdminAuth, (req, res) => {
    const series = serverState.seriesList.find((s) => s.id === req.params.seriesId);
    if (!series) {
      res.status(404).json({ error: 'Série introuvable.' });
      return;
    }
    const epNum = Math.round(Number(req.params.episodeNum));
    if (!Number.isFinite(epNum) || epNum < 1 || epNum > series.eps) {
      res.status(400).json({ error: 'Numéro d’épisode invalide.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    if (typeof body.video === 'string') {
      if (!isValidVideoSource(body.video)) {
        res.status(400).json({
          error: 'Source vidéo invalide. Utilisez un fichier local, un identifiant YouTube ou une URL http(s) valide.',
        });
        return;
      }
      const arr = [...(serverState.videos[series.id] || [])];
      const previousUrl = arr[epNum - 1];
      while (arr.length < epNum) arr.push('');
      arr[epNum - 1] = body.video.trim();
      serverState.videos = { ...serverState.videos, [series.id]: arr };
      if (previousUrl !== arr[epNum - 1]) {
        removeLocalMediaFileIfUnused(previousUrl);
      }
    }

    if (typeof body.title === 'string') {
      const titles = [...(series.episodeTitles || [])];
      while (titles.length < epNum) titles.push('');
      titles[epNum - 1] = body.title.slice(0, 120);
      serverState.seriesList = serverState.seriesList.map((s) =>
        s.id === series.id ? { ...s, episodeTitles: titles } : s
      );
    }

    if (typeof body.restricted === 'boolean') {
      const restrictedVal = body.restricted;
      serverState.seriesList = serverState.seriesList.map((s) => {
        if (s.id !== series.id) return s;
        return {
          ...s,
          episodeRestrictions: {
            ...(s.episodeRestrictions || {}),
            [String(epNum)]: restrictedVal,
          },
        };
      });
    }

    saveState(serverState);
    res.json({
      seriesList: serverState.seriesList,
      videos: serverState.videos,
    });
  });

  app.delete('/api/admin/leads', requireAdminAuth, (req, res) => {
    const contact = typeof req.body?.contact === 'string' ? req.body.contact : '';
    if (!contact) {
      res.status(400).json({ error: 'Contact requis.' });
      return;
    }
    serverState.leads = serverState.leads.filter((l) => l !== contact);
    saveState(serverState);
    res.json({ leads: serverState.leads });
  });

  app.post('/api/admin/reset', requireAdminAuth, (_req, res) => {
    const preservedCredential = serverState.adminCredential;
    const preservedLeads = serverState.leads;
    const reset = createInitialState();
    reset.adminCredential = preservedCredential;
    reset.leads = preservedLeads;
    serverState = reset;
    saveState(serverState);
    res.json({
      config: serverState.config,
      seriesList: serverState.seriesList,
      videos: serverState.videos,
      leads: serverState.leads,
      affiliates: serverState.affiliates,
      affiliateSales: serverState.affiliateSales,
      affiliateApplications: serverState.affiliateApplications,
    });
  });

  const httpServer = http.createServer(app);

  // --- Frontend Serving (Vite dev middleware vs production dist) ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Rideau server listening on port ${PORT}`);
  });
}

void startServer();
