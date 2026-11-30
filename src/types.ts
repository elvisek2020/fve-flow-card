/** Minimální typy HA objektů, které karta potřebuje (bez závislosti na custom-card-helpers). */
export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
  last_updated?: string;
}

export interface HomeAssistant {
  states: Record<string, HassEntity>;
  language?: string;
  locale?: { language?: string };
  /** HA API — vrátí lokalizovaný stav entity (např. „Vypnuto" místo „off"). */
  formatEntityState?: (stateObj: HassEntity) => string;
  /** HA ≥ 2026.4 — název entity z registru (zařízení, entita, oblast…), jako vestavěné karty. */
  formatEntityName?: (
    stateObj: HassEntity,
    parts: { type: 'device' | 'entity' | 'area' | 'floor' }[],
    options?: { separator?: string },
  ) => string;
  /** HA API — volání služby (např. switch.turn_on). */
  callService?: (
    domain: string,
    service: string,
    serviceData?: Record<string, unknown>,
  ) => Promise<unknown>;
  /** HA API — obecné REST volání (např. history/period pro sparkliny). */
  callApi?: (method: string, path: string) => Promise<unknown>;
  /** HA WebSocket — např. recorder/statistics_during_period. */
  callWS?: <T = unknown>(message: Record<string, unknown>) => Promise<T>;
  /** Registr entit pro frontend (platform + translation_key → najít entity integrace). */
  entities?: Record<string, { entity_id: string; platform?: string; translation_key?: string }>;
}

/** Minimální rozhraní dynamicky vytvořené Lovelace karty. */
export interface LovelaceCard extends HTMLElement {
  hass?: HomeAssistant;
  setConfig?: (config: Record<string, unknown>) => void;
}

/**
 * Barevné prahy uzlu (semafor): pod `yellow_from` červená,
 * od `yellow_from` žlutá, od `green_from` zelená.
 * `severity_invert` obrátí význam (vysoká hodnota = špatná).
 * `bar_max` je rozsah progress baru na spodku uzlu.
 */
export interface SeverityFields {
  yellow_from?: number;
  green_from?: number;
  bar_max?: number;
  severity_invert?: boolean;
}

/** Konfigurace FVE / MPPT sekce. */
export interface PvConfig extends SeverityFields {
  /** Aktuální výkon panelů (W) — povinné. */
  power?: string;
  /** Výnos dnes (kWh). */
  energy_today?: string;
  /** Celkový výnos (kWh). */
  energy_total?: string;
  /** Maximální výkon dnes (W). */
  max_power_today?: string;
  /** Napětí FV sběrnice (V). */
  voltage?: string;
  /** Nabíjecí proud DC (A). */
  current?: string;
  /** Provozní režim MPPT. */
  mppt_state?: string;
  /** Spínač MPPT (switch.*) — zobrazí ovládací tlačítko s potvrzením. */
  mppt_switch?: string;
  /** Zobrazovaný název panelu FVE, default "FVE panely". */
  name?: string;
  /** Zobrazovaný název MPPT regulátoru, default "MPPT regulátor". */
  mppt_name?: string;
}

/** Konfigurace baterie. Prahy default: žlutá od 15 %, zelená od 40 %. */
export interface BatteryConfig extends SeverityFields {
  /** SoC (%) — povinné pro zobrazení baterie. */
  soc?: string;
  /** Výkon baterie (W), kladný = nabíjení (Victron konvence). */
  power?: string;
  voltage?: string;
  current?: string;
  temperature?: string;
  /** Zdraví SoH (%). */
  soh?: string;
  /** Odhadovaná výdrž. */
  runtime?: string;
  /** Doba do plného nabití. */
  time_to_full?: string;
  /** Počet nabíjecích cyklů. */
  cycles?: string;
  /** Instalovaná kapacita (kWh / Ah). */
  capacity?: string;
  /** Jmenovité napětí pro přepočet kapacity z Ah na kWh. Default 48 V. */
  nominal_voltage?: number;
  /** Obrátit znaménko výkonu (kladný = vybíjení). */
  invert?: boolean;
  /** Zobrazovaný název, default "Baterie Pylontech". */
  name?: string;
  /**
   * Práh výkonu (W), od kterého se bere jako „nabíjí" — u mini karty
   * ovlivňuje zobrazení řádku „Do plného nabití". Default 25 W.
   */
  charge_threshold_w?: number;
}

/**
 * AC IN Victronu — vstup ze sítě domu do měniče (nabíjení baterie ze sítě
 * a průchod do zátěže). Není to hlavní přípojka domu (`grid`).
 */
