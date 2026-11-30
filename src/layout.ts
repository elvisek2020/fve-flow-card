export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  width: number;
  height: number;
  pv: Rect;
  mppt: Rect;
  battery: Rect;
  inverter: Rect;
  solcast: Rect;
  grid: Rect;
  floors: Rect[];
  /** Tlačítko ZPĚT pod měničem — jen když je v configu zapnuté. */
  backButton?: Rect;
  /** Tlačítko Analýza pod měničem (nad ZPĚT) — default zapnuté. */
  analysisButton?: Rect;
  /** Tlačítko Prognóza nad Analýzou — když je nastavená včerejší spotřeba. */
  forecastButton?: Rect;
  /** Blok „Nabíjení ze sítě“ (integrace Hybrid Energy) — pod baterií. */
  chargeBlock?: Rect;
  paths: {
    pvMppt: string;
    mpptInv: string;
    batInv: string;
    /** Přerušovaná spojnice FVE panely ↔ Solcast predikce (bez animace). */
    pvSolcast: string;
    /** Síť domu → AC IN měniče (nabíjení ze sítě); prázdné = nekreslí se (mobil). */
    gridAcIn: string;
    islandTaps: string[];
    /** Okruhy FVE pater napájené ze sítě: z levého boku sítě po stejném trunku (místo z měniče). */
    islandTapsGrid: string[];
    /**
     * Část pater ze sítě a část z měniče (`island_switchable: false`): každý zdroj
     * má vlastní svislou dráhu, aby se linky nepřekrývaly.
     */
    islandTapsMixed: { inverter: string[]; grid: string[] };
    gridTaps: string[];
  };
}

export interface LayoutOptions {
  /** Rezervovat místo pro tlačítko ZPĚT pod měničem. */
  backButton?: boolean;
  /** Rezervovat místo pro tlačítko Analýza (nad ZPĚT). */
  analysisButton?: boolean;
  /** Rezervovat místo pro tlačítko Prognóza (nad Analýzou). */
  forecastButton?: boolean;
  /** Rezervovat místo pro blok „Nabíjení ze sítě“ pod baterií. */
  chargeBlock?: boolean;
  /**
   * Počet doplňkových řádků měniče (kritické zátěže, AC IN) nad tlačítkem
   * chlazení — o každý se měnič prodlouží, ať se text tlačítka nedotýká.
   */
  inverterExtraRows?: number;
}

/** Výška měniče + místo pro doplňkové řádky nad tlačítkem chlazení. */
const inverterH = (opts: LayoutOptions): number => 260 + 24 * (opts.inverterExtraRows ?? 0);

/** Výška bloku „Nabíjení ze sítě“. */
const CHARGE_BLOCK_H = 252;
/** O kolik je měnič vyšší v rovnoměrně rozloženém středním sloupci (s blokem nabíjení). */
const INVERTER_EVEN_EXTRA_H = 30;

// Rozměry v SVG jednotkách — při typickém škálování panel view (~0.78)
// odpovídají cca 70 CSS px výšky a 50 CSS px mezery na obrazovce.
const BACK_BTN_H = 90;
// Mezera mezi měničem a prvním tlačítkem pod ním (Analýza nebo ZPĚT).
const BUTTONS_GAP_DESKTOP = 64;
const ANALYSIS_BTN_H = 72;
// Minimální mezera mezi ZPĚT a Analýzou pod ním.
const BTN_STACK_GAP = 20;

// Širší box kvůli rozdělení na FVE zónu (vlevo) a grid zónu (vpravo).
const FLOOR_W = 380;
// Patro má jen jeden řádek chipů (FVE + grid fáze vedle sebe).
const FLOOR_H = 170;
// Grid je o něco vyšší než patro (řádek energie nad chipy), ale užší než
// dřívějších 210 — název sedí u ikony, ne na samostatném řádku.
const GRID_H = 185;
const FLOOR_GAP = 30;
// Stejná mezera mezi AC-IN a prvním patrem jako mezi jednotlivými patry.
const FLOORS_TOP = 40 + GRID_H + FLOOR_GAP;
// Oba svislé trunky (FVE vlevo, grid vpravo) drží od boxů pater stejný odstup.
const TRUNK_GAP = 40;
const GRID_TRUNK_X = 1388;
const FLOOR_X = GRID_TRUNK_X - TRUNK_GAP - FLOOR_W;
const ISLAND_TRUNK_X = FLOOR_X - TRUNK_GAP;
/** Dráha okruhů FVE ze sítě ve smíšeném stavu: v půli mezi ostrovním trunkem a patry. */
const ISLAND_GRID_LANE_X = FLOOR_X - TRUNK_GAP / 2;

