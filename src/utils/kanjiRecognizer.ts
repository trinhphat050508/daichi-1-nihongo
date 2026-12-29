import type { KanjiItem, KanjiStrokeTemplate } from '../types';

export interface Point {
  x: number;
  y: number;
}

export type Stroke = Point[];

export interface RecognitionCandidate {
  kanji: KanjiItem;
  score: number; // 0..100 similarity percentage
  strokeDiff: number;
  source: 'offline' | 'hybrid';
}

const SAMPLE_N = 10;
const GRID_SIZE = 32;

// Resample a single stroke to N equidistant points
function resampleStroke(stroke: Stroke, n = SAMPLE_N): [number, number][] {
  if (stroke.length === 0) return [];
  if (stroke.length === 1) {
    return Array.from({ length: n }, () => [stroke[0].x, stroke[0].y]);
  }
  const dists = [0];
  for (let i = 1; i < stroke.length; i++) {
    dists.push(dists[i - 1] + Math.hypot(stroke[i].x - stroke[i - 1].x, stroke[i].y - stroke[i - 1].y));
  }
  const total = dists[dists.length - 1] || 1;
  const out: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    const target = (k / (n - 1)) * total;
    let idx = 0;
    while (idx < dists.length - 2 && dists[idx + 1] < target) idx++;
    const seg = dists[idx + 1] - dists[idx] || 1;
    const t = Math.max(0, Math.min(1, (target - dists[idx]) / seg));
    out.push([
      stroke[idx].x + (stroke[idx + 1].x - stroke[idx].x) * t,
      stroke[idx].y + (stroke[idx + 1].y - stroke[idx].y) * t,
    ]);
  }
  return out;
}

// Normalize a set of polylines into [10..90] square preserving aspect ratio
function normalizePolylines(polylines: [number, number][][]): [number, number][][] {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const s of polylines) {
    for (const [x, y] of s) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const w = maxX - minX;
  const h = maxY - minY;
  const span = Math.max(w, h, 1e-3);
  const padX = (span - w) / 2;
  const padY = (span - h) / 2;

  return polylines.map((s) =>
    s.map(([x, y]) => [
      10 + ((x - minX + padX) / span) * 80,
      10 + ((y - minY + padY) / span) * 80,
    ])
  );
}

// Rasterize normalized polylines (in 0..100 space) to a 32x32 soft-blurred Float32Array
function rasterizePolylines(polylines: [number, number][][]): Float32Array {
  const raw = new Float32Array(GRID_SIZE * GRID_SIZE);
  const scale = (GRID_SIZE - 1) / 100;

  const markPixel = (gx: number, gy: number) => {
    const ix = Math.round(gx);
    const iy = Math.round(gy);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = ix + dx;
        const ny = iy + dy;
        if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE) {
          const weight = dx === 0 && dy === 0 ? 1.0 : dx === 0 || dy === 0 ? 0.55 : 0.25;
          const idx = ny * GRID_SIZE + nx;
          if (weight > raw[idx]) raw[idx] = weight;
        }
      }
    }
  };

  for (const s of polylines) {
    for (let i = 0; i < s.length - 1; i++) {
      const [x0, y0] = s[i];
      const [x1, y1] = s[i + 1];
      const steps = Math.max(2, Math.ceil(Math.hypot((x1 - x0) * scale, (y1 - y0) * scale) * 2));
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        markPixel((x0 + (x1 - x0) * t) * scale, (y0 + (y1 - y0) * t) * scale);
      }
    }
  }

  // Second light blur pass (3x3 box-gaussian) for translation tolerance
  const blurred = new Float32Array(GRID_SIZE * GRID_SIZE);
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      let sum = 0;
      let wSum = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE) {
            const w = dx === 0 && dy === 0 ? 4 : dx === 0 || dy === 0 ? 2 : 1;
            sum += raw[ny * GRID_SIZE + nx] * w;
            wSum += w;
          }
        }
      }
      blurred[y * GRID_SIZE + x] = sum / wSum;
    }
  }
  return blurred;
}

function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

