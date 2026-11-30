import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { property, state } from 'lit/decorators.js';
import type { FloorConfig, FveFlowCardConfig, HomeAssistant } from './types';
import { findPlanner } from './planner';
import { defineOnce, fireEvent } from './utils';

const ENTITY = { entity: { domain: 'sensor' } };
const SWITCH = { entity: { domain: 'switch' } };
const TEXT = { text: {} };
const ICON = { icon: {} };
const BOOL = { boolean: {} };
const numBox = (min: number, max: number, step = 1) => ({
  number: { min, max, step, mode: 'box' as const },
});

/** Prahy semaforu (W varianty) — červená pod žlutou, zelená od green_from. */
const SEVERITY_W = [
  { name: 'yellow_from', selector: numBox(0, 20000, 50) },
  { name: 'green_from', selector: numBox(0, 20000, 50) },
  { name: 'bar_max', selector: numBox(100, 30000, 100) },
  { name: 'severity_invert', selector: BOOL },
];

/** Prahy semaforu pro baterii (%). */
const SEVERITY_PCT = [
  { name: 'yellow_from', selector: numBox(0, 100, 1), default: 15 },
  { name: 'green_from', selector: numBox(0, 100, 1), default: 40 },
];

/** Schéma hlavního formuláře (vše kromě pater). */
const SCHEMA = [
  { name: 'title', selector: TEXT },
  {
    // FVE panely a MPPT jsou v UI dvě samostatné sekce první úrovně,
    // ale obě mají name: 'pv' — data tak zůstávají plochá v cfg.pv
    // (žádná migrace configu). Vnořený formulář dostává celý objekt pv,
    // takže změna v jedné sekci nepřepíše pole té druhé.
    name: 'pv',
    type: 'expandable',
    title: 'FVE panely',
    icon: 'mdi:solar-power',
    schema: [
      { name: 'power', required: true, selector: ENTITY },
      { name: 'energy_today', selector: ENTITY },
      { name: 'energy_total', selector: ENTITY },
      { name: 'max_power_today', selector: ENTITY },
      { name: 'name', selector: TEXT, custom_label: 'Vlastní název FVE panelů' },
      ...SEVERITY_W,
    ],
  },
  {
    name: 'pv',
    type: 'expandable',
    title: 'MPPT regulátor',
    icon: 'mdi:current-dc',
    schema: [
      { name: 'voltage', selector: ENTITY },
      { name: 'current', selector: ENTITY },
      { name: 'mppt_state', selector: ENTITY },
      { name: 'mppt_switch', selector: SWITCH },
      { name: 'mppt_name', selector: TEXT, custom_label: 'Vlastní název MPPT regulátoru' },
    ],
  },
  {
    name: 'battery',
    type: 'expandable',
    icon: 'mdi:battery-high',
    schema: [
      { name: 'soc', required: true, selector: ENTITY },
      { name: 'power', selector: ENTITY },
      { name: 'voltage', selector: ENTITY },
      { name: 'current', selector: ENTITY },
      { name: 'temperature', selector: ENTITY },
      { name: 'soh', selector: ENTITY },
      { name: 'runtime', selector: ENTITY },
      { name: 'cycles', selector: ENTITY },
      { name: 'time_to_full', selector: ENTITY },
      { name: 'capacity', selector: ENTITY },
      { name: 'nominal_voltage', selector: numBox(12, 60, 0.1), default: 48 },
      { name: 'invert', selector: BOOL },
      { name: 'name', selector: TEXT, custom_label: 'Vlastní název baterie' },
      ...SEVERITY_PCT,
    ],
  },
  {
    name: 'inverter',
    type: 'expandable',
    icon: 'mdi:sine-wave',
    schema: [
      { name: 'power', selector: ENTITY },
      { name: 'state', selector: ENTITY },
      { name: 'voltage', selector: ENTITY },
      { name: 'current', selector: ENTITY },
      {
        name: 'energy_today',
        selector: ENTITY,
        custom_label: 'Dnešní spotřeba domu (kWh)',
      },
      {
        name: 'energy_yesterday',
        selector: ENTITY,
        custom_label: 'Včerejší spotřeba domu (kWh)',
      },
      { name: 'load_power', selector: ENTITY },
      { name: 'days_in_service', selector: ENTITY },
      { name: 'fan_switch', selector: SWITCH },
      { name: 'name', selector: TEXT, custom_label: 'Vlastní název měniče' },
      ...SEVERITY_W,
    ],
  },
  {
    name: 'ac_in',
    type: 'expandable',
    title: 'AC IN měniče (nabíjení ze sítě)',
    icon: 'mdi:transmission-tower-import',
    schema: [
      { name: 'power', selector: ENTITY, custom_label: 'Příkon ze sítě na AC IN (W)' },
      { name: 'active_input', selector: ENTITY, custom_label: 'Aktivní vstupní zdroj GX' },
      { name: 'state', selector: ENTITY, custom_label: 'Stav měniče (bulk / absorption / …)' },
      { name: 'dc_power', selector: ENTITY, custom_label: 'Výkon měniče se znaménkem (W, + = nabíjí)' },
      { name: 'dc_current', selector: ENTITY, custom_label: 'DC proud měniče (A, + = do baterie)' },
      { name: 'dc_voltage', selector: ENTITY, custom_label: 'DC napětí měniče (V)' },
      { name: 'energy_to_charger', selector: ENTITY, custom_label: 'Energie síť → nabíječ (kWh)' },
      { name: 'energy_passthrough', selector: ENTITY, custom_label: 'Energie síť → zátěž, průchod (kWh)' },
      { name: 'floor', selector: TEXT, custom_label: 'Patro, přes které je AC IN napájený (název, např. 0NP)' },
      {
        name: 'phase',
        selector: { select: { mode: 'dropdown', options: [{ value: 'a', label: 'L1' }, { value: 'b', label: 'L2' }, { value: 'c', label: 'L3' }] } },
        custom_label: 'Fáze toho patra',
      },
    ],
  },
  {
    name: 'grid',
    type: 'expandable',
    icon: 'mdi:transmission-tower',
    schema: [
      { name: 'power', selector: ENTITY },
      { name: 'phase_a', selector: ENTITY },
      { name: 'phase_b', selector: ENTITY },
      { name: 'phase_c', selector: ENTITY },
      { name: 'energy_total', selector: ENTITY },
      { name: 'energy_today', selector: ENTITY },
      { name: 'name', selector: TEXT, custom_label: 'Vlastní název sítě' },
      ...SEVERITY_W,
    ],
  },
  {
    name: 'solcast',
    type: 'expandable',
    icon: 'mdi:weather-sunny',
    schema: [
      { name: 'power_now', selector: ENTITY },
      { name: 'remaining_today', selector: ENTITY },
      { name: 'total_today', selector: ENTITY },
      { name: 'total_tomorrow', selector: ENTITY },
      { name: 'total_day3', selector: ENTITY },
      { name: 'total_day4', selector: ENTITY },
      { name: 'total_day5', selector: ENTITY },
      { name: 'total_day6', selector: ENTITY },
      { name: 'total_day7', selector: ENTITY },
      ...SEVERITY_W,
    ],
  },
  {
    name: 'forecast',
    type: 'expandable',
    title: 'Minimální SoC',
    icon: 'mdi:battery-clock',
    schema: [
      {
        name: 'min_soc_pct',
        selector: numBox(0, 100, 1),
        default: 10,
        custom_label: 'Minimální SoC (%)',
      },
    ],
  },
  {
    name: 'options',
    type: 'expandable',
    icon: 'mdi:tune',
    schema: [
      // `default` = placeholder v poli; u přepínačů HA zobrazí zapnuto,
      // dokud hodnota v configu chybí (odpovídá chování karty).
      { name: 'max_flow_w', selector: numBox(500, 20000, 100), default: 5000 },
      { name: 'deadband_w', selector: numBox(0, 500, 5), default: 25 },
      { name: 'dots', selector: numBox(1, 8), default: 3 },
      { name: 'min_duration', selector: numBox(0.5, 10, 0.1), default: 1.4 },
      { name: 'max_duration', selector: numBox(1, 20, 0.5), default: 6 },
      { name: 'animation', selector: BOOL, default: true },
      { name: 'sparklines', selector: BOOL, default: true },
      {
        name: 'floors_source',
        selector: {
          select: {
            mode: 'dropdown',
            options: [
              { value: 'auto', label: 'Automaticky podle výkonů' },
              { value: 'fve', label: 'Z měniče (FVE)' },
              { value: 'grid', label: 'Ze sítě' },
            ],
          },
        },
        default: 'auto',
      },
      {
        name: 'floors_source_entity',
        selector: { entity: { domain: ['binary_sensor', 'input_boolean', 'switch', 'input_select', 'select', 'sensor'] } },
      },
    ],
  },
  {
    name: 'analysis',
    type: 'expandable',
    title: 'Analýza',
    icon: 'mdi:chart-box-outline',
    schema: [
      {
        name: 'enabled',
        selector: BOOL,
        default: true,
        custom_label: 'Zobrazit tlačítko Analýza pod měničem',
        custom_helper:
          'Nad tlačítkem ZPĚT se zobrazí tlačítko Analýza — přehled pater, zdrojů (FVE / síť), výroby proti predikci Solcast a DC bilance baterie za Dnes / Včera / 7 / 30 dní. Bere jen entity nastavené výše.',
      },
      {
        name: 'full_soc_pct',
        selector: numBox(80, 100, 1),
        default: 99,
        custom_label: 'Plná baterie od SoC (%)',
      },
    ],
  },
  {
    name: 'back_button',
    type: 'expandable',
    title: 'Tlačítko Zpět',
    icon: 'mdi:arrow-left-bold-box-outline',
    schema: [
      { name: 'enabled', selector: BOOL, custom_label: 'Zobrazit tlačítko ZPĚT pod měničem' },
      {
        name: 'path',
        selector: TEXT,
        custom_label: 'Cílová cesta (prázdné = výchozí dashboard)',
      },
    ],
  },
];