/**
 * Spočítá souřadnice uzlů a SVG cesty propojení pro daný počet pater.
 * Pevný viewBox → responzivní škálování celé scény.
 */
export function computeLayout(floorCount: number, opts: LayoutOptions = {}): Layout {
  const n = Math.max(1, floorCount);

  const pv: Rect = { x: 50, y: 40, w: 300, h: 190 };
  const mppt: Rect = { x: 50, y: 280, w: 300, h: 150 };
  // Výška = poslední řádek („Do nabití“, y+282) + pruh energie v kWh pod ním.
  const battery: Rect = { x: 50, y: 480, w: 300, h: 340 };
  // Střední sloupec (měnič + Solcast) vycentrovaný mezi pravou hranu
  // levého sloupce a levou hranu boxů pater — stejná mezera vlevo i vpravo.
  const LEFT_EDGE = 350;
  const MID_W = 280;
  const MID_X = Math.round((LEFT_EDGE + FLOOR_X - MID_W) / 2);
  // Predikce sedí nahoře vedle FVE panelů, pod ní měnič a tlačítka.
  const solcast: Rect = { x: MID_X, y: 40, w: MID_W, h: 190 };
  const grid: Rect = { x: FLOOR_X, y: 40, w: FLOOR_W, h: GRID_H };

  const floors: Rect[] = [];
  for (let i = 0; i < n; i++) {
    floors.push({
      x: FLOOR_X,
      y: FLOORS_TOP + i * (FLOOR_H + FLOOR_GAP),
      w: FLOOR_W,
      h: FLOOR_H,
    });
  }
  const floorsBottom = floors[floors.length - 1].y + FLOOR_H;
  const chargeBlock: Rect | undefined = opts.chargeBlock
    ? { x: battery.x, y: battery.y + battery.h + 30, w: battery.w, h: CHARGE_BLOCK_H }
    : undefined;
  // Prognóza + Analýza tvoří skupinu (Prognóza nahoře).
  const stack = [opts.forecastButton, opts.analysisButton].filter(Boolean).length;
  const stackH = stack * ANALYSIS_BTN_H + Math.max(0, stack - 1) * BTN_STACK_GAP;
  // S blokem nabíjení se střední sloupec (měnič, ZPĚT, skupina tlačítek)
  // rozloží rovnoměrně mezi spodek Solcastu a spodek bloku nabíjení: stejné
  // mezery, skupina lícuje spodní hranou s blokem, měnič je o kus vyšší.
  // Bez bloku měnič končí na y 620 (doplňkové řádky ho prodlužují nahoru),
  // ZPĚT hned pod ním a skupina lícuje s posledním patrem.
  const evenColumn = !!chargeBlock && stack > 0;
  const invH = inverterH(opts) + (evenColumn ? INVERTER_EVEN_EXTRA_H : 0);
  let gap = BUTTONS_GAP_DESKTOP;
  let invY = 620 - invH;
  let stackBottom = floorsBottom;
  if (chargeBlock && evenColumn) {
    const top = solcast.y + solcast.h;
    stackBottom = chargeBlock.y + chargeBlock.h;
    const items = opts.backButton ? 3 : 2;
    const content = invH + (opts.backButton ? BACK_BTN_H : 0) + stackH;
    gap = Math.max(BTN_STACK_GAP, Math.floor((stackBottom - top - content) / items));
    invY = top + gap;
  }
  const inverter: Rect = { x: MID_X, y: invY, w: MID_W, h: invH };
  const btnTop = inverter.y + inverter.h + gap;
  const backButton: Rect | undefined = opts.backButton
    ? { x: inverter.x, y: btnTop, w: inverter.w, h: BACK_BTN_H }
    : undefined;
  // Skupina spodní hranou lícuje se stackBottom, vždy aspoň pod ZPĚT.
  const stackMinY = backButton ? backButton.y + backButton.h + (evenColumn ? gap : BTN_STACK_GAP) : btnTop;
  let stackY = Math.max(stackMinY, stackBottom - stackH);
  // ZPĚT přesně uprostřed mezi měničem a skupinou (stejná mezera nad i pod),
  // ale nikdy blíž k měniči než výchozí mezera.
  if (backButton && stack > 0) {
    backButton.y = Math.max(btnTop, (inverter.y + inverter.h + stackY - BACK_BTN_H) / 2);
  }
  const forecastButton: Rect | undefined = opts.forecastButton
    ? { x: inverter.x, y: stackY, w: inverter.w, h: ANALYSIS_BTN_H }
    : undefined;
  if (forecastButton) stackY += ANALYSIS_BTN_H + BTN_STACK_GAP;
  const analysisButton: Rect | undefined = opts.analysisButton
    ? { x: inverter.x, y: stackY, w: inverter.w, h: ANALYSIS_BTN_H }
    : undefined;
  const buttonsBottom = Math.max(
    chargeBlock ? chargeBlock.y + chargeBlock.h : 0,
    analysisButton ? analysisButton.y + analysisButton.h : 0,
    forecastButton ? forecastButton.y + forecastButton.h : 0,
    backButton ? backButton.y + backButton.h : 0,
  );

  const pvCx = pv.x + pv.w / 2;
  const mpptMidY = mppt.y + mppt.h / 2;
  // Levý bok měniče má tři oddělené vstupy shora dolů: MPPT (u nadpisu),
  // baterie (uprostřed), AC IN z bloku nabíjení (dole, zrcadlově k MPPT).
  const invDcY = inverter.y + 50; // port DC-in z MPPT
  const invBatY = inverter.y + inverter.h / 2; // port baterie
  const invAcInY = inverter.y + inverter.h - 50; // port AC IN (nabíjení ze sítě)
  const invOutY = inverter.y + inverter.h / 2; // port AC-out (ostrovní sběrnice)
  // Výstup baterie v horní třetině boxu — spojka tak nevede přes celou
  // výšku mezery a nekříží svislici nabíjení ze sítě.
  const batPortY = battery.y + 75;
  const gridPortY = grid.y + grid.h / 2;
  // Dvě svislé dráhy v mezeře mezi levým sloupcem a měničem (třetiny mezery):
  // levá pro MPPT a baterii (svislé úseky se výškově nepřekrývají), pravá
  // jen pro nabíjení ze sítě. Žádné dvě svislice tak neleží přes sebe.
  const laneGap = inverter.x - LEFT_EDGE;
  const leftLaneX = Math.round(LEFT_EDGE + laneGap / 3);
  const rightLaneX = Math.round(LEFT_EDGE + (2 * laneGap) / 3);

  const paths = {
    pvMppt: `M ${pvCx} ${pv.y + pv.h} L ${pvCx} ${mppt.y}`,
    pvSolcast: `M ${pv.x + pv.w} ${pv.y + pv.h / 2} H ${solcast.x}`,
    mpptInv: `M ${mppt.x + mppt.w} ${mpptMidY} H ${leftLaneX} V ${invDcY} H ${inverter.x}`,
    batInv: `M ${battery.x + battery.w} ${batPortY} H ${leftLaneX} V ${invBatY} H ${inverter.x}`,
    // Nabíjení ze sítě → AC IN: z pravého boku bloku nabíjení pravou
    // dráhou nahoru do levého boku měniče pod vstupem baterie.
    // Bez bloku (integrace není) z levého boku sítě mezi sloupci dolů
    // a shora do měniče (pod boxem Solcastu, mimo ostrovní trunk vpravo).
    gridAcIn: (() => {
      if (chargeBlock) {
        return `M ${chargeBlock.x + chargeBlock.w} ${chargeBlock.y + 60} H ${rightLaneX} V ${invAcInY} H ${inverter.x}`;
      }
      const bendX = Math.round((inverter.x + inverter.w + FLOOR_X) / 2) - 20;
      const midY = Math.round((solcast.y + solcast.h + inverter.y) / 2);
      return `M ${grid.x} ${grid.y + grid.h * 0.75} H ${bendX} V ${midY} H ${inverter.x + inverter.w - 50} V ${inverter.y}`;
    })(),
    islandTaps: floors.map((f) => {
      const fy = f.y + f.h / 2;
      return `M ${inverter.x + inverter.w} ${invOutY} H ${ISLAND_TRUNK_X} V ${fy} H ${f.x}`;
    }),
    // Spodní část levého boku sítě: pod spojkou síť → AC IN (bez bloku nabíjení
    // vede na 3/4 výšky), takže se s ní trunk nekříží.
    islandTapsGrid: floors.map((f) => {
      const fy = f.y + f.h / 2;
      return `M ${grid.x} ${grid.y + grid.h - 30} H ${ISLAND_TRUNK_X} V ${fy} H ${f.x}`;
    }),
    // Smíšený stav: měnič zůstává na ostrovním trunku, síť vede vnitřní dráhou
    // mezi trunkem a patry (přichází zprava, takže vodorovné úseky měniče nekříží).
    islandTapsMixed: {
      inverter: floors.map((f) => {
        const fy = f.y + f.h / 2;
        return `M ${inverter.x + inverter.w} ${invOutY} H ${ISLAND_TRUNK_X} V ${fy} H ${f.x}`;
      }),
      grid: floors.map((f) => {
        const fy = f.y + f.h / 2;
        return `M ${grid.x} ${grid.y + grid.h - 30} H ${ISLAND_GRID_LANE_X} V ${fy} H ${f.x}`;
      }),
    },
    gridTaps: floors.map((f) => {
      const fy = f.y + f.h / 2;
      return `M ${grid.x + grid.w} ${gridPortY} H ${GRID_TRUNK_X} V ${fy} H ${f.x + f.w}`;
    }),
  };

  return {
    width: 1440,
    height: Math.max(820, floorsBottom + 40, buttonsBottom + 40, battery.y + battery.h + 40),
    pv,
    mppt,
    battery,
    inverter,
    solcast,
    grid,
    floors,
    backButton,
    analysisButton,
    forecastButton,
    chargeBlock,
    paths,
  };
}