// Compare two single resampled strokes (points in 0..100 space) -> similarity in [0..1]
function strokeSimilarity(u: [number, number][], t: [number, number][]): number {
  const n = Math.min(u.length, t.length);
  if (n === 0) return 0;

  // Forward point-to-point distance
  let distFwd = 0;
  let distRev = 0;
  for (let i = 0; i < n; i++) {
    distFwd += Math.hypot(u[i][0] - t[i][0], u[i][1] - t[i][1]);
    distRev += Math.hypot(u[i][0] - t[n - 1 - i][0], u[i][1] - t[n - 1 - i][1]);
  }
  distFwd /= n;
  distRev /= n;

  // Direction cosine similarity (overall start -> end vector)
  const udx = u[n - 1][0] - u[0][0];
  const udy = u[n - 1][1] - u[0][1];
  const tdx = t[n - 1][0] - t[0][0];
  const tdy = t[n - 1][1] - t[0][1];
  const uLen = Math.hypot(udx, udy) || 1;
  const tLen = Math.hypot(tdx, tdy) || 1;
  const dirCos = (udx * tdx + udy * tdy) / (uLen * tLen); // -1..1
  const dirSim = (dirCos + 1) / 2; // 0..1

  // Start & end endpoint closeness
  const endDist =
    (Math.hypot(u[0][0] - t[0][0], u[0][1] - t[0][1]) +
      Math.hypot(u[n - 1][0] - t[n - 1][0], u[n - 1][1] - t[n - 1][1])) /
    2;

  const fwdPosSim = Math.exp(-distFwd / 28);
  const endSim = Math.exp(-endDist / 30);
  // Allow slight credit if drawn backwards (e.g., beginner draws stroke right-to-left)
  const revFallback = Math.exp(-distRev / 26) * 0.62;

  const fwdScore = 0.50 * fwdPosSim + 0.25 * endSim + 0.25 * dirSim;
  return Math.max(fwdScore, revFallback);
}

// Monotonic stroke-order DP alignment (handles ±1-2 missing/extra strokes smoothly)
function orderedStrokeScore(userPolys: [number, number][][], tmplPolys: [number, number][][]): number {
  const m = userPolys.length;
  const k = tmplPolys.length;
  if (m === 0 || k === 0) return 0;

  // Fast 1-to-1 average when counts are identical
  if (m === k) {
    let sum = 0;
    for (let i = 0; i < m; i++) {
      sum += strokeSimilarity(userPolys[i], tmplPolys[i]);
    }
    return sum / m;
  }

  // DP: maximize matched stroke similarities preserving order
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(k + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= k; j++) {
      const match = dp[i - 1][j - 1] + strokeSimilarity(userPolys[i - 1], tmplPolys[j - 1]);
      dp[i][j] = Math.max(match, dp[i - 1][j], dp[i][j - 1]);
    }
  }
  return dp[m][k] / Math.max(m, k);
}

// Order-independent Chamfer stroke matching (forgiving when beginner writes strokes out of order)
function unorderedStrokeScore(userPolys: [number, number][][], tmplPolys: [number, number][][]): number {
  if (!userPolys.length || !tmplPolys.length) return 0;
  let uSum = 0;
  for (const u of userPolys) {
    let best = 0;
    for (const t of tmplPolys) {
      const s = strokeSimilarity(u, t);
      if (s > best) best = s;
    }
    uSum += best;
  }
  let tSum = 0;
  for (const t of tmplPolys) {
    let best = 0;
    for (const u of userPolys) {
      const s = strokeSimilarity(u, t);
      if (s > best) best = s;
    }
    tSum += best;
  }
  return 0.5 * (uSum / userPolys.length + tSum / tmplPolys.length);
}

// Cache normalized templates & rasters once per session
interface PrecomputedTemplate {
  normPolys: [number, number][][];
  raster: Float32Array;
}

const templateCache = new Map<string, PrecomputedTemplate>();

function getPrecomputed(char: string, tmpl: KanjiStrokeTemplate): PrecomputedTemplate {
  let cached = templateCache.get(char);
  if (!cached) {
    const normPolys = normalizePolylines(tmpl.polylines);
    const raster = rasterizePolylines(normPolys);
    cached = { normPolys, raster };
    templateCache.set(char, cached);
  }
  return cached;
}