/**
 * Schéma jednoho patra. Grid a FVE větev jsou samostatné skládací sekce
 * (stejně jako u hlavního formuláře), ale data zůstávají plochá přímo
 * v objektu patra — proto `flatten: true`. Fáze L1–L3 patří pod Grid,
 * protože jde o rozpad gridové AC-OUT větve, ne FVE.
 */
/**
 * S integrací Hybrid Energy se minimální SoC nastavuje v ní (entita „Minimální
 * SoC“ zařízení Hybrid Energy) — sekci karty pak editor nezobrazuje.
 */
const SCHEMA_WITH_PLANNER = SCHEMA.filter((s) => s.name !== 'forecast');

const FLOOR_SCHEMA = [
  { name: 'name', required: true, selector: TEXT, custom_label: 'Název patra' },
  {
    name: 'floor_grid',
    type: 'expandable',
    flatten: true,
    expanded: true,
    title: 'Grid (síť)',
    icon: 'mdi:transmission-tower',
    schema: [
      { name: 'grid_power', selector: ENTITY },
      { name: 'grid_energy', selector: ENTITY },
      { name: 'phase_a_entity', selector: ENTITY },
      { name: 'phase_a_name', selector: TEXT },
      { name: 'phase_a_icon', selector: ICON },
      { name: 'phase_a_show', selector: BOOL },
      { name: 'phase_b_entity', selector: ENTITY },
      { name: 'phase_b_name', selector: TEXT },
      { name: 'phase_b_icon', selector: ICON },
      { name: 'phase_b_show', selector: BOOL },
      { name: 'phase_c_entity', selector: ENTITY },
      { name: 'phase_c_name', selector: TEXT },
      { name: 'phase_c_icon', selector: ICON },
      { name: 'phase_c_show', selector: BOOL },
    ],
  },
  {
    name: 'floor_fve',
    type: 'expandable',
    flatten: true,
    expanded: true,
    title: 'Fotovoltaika',
    icon: 'mdi:solar-power',
    schema: [
      { name: 'island_name', selector: TEXT, custom_label: 'Vlastní název FVE' },
      { name: 'island_power', selector: ENTITY },
      { name: 'island_energy', selector: ENTITY },
      { name: 'island_switchable', selector: BOOL, default: true },
    ],
  },
];