export interface AcInConfig {
  /** Příkon ze sítě na AC IN (W). */
  power?: string;
  /** Aktivní vstupní zdroj GX (`grid` / `not_connected`). */
  active_input?: string;
  /** Stav měniče (bulk / absorption / float / passthrough …). */
  state?: string;
  /**
   * Výkon měniče se znaménkem (W, + = nabíjí). U Victronu je to AC strana
   * (příkon − výstup), ne energie do baterie.
   */
  dc_power?: string;
  /** DC proud MultiPlusu (A, + = do baterie) — s `dc_voltage` dává energii skutečně uloženou do baterie. */
  dc_current?: string;
  /** DC napětí MultiPlusu (V). */
  dc_voltage?: string;
  /** Energie síť → nabíječ (kWh, total_increasing). */
  energy_to_charger?: string;
  /** Energie síť → AC OUT, průchod (kWh, total_increasing). */
  energy_passthrough?: string;
  /**
   * Patro (název), přes jehož měření sítě je AC IN napájený — jeho odběr se od
   * patra odečte a ukáže zvlášť jako nabíjení ze sítě. Bez něj se odečte z Neměřeno.
   */
  floor?: string;
  /** Fáze toho patra (`a` / `b` / `c`), od které se AC IN odečte ve scéně. */
  phase?: 'a' | 'b' | 'c';
}

/** Konfigurace měniče (ostrovní strana). */
export interface InverterConfig extends SeverityFields {
  /** Výstupní výkon měniče (W). */
  power?: string;
  /** Stav měniče (text). */
  state?: string;
  /** Celková ostrovní spotřeba — kritické zátěže (W). */
  load_power?: string;
  /** Výstupní napětí AC (V). */
  voltage?: string;
  /** Výstupní proud AC (A). */
  current?: string;
  /** Dnešní spotřeba domu (kWh) — řádek „Energie dnes" u měniče. */
  energy_today?: string;
  /**
   * Včerejší spotřeba domu (kWh) — vstup do prognózy výdrže baterie
   * (ideálně Utility Meter `last_period`).
   */
  energy_yesterday?: string;
  /** Počet dní v provozu — informační řádek. */
  days_in_service?: string;
  /** Spínač externího chlazení (switch.*) — zobrazí ovládací tlačítko. */
  fan_switch?: string;
  /** Zobrazovaný název, default "MultiPlus-II". */
  name?: string;
}

/** Konfigurace gridu (AC-IN). Pro spotřebu se hodí `severity_invert: true`. */
export interface GridConfig extends SeverityFields {
  /** Celkový příkon ze sítě (W). */
  power?: string;
  phase_a?: string;
  phase_b?: string;
  phase_c?: string;
  /** Celková energie ze sítě (kWh). */
  energy_total?: string;
  /** Denní energie ze sítě (kWh). */
  energy_today?: string;
  /** Zobrazovaný název, default "Síť ČEZ". */
  name?: string;
}

/** Konfigurace Solcast predikce. Prahy se počítají z `power_now`. */
export interface SolcastConfig extends SeverityFields {
  /** Predikovaný výkon teď (W). */
  power_now?: string;
  /** Zbývající dnešní predikce (kWh). */
  remaining_today?: string;
  /** Dnešní celková predikce (kWh). */
  total_today?: string;
  /** Zítřejší celková predikce (kWh). */
  total_tomorrow?: string;
  /** Predikce den +2 (kWh) — Solcast Forecast Day 3. */
  total_day3?: string;
  /** Predikce den +3 (kWh) — Solcast Forecast Day 4. */
  total_day4?: string;
  /** Predikce den +4 (kWh) — Solcast Forecast Day 5. */
  total_day5?: string;
  /** Predikce den +5 (kWh) — Solcast Forecast Day 6. */
  total_day6?: string;
  /** Predikce den +6 (kWh) — Solcast Forecast Day 7. */
  total_day7?: string;
}

/**
 * Prognóza výdrže baterie (modal u baterie).
 * Spotřeba domu je u měniče (`energy_yesterday` / `energy_today`).
 * `daily_load_entity` je legacy alias pro včerejší spotřebu.
 */
export interface ForecastConfig {
  /**
   * @deprecated Použij `inverter.energy_yesterday`. Stále se bere jako fallback.
   */
  daily_load_entity?: string;
  /** Minimální SoC (%), pod které se hlásí riziko. Default 10. */
  min_soc_pct?: number;
}

/**
 * Konfigurace jednoho patra. Patro je uzel se dvěma vstupy:
 * grid větev a FVE/fotovoltaická větev.
 * Fáze grid větve mají volitelné vlastní názvy + ikony (pračka, sušička, sporák...).
 */
export interface FloorConfig {
  name?: string;
  /** Celkový výkon patra ze sítě (W); pokud chybí, sečtou se fáze. */
  grid_power?: string;
  /** Energie patra ze sítě (kWh). */
  grid_energy?: string;
  /** Výkon patra z FVE (W). */
  island_power?: string;
  /** Energie patra z FVE (kWh). */
  island_energy?: string;
  /** Vlastní název FVE chipu na patře (default „FVE"). */
  island_name?: string;
  /**
   * Okruh FVE patra jde přepnout na síť (default true). false = okruh jede vždy
   * z měniče a nepočítá se do automatického odhadu (`options.floors_source`).
   */
  island_switchable?: boolean;
  phase_a_entity?: string;
  phase_a_name?: string;
  phase_a_icon?: string;
  /** Zobrazit L1 i bez vyplněné entity (neaktivní chip). */
  phase_a_show?: boolean;
  phase_b_entity?: string;
  phase_b_name?: string;
  phase_b_icon?: string;
  /** Zobrazit L2 i bez vyplněné entity (neaktivní chip). */
  phase_b_show?: boolean;
  phase_c_entity?: string;
  phase_c_name?: string;
  phase_c_icon?: string;
  /** Zobrazit L3 i bez vyplněné entity (neaktivní chip). */
  phase_c_show?: boolean;
}