/**
 * Offline Kanji handwriting recognizer (strictly constrained to `kanjiList`).
 * Combines:
 *  (1) Stroke count tolerance (±1–2 strokes)
 *  (2) Ordered stroke direction, shape & start/end position similarity
 *  (3) Order-independent stroke matching (forgiving for learners)
 *  (4) Soft-blurred 32x32 pixel overlap cosine similarity
 */
export function recognizeKanjiOffline(
  userStrokes: Stroke[],
  kanjiList: KanjiItem[],
  strokesMap: Record<string, KanjiStrokeTemplate>,
  topK = 5
): RecognitionCandidate[] {
  const validStrokes = userStrokes.filter((s) => s.length >= 2);
  if (validStrokes.length === 0) return [];

  const resampled = validStrokes.map((s) => resampleStroke(s, SAMPLE_N));
  const userNorm = normalizePolylines(resampled);
  const userRaster = rasterizePolylines(userNorm);
  const userCount = userNorm.length;

  const scored: RecognitionCandidate[] = [];

  for (const kanji of kanjiList) {
    const tmpl = strokesMap[kanji.char];
    if (!tmpl) continue;

    const { normPolys, raster } = getPrecomputed(kanji.char, tmpl);
    const tmplCount = kanji.strokes || normPolys.length;
    const strokeDiff = Math.abs(userCount - tmplCount);

    // 1. Stroke count score (allow ±1-2 gracefully, penalize large mismatch)
    let countScore = 0;
    if (strokeDiff === 0) countScore = 1.0;
    else if (strokeDiff === 1) countScore = 0.80;
    else if (strokeDiff === 2) countScore = 0.56;
    else if (strokeDiff === 3) countScore = 0.28;
    else countScore = Math.max(0, 0.14 - (strokeDiff - 3) * 0.04);

    // 2. Ordered stroke vector & endpoint score
    const ordScore = orderedStrokeScore(userNorm, normPolys);

    // 3. Unordered stroke-set score
    const unordScore = unorderedStrokeScore(userNorm, normPolys);

    // 4. Pixel overlap cosine similarity
    const pixelScore = cosineSimilarity(userRaster, raster);

    // Weighted fusion
    const combined =
      0.22 * countScore +
      0.34 * ordScore +
      0.18 * unordScore +
      0.26 * pixelScore;

    // Map raw combined [0..1] to intuitive percentage [1..99]
    const pct = Math.max(1, Math.min(99, Math.round(combined * 100)));

    scored.push({
      kanji,
      score: pct,
      strokeDiff,
      source: 'offline',
    });
  }

  scored.sort((a, b) => b.score - a.score || a.strokeDiff - b.strokeDiff);
  return scored.slice(0, topK);
}

/**
 * Optional online boost via Google Input Tools Handwriting API.
 * Strictly filters results to our `kanjiList` and fuses with offline candidates.
 * Silently falls back to offline results if offline, blocked, or slow (>2.2s).
 */