// Mobilní (úzký) layout — jeden sloupec, uzly pod sebou. Šířka boxu i výšky
// jednotlivých uzlů kopírují desktop verzi (stejný obsah = stejná potřebná
// výška), jen jsou poskládané svisle místo do širokého schématu.
const MOBILE_WIDTH = 520;
const MOBILE_NODE_W = 480;
const MOBILE_X = (MOBILE_WIDTH - MOBILE_NODE_W) / 2;
const MOBILE_GAP = 26;
// Trunky pro toky do pater vedou v okrajích mimo box, aby nekřížily obsah:
// ostrovní (FVE) vlevo, gridový vpravo — patra tak zachovají stejné
// rozložení zón (FVE vlevo / grid vpravo) jako v širokém layoutu.
const MOBILE_ISLAND_TRUNK_X = MOBILE_X - 10;
// Smíšený stav (část okruhů FVE ze sítě, část z měniče): dvě dráhy v levém okraji.
const MOBILE_MIXED_INVERTER_X = MOBILE_X - 15;
const MOBILE_MIXED_GRID_X = MOBILE_X - 5;
const MOBILE_GRID_TRUNK_X = MOBILE_X + MOBILE_NODE_W + 10;

/**
 * Vertikální layout pro úzké obrazovky (< 640 px). Pořadí shora:
 * FVE → Solcast → MPPT → Baterie → Měnič → (ZPĚT → Prognóza → Analýza) → Síť (AC-IN) → patra.
 * Toky mezi uzly, které nejsou v pořadí bezprostředně za sebou
 * (FVE→MPPT přeskakuje Solcast, MPPT→Měnič přeskakuje Baterii), obchází
 * mezilehlý box krátkou odbočkou k pravému okraji scény.
 */
