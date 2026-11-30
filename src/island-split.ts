/**
 * Rozdělení energie okruhů FVE pater (`island_power`) v Analýze podle toho,
 * odkud okruhy v daném čase jely: z měniče, nebo ze sítě. Čistá logika bez HA.
 *
 * Zdroj se určuje po hodinách: ze stavu entity přepínače (podíl času), jinak
 * stejným pravidlem jako živá karta (`floorSourceHint`) z hodinových průměrů
 * výkonu přepínatelných pater a měniče. Mezi prahy drží předchozí hodinu.
 */
import type { StatRow } from './analysis-stats';
import { floorSourceFromState, floorSourceHint, type FloorSource } from './floor-source';

const HOUR_MS = 60 * 60 * 1000;

export interface IslandSplitFloor {
  /** Okruh FVE patra jde přepnout na síť (`island_switchable` ≠ false). */
  switchable: boolean;
  /** Řádky statistiky výkonu okruhu FVE (W, `mean`). */
  rows?: StatRow[];
}

export interface IslandSplitInput {
  /** Rozsah, za který se energie dělí (ms). */
  start: number;
  end: number;
  /** Začátek dat pro odhad (před `start`, ať je stav na začátku rozsahu ustálený). */
  warmup: number;
  floors: IslandSplitFloor[];
  /** Výkon měniče (W, `mean`). */
  inverter?: StatRow[];
  /** Historie entity přepínače okruhů ([ms, stav], seřazené); má přednost před odhadem. */
  states?: Array<[number, string]>;
  dayKeyOf: (t: number) => string;
}

export interface IslandSplitResult {
  /** Patro → den → podíl energie okruhu FVE ze sítě (0–1); null = patro se nedělí. */
  share: Array<Map<string, number> | null>;
  /** Počet hodin rozsahu, kdy okruhy (aspoň zčásti) jely ze sítě. */
  gridHours: number;
}

interface Acc {
  e: number;
  ms: number;
}

/** Řádky → součet energie (W·ms) a pokrytý čas po hodinách od `origin`. */
function bucketize(rows: StatRow[] | undefined, origin: number): Map<number, Acc> {
  const out = new Map<number, Acc>();
  for (const r of rows ?? []) {
    if (r.mean == null || r.end <= r.start || r.start < origin) continue;
    const b = Math.floor((r.start - origin) / HOUR_MS);
    const a = out.get(b) ?? { e: 0, ms: 0 };
    a.e += Math.max(0, r.mean) * (r.end - r.start);
    a.ms += r.end - r.start;
    out.set(b, a);
  }
  return out;
}

const avgW = (a: Acc | undefined): number | null => (a && a.ms > 0 ? a.e / a.ms : null);

/** Podíl času v [from, to), kdy stav entity znamenal síť; null = žádný rozpoznaný stav. */
export function stateGridFraction(states: Array<[number, string]>, from: number, to: number): number | null {
  let grid = 0;
  let known = 0;
  for (let i = 0; i < states.length; i++) {
    const s = Math.max(states[i][0], from);
    const e = Math.min(states[i + 1]?.[0] ?? Infinity, to);
    if (e <= s) continue;
    const src = floorSourceFromState(states[i][1]);
    if (!src) continue;
    known += e - s;
    if (src === 'grid') grid += e - s;
  }
  return known > 0 ? grid / known : null;
}

/** Podíl ze sítě po hodinách (index od `origin`) a po dnech pro každé přepínatelné patro. */
export function splitIslandByDay(inp: IslandSplitInput): IslandSplitResult {
  const origin = Math.floor(inp.warmup / HOUR_MS) * HOUR_MS;
  const n = Math.max(0, Math.ceil((inp.end - origin) / HOUR_MS));
  const floorBuckets = inp.floors.map((f) => bucketize(f.rows, origin));
  const invBuckets = bucketize(inp.inverter, origin);

  // Podíl ze sítě v každé hodině.
  const frac: number[] = new Array(n).fill(0);
  let src: FloorSource = 'fve';
  for (let b = 0; b < n; b++) {
    let switchableW = 0;
    let fixedW = 0;
    let anySwitchable = false;
    inp.floors.forEach((f, i) => {
      const w = avgW(floorBuckets[i].get(b));
      if (w == null) return;
      if (f.switchable) {
        switchableW += w;
        anySwitchable = true;
      } else fixedW += w;
    });
    const invW = avgW(invBuckets.get(b));
    // Nepřepínatelná patra jedou z měniče vždy → odečíst je od jeho výkonu.
    const hint = anySwitchable && invW != null ? floorSourceHint(switchableW, invW - fixedW) : null;
    src = hint ?? src;
    const t = origin + b * HOUR_MS;
    const fromEntity = inp.states ? stateGridFraction(inp.states, t, t + HOUR_MS) : null;
    frac[b] = fromEntity ?? (src === 'grid' ? 1 : 0);
  }

  // Záloha pro patro bez řádků výkonu: podíl času ze sítě za den.
  const timeGrid = new Map<string, number>();
  const timeN = new Map<string, number>();
  let gridHours = 0;
  for (let b = 0; b < n; b++) {
    const t = origin + b * HOUR_MS;
    if (t + HOUR_MS <= inp.start || t >= inp.end) continue;
    const k = inp.dayKeyOf(Math.max(t, inp.start));
    timeGrid.set(k, (timeGrid.get(k) ?? 0) + frac[b]);
    timeN.set(k, (timeN.get(k) ?? 0) + 1);
    if (frac[b] > 0) gridHours++;
  }

  const share = inp.floors.map((f) => {
    if (!f.switchable) return null;
    const total = new Map<string, number>();
    const grid = new Map<string, number>();
    for (const r of f.rows ?? []) {
      if (r.mean == null || r.start < inp.start || r.start >= inp.end || r.start < origin) continue;
      const kwh = (Math.max(0, r.mean) * (r.end - r.start)) / HOUR_MS / 1000;
      const k = inp.dayKeyOf(r.start);
      const b = Math.floor((r.start - origin) / HOUR_MS);
      total.set(k, (total.get(k) ?? 0) + kwh);
      grid.set(k, (grid.get(k) ?? 0) + kwh * (frac[b] ?? 0));
    }
    const out = new Map<string, number>();
    for (const [k, cnt] of timeN) {
      const t = total.get(k) ?? 0;
      out.set(k, t > 1e-6 ? (grid.get(k) ?? 0) / t : (timeGrid.get(k) ?? 0) / cnt);
    }
    return out;
  });
  return { share, gridHours };
}