export async function recognizeKanjiHybrid(
  userStrokes: Stroke[],
  canvasSize: number,
  kanjiList: KanjiItem[],
  strokesMap: Record<string, KanjiStrokeTemplate>,
  enableOnlineAssist = true
): Promise<RecognitionCandidate[]> {
  const offlineTop = recognizeKanjiOffline(userStrokes, kanjiList, strokesMap, kanjiList.length);
  if (!enableOnlineAssist || typeof navigator === 'undefined' || !navigator.onLine) {
    return offlineTop.slice(0, 5);
  }

  const validStrokes = userStrokes.filter((s) => s.length >= 2);
  if (validStrokes.length === 0) return [];

  const ink = validStrokes.map((stroke) => [
    stroke.map((p) => Math.round(p.x)),
    stroke.map((p) => Math.round(p.y)),
  ]);

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 2200);

  try {
    const res = await fetch(
      'https://inputtools.google.com/request?itc=ja-t-i0-handwrit&app=translate',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          options: 'enable_pre_space',
          requests: [
            {
              writing_guide: {
                writing_area_width: canvasSize,
                writing_area_height: canvasSize,
              },
              ink,
              language: 'ja',
            },
          ],
        }),
      }
    );
    window.clearTimeout(timeoutId);
    if (!res.ok) return offlineTop.slice(0, 5);

    const data = await res.json();
    const rawCandidates: string[] = Array.isArray(data?.[1]?.[0]?.[1]) ? data[1][0][1] : [];
    if (rawCandidates.length === 0) return offlineTop.slice(0, 5);

    const kanjiSet = new Set(kanjiList.map((k) => k.char));
    const onlineRank = new Map<string, number>();
    let rankIdx = 0;
    for (const cand of rawCandidates) {
      if (cand.length === 1 && kanjiSet.has(cand) && !onlineRank.has(cand)) {
        onlineRank.set(cand, rankIdx++);
      }
    }

    if (onlineRank.size === 0) return offlineTop.slice(0, 5);

    // Fuse offline geometric score + online rank boost (only for kanji in kanji.json)
    const fused = offlineTop.map((item) => {
      const rank = onlineRank.get(item.kanji.char);
      if (rank === undefined) return item;
      const boost = Math.max(4, 24 - rank * 5);
      return {
        ...item,
        score: Math.min(99, Math.round(item.score * 0.78 + boost + 18)),
        source: 'hybrid' as const,
      };
    });

    fused.sort((a, b) => b.score - a.score || a.strokeDiff - b.strokeDiff);
    return fused.slice(0, 5);
  } catch {
    window.clearTimeout(timeoutId);
    return offlineTop.slice(0, 5);
  }
}

const glyphRasterCache = new Map<string, Float32Array>();

function rasterizeGlyphFont(char: string): Float32Array | null {
  const cached = glyphRasterCache.get(char);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;

  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '50px "Noto Sans JP", "Yu Gothic", "Meiryo", sans-serif';
  ctx.fillText(char, size / 2, size / 2 + 2);

  const img = ctx.getImageData(0, 0, size, size).data;
  let minX = size, maxX = -1, minY = size, maxY = -1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (img[(y * size + x) * 4 + 3] > 35) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;

  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const span = Math.max(w, h, 1);
  const padX = (span - w) / 2;
  const padY = (span - h) / 2;

  const raw = new Float32Array(GRID_SIZE * GRID_SIZE);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const alpha = img[(y * size + x) * 4 + 3] / 255;
      if (alpha < 0.14) continue;
      const nx = Math.round(((10 + ((x - minX + padX) / span) * 80) / 100) * (GRID_SIZE - 1));
      const ny = Math.round(((10 + ((y - minY + padY) / span) * 80) / 100) * (GRID_SIZE - 1));
      if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE) {
        const idx = ny * GRID_SIZE + nx;
        if (alpha > raw[idx]) raw[idx] = alpha;
      }
    }
  }

  // Light 3x3 blur to match rasterizePolylines softness
  const blurred = new Float32Array(GRID_SIZE * GRID_SIZE);
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      let sum = 0;
      let wSum = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE) {
            const wt = dx === 0 && dy === 0 ? 4 : dx === 0 || dy === 0 ? 2 : 1;
            sum += raw[ny * GRID_SIZE + nx] * wt;
            wSum += wt;
          }
        }
      }
      blurred[y * GRID_SIZE + x] = sum / wSum;
    }
  }

  glyphRasterCache.set(char, blurred);
  return blurred;
}

/**
 * Visual pixel-overlap checker for any Kanji character outside our KanjiVG 007-054 dataset.
 * Returns a similarity percentage in [1..99].
 */
export function checkGlyphSimilarity(userStrokes: Stroke[], targetChar: string): number {
  const validStrokes = userStrokes.filter((s) => s.length >= 2);
  if (validStrokes.length === 0) return 0;

  const targetRaster = rasterizeGlyphFont(targetChar);
  if (!targetRaster) return 50;

  const resampled = validStrokes.map((s) => resampleStroke(s, SAMPLE_N));
  const userNorm = normalizePolylines(resampled);
  const userRaster = rasterizePolylines(userNorm);

  const cos = cosineSimilarity(userRaster, targetRaster);
  // Rescale cosine (typical good trace ~0.55-0.85) into intuitive 0..99%
  const pct = Math.round(Math.min(99, Math.max(5, cos * 118)));
  return pct;
}