/** Ladění chování toků a animací. */
export interface OptionsConfig {
  /** Výkon (W), při kterém animace běží plnou rychlostí. */
  max_flow_w?: number;
  /** Pod tímto výkonem (W) je linka „mrtvá" — šedá bez animace. */
  deadband_w?: number;
  /** Počet světelných teček na lince. */
  dots?: number;
  /** Nejrychlejší oběh tečky (s). */
  min_duration?: number;
  /** Nejpomalejší oběh tečky (s). */
  max_duration?: number;
  /** Vypnout animace úplně. */
  animation?: boolean;
  /** Mini trendové křivky (poslední hodina) v rozích uzlů FVE/baterie/měnič/síť. Default zapnuto. */
  sparklines?: boolean;
  /**
   * Odkud jedou okruhy FVE pater (`island_power`): `auto` podle výkonů (default),
   * `fve` vždy z měniče, `grid` vždy ze sítě (okruhy ručně přepnuté na síť).
   */
  floors_source?: 'auto' | 'fve' | 'grid';
  /**
   * Stav přepínače okruhů pater (on / grid / síť = ze sítě, off / fve = z měniče).
   * V režimu `auto` má přednost před odhadem z výkonů.
   */
  floors_source_entity?: string;
}

/**
 * Tlačítko ZPĚT pod měničem — navigace zpět na dashboard.
 * Prázdné `path` = výchozí dashboard (`/`).
 */
export interface BackButtonConfig {
  /** Zobrazit tlačítko pod měničem. Default vypnuto. */
  enabled?: boolean;
  /** Cílová cesta, např. `/lovelace/home`. Prázdné = výchozí dashboard. */
  path?: string;
}

/**
 * Tlačítko Analýza pod měničem (nad ZPĚT) a okno s přehledem energie
 * za Dnes / Včera / 7 / 30 dní. Bere jen entity, které karta už má.
 */
export interface AnalysisConfig {
  /** Zobrazit tlačítko Analýza. Default zapnuto. */
  enabled?: boolean;
  /** SoC (%), od kterého je baterie „plná“ — odhad nevyužité výroby. Default 99. */
  full_soc_pct?: number;
}

export interface FveFlowCardConfig {
  type: string;
  title?: string;
  pv?: PvConfig;
  battery?: BatteryConfig;
  inverter?: InverterConfig;
  ac_in?: AcInConfig;
  grid?: GridConfig;
  solcast?: SolcastConfig;
  forecast?: ForecastConfig;
  floors?: FloorConfig[];
  options?: OptionsConfig;
  back_button?: BackButtonConfig;
  analysis?: AnalysisConfig;
  [key: string]: unknown;
}

/** Jedna fáze patra po rozbalení konfigurace. */
export interface PhaseSpec {
  /** Entita výkonu; chybí u neaktivního placeholder chipu. */
  entity?: string;
  name: string;
  icon: string;
  label: string; // L1/L2/L3
  /** Odečíst od naměřeného výkonu (W) — fáze napájí i AC IN měniče. */
  subtractW?: number;
}

/**
 * Konfigurace kompaktní karty pro hlavní dashboard: baterie jako hlavní
 * ukazatel (gauge + výdrž/doba do nabití) a graf výroby FVE vs. Solcast
 * predikce za dnešek. Klik na kartu naviguje na velký `fve-flow-card`.
 */
export interface FveFlowMiniCardConfig {
  type: string;
  title?: string;
  battery?: BatteryConfig;
  /** Spotřeba z FVE / ostrova (W) — vlevo vedle gauge. */
  fve_load?: string;
  /** Vlastní popisek vlevo (default „FVE"). */
  fve_load_name?: string;
  /** Příkon ze sítě na AC IN měniče (W) — při nabíjení / průchodu se odečte od FVE. */
  ac_in_power?: string;
  /** Spotřeba ze sítě (W) — vpravo vedle gauge. */
  grid_power?: string;
  /** Vlastní popisek vpravo (default „síť"). */
  grid_name?: string;
  /** Aktuální výkon FVE panelů (W) — zobrazí se jako „Realita" a v grafu. */
  pv_power?: string;
  /** Predikovaný výkon Solcast teď (W) — zobrazí se jako „Predikce". */
  solcast_power_now?: string;
  /** Entita s atributem `detailedForecast` — zdroj dnešní křivky predikce v grafu. */
  solcast_total_today?: string;
  /**
   * Minimální aktuální výkon FVE (W), od kterého se zobrazí spodní sekce
   * s Realitou/Predikcí a grafem. Default 50 W.
   */
  chart_min_power_w?: number;
  /** Cesta pro navigaci po kliknutí na kartu, např. `/lovelace/fve-flow`. */
  navigation_path?: string;
  [key: string]: unknown;
}
