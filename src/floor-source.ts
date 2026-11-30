/**
 * Odkud jedou okruhy FVE pater (`island_power`): z měniče, nebo ze sítě
 * (okruhy ručně přepnuté na síť, např. když jsou panely pod sněhem).
 * Čistá logika bez Lit / DOM.
 */

export type FloorSource = 'fve' | 'grid';

/** Stav odhadu: platný zdroj a kandidát na změnu, který musí vydržet. */
export interface FloorSourceState {
  source: FloorSource;
  candidate: FloorSource | null;
  since: number;
}

/** Jak dlouho musí nový odhad vydržet, než se zdroj přepne (ms). */
export const FLOOR_SOURCE_HOLD_MS = 90_000;
/** Pod tímto výkonem pater i měniče se nerozhoduje (šum, vlastní spotřeba měniče). */
const SMALL_W = 150;

/**
 * Okamžitý odhad z výkonů. Z měniče jdou patra jen s menším výkonem, než měnič
 * dává (měnič napájí ještě něco navíc: 0,6–0,95 × výkon měniče); ze sítě mají
 * patra několikanásobek (měnič jen vlastní spotřeba). Mezi prahy je pásmo
 * hystereze a null = drží se poslední stav.
 */
export function floorSourceHint(floorsW: number, inverterW: number): FloorSource | null {
  const floors = Math.max(0, floorsW);
  const inverter = Math.max(0, inverterW);
  if (floors < SMALL_W && inverter < SMALL_W) return null;
  if (floors >= SMALL_W && floors > inverter * 1.3 + 100) return 'grid';
  if (floors < inverter * 1.1 + 50) return 'fve';
  return null;
}

/** Další stav odhadu: změna platí, až ji odhad drží `FLOOR_SOURCE_HOLD_MS`. */
export function stepFloorSource(state: FloorSourceState | null, hint: FloorSource | null, now: number): FloorSourceState {
  if (!state) return { source: hint ?? 'fve', candidate: null, since: now };
  if (hint == null || hint === state.source) return { ...state, candidate: null };
  if (state.candidate !== hint) return { ...state, candidate: hint, since: now };
  if (now - state.since >= FLOOR_SOURCE_HOLD_MS) return { source: hint, candidate: null, since: now };
  return state;
}

/** Stav entity přepínače okruhů → zdroj (null = nerozpoznaný stav, rozhodne odhad). */
export function floorSourceFromState(state: string | undefined): FloorSource | null {
  const s = (state ?? '').trim().toLowerCase();
  if (['on', 'grid', 'síť', 'sit', 'true', '1'].includes(s)) return 'grid';
  if (['off', 'fve', 'island', 'ostrov', 'false', '0'].includes(s)) return 'fve';
  return null;
}

/** Okruh FVE patra jde přepnout na síť (výchozí ano). */
export function isSwitchable(floor: { island_switchable?: boolean }): boolean {
  return floor.island_switchable !== false;
}