const LABELS: Record<string, string> = {
  title: 'Titulek karty',
  pv: 'FVE / MPPT',
  mppt_switch: 'Spínač MPPT (switch) — ovládací tlačítko',
  fan_switch: 'Spínač chlazení měniče (switch) — ovládací tlačítko',
  battery: 'Baterie',
  inverter: 'Měnič',
  ac_in: 'AC IN měniče (nabíjení ze sítě)',
  grid: 'Síť (grid)',
  solcast: 'Předpověď Solcast',
  forecast: 'Prognóza výdrže baterie',
  options: 'Chování a animace',
  back_button: 'Tlačítko Zpět',
  analysis: 'Analýza',
  enabled: 'Zobrazit tlačítko ZPĚT pod měničem',
  path: 'Cílová cesta (prázdné = výchozí dashboard)',
  power: 'Výkon (W)',
  energy_today: 'Energie dnes (kWh)',
  energy_total: 'Energie celkem (kWh)',
  max_power_today: 'Maximální výkon dnes (W)',
  voltage: 'Napětí (V)',
  current: 'Proud (A)',
  mppt_state: 'Režim / stav MPPT',
  soc: 'Nabití SoC (%)',
  temperature: 'Teplota',
  soh: 'Zdraví SoH (%)',
  runtime: 'Odhadovaná výdrž',
  cycles: 'Počet nabíjecích cyklů',
  time_to_full: 'Doba do plného nabití',
  capacity: 'Instalovaná kapacita',
  nominal_voltage: 'Jmenovité napětí baterie (V)',
  invert: 'Obrátit znaménko výkonu baterie',
  state: 'Stav měniče',
  load_power: 'Ostrovní spotřeba — kritické zátěže (W)',
  energy_yesterday: 'Včerejší spotřeba domu (kWh)',
  days_in_service: 'Počet dní v provozu',
  name: 'Vlastní název',
  phase_a: 'Fáze L1',
  phase_b: 'Fáze L2',
  phase_c: 'Fáze L3',
  phase_a_entity: 'Entita výkonu L1 (W)',
  phase_a_name: 'Vlastní název L1 (např. Pračka)',
  phase_a_icon: 'Ikona L1',
  phase_a_show: 'Zobrazit L1 i bez entity',
  phase_b_entity: 'Entita výkonu L2 (W)',
  phase_b_name: 'Vlastní název L2 (např. Sušička)',
  phase_b_icon: 'Ikona L2',
  phase_b_show: 'Zobrazit L2 i bez entity',
  phase_c_entity: 'Entita výkonu L3 (W)',
  phase_c_name: 'Vlastní název L3 (např. Sporák)',
  phase_c_icon: 'Ikona L3',
  phase_c_show: 'Zobrazit L3 i bez entity',
  power_now: 'Predikovaný výkon teď (W)',
  remaining_today: 'Zbývá dnes (kWh)',
  total_today: 'Dnes celkem (kWh)',
  total_tomorrow: 'Zítra celkem (kWh)',
  total_day3: 'Den 3 celkem (kWh)',
  total_day4: 'Den 4 celkem (kWh)',
  total_day5: 'Den 5 celkem (kWh)',
  total_day6: 'Den 6 celkem (kWh)',
  total_day7: 'Den 7 celkem (kWh)',
  daily_load_entity: 'Denní spotřeba domu (kWh) — ideálně včerejšek',
  min_soc_pct: 'Minimální SoC pro riziko (%)',
  max_flow_w: 'Výkon pro plnou rychlost animace (W)',
  deadband_w: 'Mrtvá zóna — pod tímto výkonem je linka neaktivní (W)',
  dots: 'Počet svítících teček na jedné aktivní lince',
  min_duration: 'Nejrychlejší oběh tečky — při max. výkonu (s)',
  max_duration: 'Nejpomalejší oběh tečky — těsně nad mrtvou zónou (s)',
  animation: 'Animace pulzujících teček zapnuté',
  sparklines: 'Mini trendové křivky v rozích uzlů',
  floors_source: 'Okruhy FVE pater napájí',
  floors_source_entity: 'Stav přepínače okruhů pater (nepovinné)',
  yellow_from: 'Žlutá od hodnoty (pod ní červená)',
  green_from: 'Zelená od hodnoty',
  bar_max: 'Rozsah progress baru (max)',
  severity_invert: 'Obrátit barvy (vysoká hodnota = špatná)',
  grid_power: 'Výkon ze sítě (W) — nepovinné, jinak součet fází',
  grid_energy: 'Energie ze sítě (kWh)',
  island_name: 'Vlastní název FVE',
  island_power: 'Výkon z FVE (W)',
  island_energy: 'Energie z FVE (kWh)',
  island_switchable: 'Okruh FVE lze přepnout na síť',
};