export function computeMobileLayout(floorCount: number, opts: LayoutOptions = {}): Layout {
  const n = Math.max(1, floorCount);
  const x = MOBILE_X;
  const w = MOBILE_NODE_W;
  let y = 40;

  const pv: Rect = { x, y, w, h: 190 };
  y += pv.h + MOBILE_GAP;
  const solcast: Rect = { x, y, w, h: 190 };
  y += solcast.h + MOBILE_GAP;
  const mppt: Rect = { x, y, w, h: 150 };
  y += mppt.h + MOBILE_GAP;
  const battery: Rect = { x, y, w, h: 340 };
  y += battery.h + MOBILE_GAP;
  const inverter: Rect = { x, y, w, h: inverterH(opts) };
  y += inverter.h + MOBILE_GAP;
  const backButton: Rect | undefined = opts.backButton
    ? { x, y, w, h: BACK_BTN_H }
    : undefined;
  if (backButton) y += backButton.h + MOBILE_GAP;
  const forecastButton: Rect | undefined = opts.forecastButton
    ? { x, y, w, h: ANALYSIS_BTN_H }
    : undefined;
  if (forecastButton) y += forecastButton.h + MOBILE_GAP;
  const analysisButton: Rect | undefined = opts.analysisButton
    ? { x, y, w, h: ANALYSIS_BTN_H }
    : undefined;
  if (analysisButton) y += analysisButton.h + MOBILE_GAP;
  // Mobil: pod tlačítky (pod baterií by ho křížila spojka baterie → měnič).
  const chargeBlock: Rect | undefined = opts.chargeBlock ? { x, y, w, h: CHARGE_BLOCK_H } : undefined;
  if (chargeBlock) y += chargeBlock.h + MOBILE_GAP;
  const grid: Rect = { x, y, w, h: 185 };
  y += grid.h + MOBILE_GAP;

  const floorTop = y;
  const floorH = 170;
  const floors: Rect[] = [];
  for (let i = 0; i < n; i++) {
    floors.push({ x, y: floorTop + i * (floorH + MOBILE_GAP), w, h: floorH });
  }
  const floorsBottom = floors[floors.length - 1].y + floorH;

  // FVE ↔ Solcast jsou v pořadí hned za sebou — krátká svislá spojka.
  const pvSolcast = `M ${pv.x + pv.w / 2} ${pv.y + pv.h} L ${solcast.x + solcast.w / 2} ${solcast.y}`;

  // FVE → MPPT obchází box Solcastu odbočkou k pravému okraji.
  const pvOutY = pv.y + pv.h * 0.65;
  const mpptInY = mppt.y + mppt.h * 0.35;
  const pvMppt = `M ${pv.x + pv.w} ${pvOutY} H ${MOBILE_GRID_TRUNK_X} V ${mpptInY} H ${mppt.x + mppt.w}`;

  // MPPT → Měnič obchází box Baterie stejnou odbočkou.
  const mpptOutY = mppt.y + mppt.h * 0.65;
  const invInY = inverter.y + inverter.h * 0.3;
  const mpptInv = `M ${mppt.x + mppt.w} ${mpptOutY} H ${MOBILE_GRID_TRUNK_X} V ${invInY} H ${inverter.x + inverter.w}`;

  // Baterie ↔ Měnič jsou přímí sousedi — přímá svislá spojka.
  const batInv = `M ${battery.x + battery.w / 2} ${battery.y + battery.h} L ${inverter.x + inverter.w / 2} ${inverter.y}`;

  // Nabíjení ze sítě (bez bloku síť) → AC IN měniče: pravým okrajem nahoru
  // (mezi měničem a blokem je volný) do pravého boku měniče pod vstupem z MPPT.
  const acInSrc = chargeBlock ?? grid;
  const gridAcIn = `M ${acInSrc.x + acInSrc.w} ${acInSrc.y + 30} H ${MOBILE_GRID_TRUNK_X} V ${inverter.y + inverter.h * 0.7} H ${inverter.x + inverter.w}`;

  const invPortY = inverter.y + inverter.h - 24;
  const gridPortY = grid.y + grid.h / 2;

  const islandTaps = floors.map((f) => {
    const fy = f.y + f.h / 2;
    return `M ${inverter.x} ${invPortY} H ${MOBILE_ISLAND_TRUNK_X} V ${fy} H ${f.x}`;
  });
  const gridTaps = floors.map((f) => {
    const fy = f.y + f.h / 2;
    return `M ${grid.x + grid.w} ${gridPortY} H ${MOBILE_GRID_TRUNK_X} V ${fy} H ${f.x + f.w}`;
  });
  const islandTapsGrid = floors.map((f) => {
    const fy = f.y + f.h / 2;
    return `M ${grid.x} ${grid.y + grid.h - 30} H ${MOBILE_ISLAND_TRUNK_X} V ${fy} H ${f.x}`;
  });
  const islandTapsMixed = {
    inverter: floors.map((f) => {
      const fy = f.y + f.h / 2;
      return `M ${inverter.x} ${invPortY} H ${MOBILE_MIXED_INVERTER_X} V ${fy} H ${f.x}`;
    }),
    grid: floors.map((f) => {
      const fy = f.y + f.h / 2;
      return `M ${grid.x} ${grid.y + grid.h - 30} H ${MOBILE_MIXED_GRID_X} V ${fy} H ${f.x}`;
    }),
  };

  return {
    width: MOBILE_WIDTH,
    height: Math.max(600, floorsBottom + 40),
    pv,
    mppt,
    battery,
    inverter,
    solcast,
    grid,
    floors,
    backButton,
    analysisButton,
    forecastButton,
    chargeBlock,
    paths: { pvMppt, mpptInv, batInv, pvSolcast, gridAcIn, islandTaps, islandTapsGrid, islandTapsMixed, gridTaps },
  };
}