/**
 * Doplňující vysvětlující text pod polem (ha-form `computeHelper`).
 * Používá se hlavně pro sekci „Chování a animace", kde názvy polí
 * sami o sobě nejsou úplně samovysvětlující.
 */
const HELPERS: Record<string, string> = {
  mppt_switch: 'Když je vyplněno, zobrazí se v panelu MPPT tlačítko Zapnout/Vypnout. Přepnutí je chráněné potvrzovacím dialogem.',
  fan_switch: 'Když je vyplněno, zobrazí se v panelu měniče tlačítko Zapnout/Vypnout chlazení (např. chytrá zásuvka s ventilátorem). Přepíná se okamžitě bez potvrzení.',
  max_flow_w: 'Výkon, při kterém pulzy na lince běží nejrychleji (rychlost je od "mrtvé zóny" po tuto hodnotu plynulá). Nastav podle reálné špičky tvého systému, např. 5000 W pro měnič 5 kW.',
  deadband_w: 'Pod touto hodnotou je tok energie tak malý, že se linka vykreslí jako klidná/šedá bez pulzů — potlačí to "věčné" mihotání kvůli šumu měření.',
  dots: 'Kolik světelných teček se najednou pohybuje po jedné aktivní lince. Víc teček = hustší, "plnější" tok při vysokém výkonu.',
  min_duration: 'Čas v sekundách, za který jedna tečka oběhne celou linku, když je výkon na hraně `max_flow_w` (nejrychlejší možný pohyb).',
  max_duration: 'Čas v sekundách, za který jedna tečka oběhne celou linku, když je výkon jen kousek nad `deadband_w` (nejpomalejší, "sotva tekoucí" pohyb).',
  animation: 'Vypnutím se pulzující tečky nekreslí vůbec — čísla, barvy a stavy uzlů se ale dál aktualizují normálně. Vhodné na slabší zařízení nebo pokud animace nechceš.',
  floors_source:
    'Automaticky: když patra berou z okruhů FVE výrazně víc, než dává měnič (víc než 1,3 × výkon měniče + 100 W), jedou ze sítě; změna platí po 90 s. Ze sítě: linky do okruhů FVE vedou z boxu sítě, měnič do pater nic nedává. Analýza dělí energii okruhů po hodinách stejně; pevná volba v ní platí pro celé zobrazené období.',
  floors_source_entity:
    'Entita přepínače okruhů (binary_sensor nebo input_select): on / grid / síť = ze sítě, off / fve = z měniče. V automatickém režimu má přednost před odhadem z výkonů.',
  island_switchable:
    'Vypni, když okruh FVE tohoto patra zůstává na měniči i po přepnutí ostatních pater na síť. Patro se pak kreslí vždy z měniče a jeho výkon se v automatickém odhadu odečte od měniče.',
  sparklines: 'Malá křivka trendu za poslední hodinu v pravém horním rohu uzlů FVE, baterie (SoC), měnič a síť. Data se tahají z historie HA a obnovují se každých 5 minut.',
  capacity: 'Entita v kWh, Wh nebo Ah (Ah se přepočte přes jmenovité napětí níže). Potřebná pro prognózu, Analýzu a pruh energie.',
  nominal_voltage:
    'Pro přepočet kapacity z Ah na kWh (kapacita × napětí). Jmenovité napětí sady, ne aktuální — Pylontech / 15S LiFePO4 = 48 V. Výchozí 48 V.',
  full_soc_pct:
    'Od tohoto SoC se baterie v Analýze bere jako plná: podbarví se v grafu a z rozdílu predikce a skutečnosti se odhadne možná nevyužitá výroba. Výchozí 99 %.',
  enabled: 'Pod měničem se zobrazí tlačítko ZPĚT pro návrat na jiný dashboard (typicky hlavní přehled).',
  path: 'Cesta v adresním řádku HA, např. /lovelace/home nebo /lovelace/0. Nech prázdné pro výchozí dashboard (/).',
  phase_a_show: 'Když je zapnuto a chybí entita L1, zobrazí se ztlumený neaktivní chip s „—“. S entitou je chip vždy aktivní.',
  phase_b_show: 'Když je zapnuto a chybí entita L2, zobrazí se ztlumený neaktivní chip s „—“. S entitou je chip vždy aktivní.',
  phase_c_show: 'Když je zapnuto a chybí entita L3, zobrazí se ztlumený neaktivní chip s „—“. S entitou je chip vždy aktivní.',
  total_day3: 'Solcast Forecast Day 3 (kWh). Ve výchozím stavu často disabled.',
  total_day4: 'Solcast Forecast Day 4 (kWh). Ve výchozím stavu často disabled.',
  total_day5: 'Solcast Forecast Day 5 (kWh). Ve výchozím stavu často disabled.',
  total_day6: 'Solcast Forecast Day 6 (kWh). Ve výchozím stavu často disabled.',
  total_day7: 'Solcast Forecast Day 7 (kWh). Ve výchozím stavu často disabled.',
  daily_load_entity:
    'Legacy: přesuň entitu do Měnič → Včerejší spotřeba domu. Stále funguje jako fallback pro prognózu.',
  energy_yesterday:
    'Utility Meter last_period (včerejší kWh). Prognózu a plán nabíjení dnes počítá integrace FVE – energie a nabíjení (EK); tlačítko Prognóza se ukáže, když je nastavená.',
  min_soc_pct:
    'Ryska v pruhu energie baterie a zvýraznění v Analýze. S integrací FVE – energie a nabíjení (EK) se bere minimum nastavené v integraci. Výchozí 10 %.',
};

@defineOnce('fve-flow-card-editor')
export class FveFlowCardEditor extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;

  @state() private _config?: FveFlowCardConfig;

  /** Index patra právě přetahovaného (DnD). */
  @state() private _dragFromIdx?: number;

  /** Index patra pod kurzorem během DnD (vizuální drop target). */
  @state() private _dragOverIdx?: number;

  public setConfig(config: FveFlowCardConfig): void {
    this._config = config;
  }

  private _computeLabel = (schema: { name: string; custom_label?: string }): string =>
    schema.custom_label ?? LABELS[schema.name] ?? schema.name;

  private _computeHelper = (schema: { name: string; custom_helper?: string }): string | undefined =>
    schema.custom_helper ?? HELPERS[schema.name];

  protected render(): TemplateResult {
    if (!this.hass || !this._config) return html``;
    const floors = this._config.floors ?? [];
    return html`
      <ha-form
        .hass=${this.hass}
        .data=${this._config}
        .schema=${findPlanner(this.hass) ? SCHEMA_WITH_PLANNER : SCHEMA}
        .computeLabel=${this._computeLabel}
        .computeHelper=${this._computeHelper}
        @value-changed=${this._mainChanged}
      ></ha-form>

      <div class="floors-header">
        <span>Patra (${floors.length})</span>
        <button class="add" @click=${this._addFloor}>+ Přidat patro</button>
      </div>

      ${floors.map(
        (floor, idx) => html`
          <div
            class="floor-wrap${this._dragOverIdx === idx ? ' drop-target' : ''}${this._dragFromIdx === idx ? ' dragging' : ''}"
            @dragover=${(e: DragEvent) => this._onFloorDragOver(e, idx)}
            @dragleave=${() => this._onFloorDragLeave(idx)}
            @drop=${(e: DragEvent) => this._onFloorDrop(e, idx)}
          >
            <ha-expansion-panel outlined>
              <div slot="header" class="floor-header">
                <span
                  class="drag-handle"
                  title="Přetáhnout pro změnu pořadí"
                  draggable="true"
                  @click=${(e: Event) => e.stopPropagation()}
                  @dragstart=${(e: DragEvent) => this._onFloorDragStart(e, idx)}
                  @dragend=${() => this._onFloorDragEnd()}
                >☰</span>
                <span class="floor-title">${floor.name || `Patro ${idx + 1}`}</span>
                <span class="floor-actions">
                  <button
                    class="move"
                    title="Posunout nahoru"
                    ?disabled=${idx === 0}
                    @click=${(e: Event) => {
                      e.stopPropagation();
                      this._moveFloor(idx, idx - 1);
                    }}
                  >▲</button>
                  <button
                    class="move"
                    title="Posunout dolů"
                    ?disabled=${idx >= floors.length - 1}
                    @click=${(e: Event) => {
                      e.stopPropagation();
                      this._moveFloor(idx, idx + 1);
                    }}
                  >▼</button>
                  <button
                    class="remove"
                    title="Odebrat patro"
                    @click=${(e: Event) => {
                      e.stopPropagation();
                      this._removeFloor(idx);
                    }}
                  >✕</button>
                </span>
              </div>
              <div class="floor-body">
                <ha-form
                  .hass=${this.hass}
                  .data=${floor}
                  .schema=${FLOOR_SCHEMA}
                  .computeLabel=${this._computeLabel}
                  .computeHelper=${this._computeHelper}
                  @value-changed=${(e: CustomEvent) => this._floorChanged(e, idx)}
                ></ha-form>
              </div>
            </ha-expansion-panel>
          </div>
        `,
      )}
      ${!floors.length
        ? html`<div class="hint">
            Zatím žádná patra — přidej první přes tlačítko výše. Každé patro může mít grid větev,
            FVE větev a pojmenované fáze. Pořadí změníš šipkami nebo přetažením za ☰.
          </div>`
        : nothing}
    `;
  }

  private _mainChanged(ev: CustomEvent): void {
    ev.stopPropagation();
    const value = ev.detail.value as FveFlowCardConfig;
    this._emit({ ...value, floors: this._config?.floors ?? [] });
  }

  private _floorChanged(ev: CustomEvent, idx: number): void {
    ev.stopPropagation();
    const floors = [...(this._config?.floors ?? [])];
    floors[idx] = ev.detail.value as FloorConfig;
    this._emit({ ...(this._config as FveFlowCardConfig), floors });
  }

  private _addFloor(): void {
    const floors = [...(this._config?.floors ?? []), { name: `Patro ${(this._config?.floors?.length ?? 0) + 1}` }];
    this._emit({ ...(this._config as FveFlowCardConfig), floors });
  }

  private _removeFloor(idx: number): void {
    const floors = (this._config?.floors ?? []).filter((_, i) => i !== idx);
    this._emit({ ...(this._config as FveFlowCardConfig), floors });
  }

  /** Přesune patro z indexu `from` na index `to` (včetně drag & drop). */
  private _moveFloor(from: number, to: number): void {
    const floors = [...(this._config?.floors ?? [])];
    if (from < 0 || to < 0 || from >= floors.length || to >= floors.length || from === to) return;
    const [item] = floors.splice(from, 1);
    floors.splice(to, 0, item);
    this._emit({ ...(this._config as FveFlowCardConfig), floors });
  }

  private _onFloorDragStart(ev: DragEvent, idx: number): void {
    this._dragFromIdx = idx;
    ev.dataTransfer?.setData('text/plain', String(idx));
    if (ev.dataTransfer) ev.dataTransfer.effectAllowed = 'move';
  }

  private _onFloorDragOver(ev: DragEvent, idx: number): void {
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
    if (this._dragOverIdx !== idx) this._dragOverIdx = idx;
  }

  private _onFloorDragLeave(idx: number): void {
    if (this._dragOverIdx === idx) this._dragOverIdx = undefined;
  }

  private _onFloorDrop(ev: DragEvent, to: number): void {
    ev.preventDefault();
    const raw = ev.dataTransfer?.getData('text/plain');
    const from = raw !== undefined && raw !== '' ? Number(raw) : this._dragFromIdx;
    this._dragFromIdx = undefined;
    this._dragOverIdx = undefined;
    if (from === undefined || Number.isNaN(from)) return;
    this._moveFloor(from, to);
  }

  private _onFloorDragEnd(): void {
    this._dragFromIdx = undefined;
    this._dragOverIdx = undefined;
  }

  private _emit(config: FveFlowCardConfig): void {
    this._config = config;
    fireEvent(this, 'config-changed', { config });
  }

  static styles = css`
    :host {
      display: block;
    }
    ha-form {
      display: block;
      margin-bottom: 16px;
    }
    .floors-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin: 8px 0 12px;
      font-weight: 600;
    }
    .floors-header .add {
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
      border: none;
      border-radius: 8px;
      padding: 8px 14px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .floor-wrap {
      margin-bottom: 8px;
      border-radius: 8px;
      transition: box-shadow 0.15s ease, opacity 0.15s ease;
    }
    .floor-wrap.dragging {
      opacity: 0.55;
    }
    .floor-wrap.drop-target {
      box-shadow: 0 0 0 2px var(--primary-color);
    }
    ha-expansion-panel {
      display: block;
    }
    .floor-header {
      display: flex;
      align-items: center;
      gap: 8px;
      width: 100%;
      padding-right: 8px;
    }
    .floor-title {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .drag-handle {
      cursor: grab;
      user-select: none;
      color: var(--secondary-text-color);
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 14px;
      line-height: 1;
    }
    .drag-handle:active {
      cursor: grabbing;
    }
    .drag-handle:hover {
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.12);
      color: var(--primary-text-color);
    }
    .floor-actions {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }
    .floor-header .move,
    .floor-header .remove {
      background: transparent;
      border: 1px solid var(--divider-color, #444);
      color: var(--secondary-text-color);
      border-radius: 6px;
      padding: 2px 8px;
      cursor: pointer;
      font-size: 12px;
      line-height: 16px;
    }
    .floor-header .move:disabled {
      opacity: 0.35;
      cursor: default;
    }
    .floor-header .move:not(:disabled):hover {
      color: var(--primary-text-color);
      border-color: var(--primary-color);
    }
    .floor-header .remove:hover {
      color: var(--error-color, #f44336);
      border-color: var(--error-color, #f44336);
    }
    .floor-body {
      padding: 12px;
    }
    .hint {
      color: var(--secondary-text-color);
      font-size: 13px;
      padding: 8px 4px;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    'fve-flow-card-editor': FveFlowCardEditor;
  }
}
