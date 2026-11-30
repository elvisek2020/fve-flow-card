# FVE – energie a nabíjení (EK)

[![HACS Custom](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![Release](https://img.shields.io/github/v/release/elvisek2020/fve-flow-card)](https://github.com/elvisek2020/fve-flow-card/releases)
[![Validate](https://github.com/elvisek2020/fve-flow-card/actions/workflows/validate.yml/badge.svg)](https://github.com/elvisek2020/fve-flow-card/actions/workflows/validate.yml)
[![Licence](https://img.shields.io/github/license/elvisek2020/fve-flow-card)](LICENSE)

[![Otevřít v HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=elvisek2020&repository=fve-flow-card&category=integration)

Integrace pro Home Assistant na míru **hybridní instalaci**: ostrovní FVE (Victron)
vedle sítě rozvedené po patrech (Shelly), se Solcast predikcí. Počítá prognózu
výdrže baterie, **plánuje a řídí nabíjení ze sítě přes AC IN** jen v nízkém tarifu
(HDO), řídí chlazení měniče a s sebou nese kartu **Hybrid Energy Flow Card**
s animovaným diagramem toků energie (a mini kartu pro hlavní dashboard).

> Do verze 2.1.9 se integrace jmenovala **Hybrid Energy**. Tak se dál jmenuje
> její zařízení, takže entity (`…hybrid_energy_…`) i automatizace zůstávají beze změny.
>
> Technické typy karet zůstávají `custom:fve-flow-card` a `custom:fve-flow-mini-card`,
> aby se nerozbily existující dashboardy. Od verze 2.0 je načítá integrace sama.

![Hybrid Energy Flow Card — náhled](docs/preview.png)

Integrace:

- **Prognóza výdrže baterie** — simulace SoC po 15 minutách na 7 dní (Solcast
  minus hodinový profil odběru z baterie); ráno = nejnižší SoC před nabíjením
  z panelů, max = nejvyšší SoC dne
- **Plán nabíjení ze sítě (AC IN)** — v noci dobije jen **rezervu do další
  noci** (výchozí 30 %), aby baterie do dalšího večera nespadla pod rezervu;
  ze sítě nejvýš na strop (90 %), jen v noci v nízkém tarifu (EG.D HDO) a co
  nejpozději — zbytek dobijí panely, takže se neztrácí výroba
- **Řízení AC IN** se stínovým režimem, ochranou stykače a kontrolou, že měnič
  opravdu nabíjí ze sítě; ruční **Nabít teď** / **Vypnout nabíjení**
- **Chlazení** měniče podle jeho zátěže (včetně nabíjení ze sítě) s hysterezí

Karta:

- Ostrovní větev: FVE panely → MPPT → baterie Pylontech ↔ MultiPlus-II → patra
- Gridová větev: AC-IN (Shelly) → patra, každé patro s pojmenovanými fázemi
  (L1 = Pračka, L2 = Sušička, ...)
- Světelné pulzy po vodičích — rychlost úměrná výkonu, směr podle znaménka,
  mrtvá linka pod prahem zešedne. Tečky k jednotlivým patrům mají každá svůj
  odstín (ostrov zelená / žlutá / oranžová / bílá, síť v modrých tónech), takže
  je vidět, která kam putuje. Když tečka do patra dorazí, okraj patra jemně
  zapulzuje její barvou (nejvýš zhruba jednou za 5 s, při vypnuté animaci ne)
- Aktivní fáze (> 10 W) mají výraznější okraj chipu barvou fáze / FVE
- Prognóza výdrže a plán nabíjení ze sítě (tlačítko PROGNÓZA) a blok
  **Nabíjení ze sítě** pod baterií s ovládáním — data z integrace. U minulých
  dnů a dneška ukazuje tabulka skutečnost za kalendářní den: kolik kWh přišlo
  ze sítě přes AC IN (čítače MultiPlusu ze statistik, `ac_in.energy_*`) a kdy
  se nabíjelo
- Okno **Analýza** (tlačítko pod měničem): tok energie do pater, FVE vs síť,
  výroba vs predikce Solcast s heatmapou po hodinách, DC bilance MPPT ·
  baterie · střídač, baterie vs. spotřeba a zatížení fází pro dimenzování
  měniče — za posledních 24 h / Dnes / Včera / 7 / 14 / 30 / 60 / 90 dní
- Klik na uzel / fázi otevře vlastní průběžný graf za posledních 48 hodin
- Plně konfigurovatelná přes GUI editor (entity pickery, dynamický seznam pater)
- Responzivní SVG scéna — ideální pro fullscreen `panel` view
- Volitelné tlačítko ZPĚT pod měničem a rychlý vstup do editace dashboardu

## Předpoklady a závislosti

Pro vlastní 48hodinové grafy karta používá volitelnou `apexcharts-card`.
Pokud není dostupná, kliknutí bezpečně otevře původní nativní historii HA.
Datové entity dodávají tyto integrace:

| Komponenta | Integrace | Co dodává |
| --- | --- | --- |
| **Victron** (Cerbo GX / Venus OS, MultiPlus-II, SmartSolar MPPT, Pylontech) | např. [victron-hacs](https://github.com/sfstar/hass-victron) nebo MQTT z Venus OS | výkon FVE, stav MPPT, SoC/výkon baterie, výkon a stav měniče, kritické zátěže |
| **Shelly** (3EM / Pro 3EM na AC-IN a patrech) | nativní [Shelly integrace](https://www.home-assistant.io/integrations/shelly/) | příkon ze sítě celkem + po fázích, energie a výkony jednotlivých pater |
| **Solcast** | [Solcast PV Forecast](https://github.com/BJReplay/ha-solcast-solar) (HACS) | predikce výkonu a denní výroby (`detailedForecast` po půlhodinách) |
| **HDO** (volitelné) | [EGD Distribuce – HDO](https://github.com/Antrac1t/HomeAssistant-EGDdistribuce) (HACS) | časy nízkého tarifu — plánovač nabíjí jen v NT |
| **ApexCharts Card** (doporučeno) | [`apexcharts-card`](https://github.com/RomRider/apexcharts-card) (HACS) | vlastní kontinuální 48h grafy po kliknutí |

Konkrétní entity se vybírají v nastavení integrace a v GUI editoru karty —
nic není závislé na přesných názvech, stačí entity s čísly ve W / kWh / %.
Integrace potřebuje Home Assistant 2026.10 a recorder s dlouhodobými statistikami.

## Instalace

### HACS (doporučeno)

1. HACS → tři tečky vpravo nahoře → **Custom repositories**
2. Vlož URL `https://github.com/elvisek2020/fve-flow-card`, kategorie **Integration**
3. Nainstaluj **FVE – energie a nabíjení (EK)** (pro vlastní grafy karty z HACS i **ApexCharts Card**)
4. Restartuj Home Assistant a přidej integraci v Nastavení → Zařízení a služby →
   Přidat integraci → **FVE – energie a nabíjení (EK)**.

Integrace sama načte karty do všech dashboardů, žádný ruční resource netřeba:
v režimu dashboardů přes UI si sama založí (a při aktualizaci přepíše verzí)
zdroj `/island_energy/fve-flow-card.js?v=…` v Nastavení → Dashboardy → ⋮ → Zdroje,
v YAML režimu se karty načtou jako doplňkový modul frontendu. Po odebrání
integrace se zdroj smaže.
HACS nabízí aktualizace z GitHub releases.

### Ručně

1. Stáhni `island_energy.zip` z posledního [release](../../releases)
2. Rozbal do `/config/custom_components/island_energy/`
3. Restartuj Home Assistant a přidej integraci **FVE – energie a nabíjení (EK)**.

### Přechod z verze 1.x (samostatná karta)

1. V HACS kartu **Hybrid Energy Flow Card** odeber (kategorie Dashboard) a repo
   odeber i ze **Custom repositories**.
2. Pokud jsi kartu načítal ručně, odstraň resource `/local/fve-flow-card.js`
   (Nastavení → Dashboardy → ⋮ → Zdroje).
3. Přidej repo znovu, tentokrát s kategorií **Integration**, a postupuj podle
   instalace výše. Dashboardy s `custom:fve-flow-card` fungují dál beze změny.
4. Prognózu výdrže teď počítá integrace — tlačítko PROGNÓZA a blok Nabíjení ze
   sítě se v kartě objeví, jakmile je integrace nastavená.

## Konfigurace

### Integrace FVE – energie a nabíjení (EK)

Při přidání vybereš entity (vše jde později změnit v možnostech integrace):

| Pole | Příklad (Victron + Pylontech) | Poznámka |
| --- | --- | --- |
| SoC baterie, výkon baterie | `sensor.pylontech_battery_…_nabijeni`, `…_vykon` | výkon kladný = nabíjení (jinak zaškrtni obrácení) |
| Výkon FV, kapacita baterie | `sensor.smartsolar_mppt_…_vykon_fotovoltaiky`, `…_instalovana_kapacita` | kapacita v kWh / Wh / Ah; Ah přes jmenovité napětí (48 V) |
| Solcast dnes … den 7 | `sensor.solcast_pv_forecast_forecast_today` … `_day_7` | z atributu `detailedForecast` |
| AC out, příkon AC IN, výkon měniče se znaménkem | `…_vystupni_vykon_l1`, `…_prikon_l1`, `…_vykon_dc` | pro chlazení |
| DC proud a napětí měniče | `…_proud_dc`, `…_napeti_dc` | proud × napětí = skutečný výkon nabíjení do baterie; plán s ním počítá (atribut `learned_charge_power_w`) |
| Aktivní vstup GX, stav měniče | `sensor.gx_device_aktivni_vstupni_zdroj_ac`, `…_stav` | kontrola, že AC IN opravdu nabíjí |
| Spínač AC IN, spínač chlazení | `switch.…_ac_in`, `switch.…` | co integrace spíná |
| Ignorovat AC vstup (volitelné) | `switch.multiplus_…_ovladani_ignore_ac_in_1` | šetrné odpojení: stykač se rozepíná bez proudu |
| Napětí sítě na AC IN (volitelné) | `sensor.multiplus_…_vstupni_napeti_l1` | hlídání „sepnuto, ale bez napětí“ (jinak podle aktivního vstupu GX) |
| Požadavek BMS na plné nabití (volitelné) | `binary_sensor.…_full_charge_request` | `on` / `1` = baterie žádá plné nabití (Pylontech FullChargeRequest, např. MQTT senzor z GX) |
| Maximální / minimální napětí článku (volitelné) | `sensor.pylontech_battery_…_maximalni_napeti_clanku`, `…_minimalni_napeti_clanku` | rozdíl článků v mV při balancování na 100 % (V i mV) |
| HDO | `binary_sensor.egd_hdo_…_hdo_status` | povel tvého tarifu (atribut `HDO_HOURLY`); bez něj se nabíjí kdykoli |

**Stínový režim (výchozí):** integrace počítá a ukazuje plán, ale AC IN sama
nespíná, dokud nezapneš **Povolit automatické nabíjení**. Tlačítka **Nabít teď**
a **Vypnout nabíjení** fungují vždy. Chlazení se zapíná zvlášť (**Povolit
automatické chlazení**).

**Jak plánuje nabíjení ze sítě:**

- simulace SoC po 15 minutách na 7 dní: Solcast (p50) minus hodinový profil
  odběru z baterie (průměr posledních 7 celých dní, výroba − nabíjení, tedy
  včetně ztrát měniče; hodiny s nabíjením ze sítě přes AC IN se berou z výstupu
  měniče, takže nabíjení ze sítě není ani výroba, ani odběr),
- pro každou noc spočítá, kolik dobít, aby simulovaný SoC od konce noci až do
  dalšího večera (21:00, případně *Nabíjet ze sítě nejdřív od*) neklesl pod
  **rezervu** (výchozí 30 %); ze sítě nejvýš na
  **strop** (výchozí 90 %, jen limit — na 100 % baterii dotáhnou slunečné dny) a
  tak, aby SoC před nabíjením neklesl pod **minimum** (ochrana minima smí
  nabíjet i dřív, v jakémkoli NT),
- nabíjí jen **v noci** — od **západu slunce** (přepínač *Nabíjet od západu
  slunce*, výchozí zapnutý; západ pro každý den podle polohy z nastavení HA, po
  vypnutí platí čas *Nabíjet ze sítě nejdřív od*, 21:00) do *Nabíjet ze sítě
  nejpozději do* (08:00), v oknech **nízkého tarifu** a **co nejpozději**:
  večerní NT využije, jen když pozdější čas nestačí; denní NT okna se nepoužijí, takže se ze
  sítě nenabíjí souběžně s výrobou; když jedné noci nestačí NT čas, dobije víc
  už noc předtím (až po strop); začne, až se na „teď“ shodnou dva přepočty plánu po sobě
  (jeden výkyv nespustí celou noc), a skončí, jakmile přepočítaný plán ze sítě už
  nic nepotřebuje (s rostoucím SoC se cíl snižuje — nepřebíjí, když panely
  dobijí zbytek); ve **vysokém tarifu** se šetrně přeruší a v dalším okně NT
  pokračuje podle přepočítaného plánu; výjimkou je SoC pod minimem (nabíjí i ve VT) a ruční
  **Nabít teď** (jede do cíle bez ohledu na tarif),
- **nespíná kvůli drobnostem:** plánované nabíjení začne jen pro aspoň **1 kWh** ze
  sítě a když z okna zbývá aspoň 15 min (ochrana minima tuhle mez nemá); kolem
  rezervy drží **hysterezi** — noc bez nabíjení ho naplánuje až pod *rezervu − 2 %*,
  noc s nabíjením ho drží, dokud chybí aspoň 0,5 kWh, takže plán po čtvrthodinách
  neskáče mezi 0 a 1 kWh,
- délku nabíjení počítá s **naučeným výkonem** do baterie (medián DC proud × napětí
  v hodinách, kdy AC IN běžel naplno, aspoň 2 hodiny historie); dokud ho nezná,
  použije nastavení *Výkon nabíjení ze sítě (záloha)*; co plán bere, ukazují
  atributy `charge_power_w` a `charge_power_source` senzoru plánu,
- plán přepočítává každých 15 minut a při změně SoC, Solcastu nebo HDO.

**Ochrana:** minimální doba zapnutí 15 min / vypnutí 10 min (zapnutí jen v noci —
po konci noci ani ve vysokém tarifu stykač kvůli ní nedrží). AC IN vypíná jen
tehdy, když ho sama zapnula — ruční zapnutí nebo nouzovou automatizaci nepřebije.

**Vypnout nabíjení** (tlačítko, služba `stop_charging`) zastaví automatické nabíjení:
v noci do konce aktuálního bloku nízkého tarifu (nejpozději do konce noci; další NT
okno téže noci může plán dojet), v nočním vysokém tarifu do dalšího NT okna, ve dne
do začátku noci — vždy aspoň 10 min. **Nabít teď** jde spustit kdykoli.
Do kdy platí, ukazuje atribut `suppressed_until` senzoru *Stav plánovače*.

**Balancování na 100 %:** ruční nabíjení s cílem 100 % (tlačítka *Nabít na 100 %*,
dialog *Nabít teď* v kartě, služba `charge_now` s `target_soc: 100`) po dosažení
SoC 100 % nevypne AC IN hned, ale nechá ho zapnutý ještě *Balancování po nabití na
100 %* (výchozí 60 min, 0 = vypnuto), ať BMS vyrovná články. Napětí dál řídí BMS
(CVL přes DVCC), baterie se nepřebije. Stav plánovače je mezitím **Balancování
článků** (`balancing`). Prodleva skončí i dřív: koncem nízkého tarifu u *Jen
v nízkém tarifu*, koncem nabíjení (nejpozději ráno / po 12 h), tlačítkem *Vypnout
nabíjení* nebo poruchou bez napětí. S entitami napětí článků jde nastavit
*Ukončit balancování pod rozdílem článků* (mV, 0 = vypnuto). Konec prodlevy
zapíše do logbooku a pošle notifikaci s rozdílem článků, např. „Balancování článků
skončilo po 60 min (čas vypršel, rozdíl článků 28 → 21 mV)“. Plánované nabíjení
(do stropu) prodlevu nemá.

**Požadavek BMS na plné nabití:** s entitou *Požadavek BMS na plné nabití* a
povoleným automatickým nabíjením integrace na nástup požadavku (`on` / `1`)
naplánuje nabití na 100 % v nejbližším nočním nízkém tarifu (jako *Nabít na 100 %
v nízkém tarifu*, včetně balancování), zapíše to do logbooku a pošle notifikaci.
Na jeden požadavek odpoví jednou: po dokončení nebo *Vypnout nabíjení* nové nabití
nenaplánuje, dokud BMS požadavek nezruší. Běžící ruční nabíjení má přednost,
*Vypnout nabíjení*, *Dnes v noci nenabíjet* a porucha ho odkládají. Karta ukazuje
**Plné nabití (BMS)**, stav plánovače má atributy `full_charge_request`
a `full_charge_request_handled`.

**Kalendář** *Plán nabíjení ze sítě* (`calendar.hybrid_energy_grid_charging_schedule`)
ukazuje, kdy je AC IN sepnutý nebo sepnutý bude, aby se mu mohly vyhnout jiné
automatizace (např. start kotle). Události:

- právě běžící nabíjení — od sepnutí do odhadu konce (aspoň 15 min, u 100 % včetně
  balancování), průběžně se posouvá: „Nabíjení ze sítě (1,2 kWh, podle plánu)“,
  „(ruční, do 100 %)“, „(ruční, balancování článků)“, „(zapnuto mimo plánovač)“,
- čekající ruční nabíjení *Jen v nízkém tarifu* od začátku nočního NT do odhadu konce,
- plánovaná okna, která se opravdu spustí (povolené automatické nabíjení, ne po
  *Vypnout nabíjení* / *Dnes v noci nenabíjet* / poruše, dost energie i času):
  „Nabíjení ze sítě (1,8 kWh, rezerva)“, „(…, ochrana minima)“, „(…, do stropu)“.

Kalendář se aktualizuje s každým přepočtem plánu a s každou změnou AC IN; stav
`on` znamená, že událost právě běží.

- **Šetrné odpojení** (s entitou *Ignorovat AC vstup*): integrace nejdřív zapne
  „Ignorovat AC vstup“, počká, až GX přestane brát síť (aktivní vstup ≠ `grid`,
  nejvýš 30 s), pak rozepne stykač a „Ignorovat AC vstup“ zase vypne. Stykač tak
  nerozpíná pod proudem a proudový chránič nevypadává. Zapíná se obráceně: stykač
  se sepne s vypnutým ignorováním a Victron se připojí sám.
- **Sepnuto, ale bez napětí:** když je AC IN sepnutý a 2 min nepřijde síť (napětí
  na AC IN pod 180 V, bez té entity aktivní vstup GX ≠ `grid`), integrace stykač
  rozepne, stav plánovače přepne na **Bez napětí na AC IN** (`fault`), zapíše do
  logbooku a pošle notifikaci „zkontroluj jistič nebo proudový chránič“. Nabíjení
  se to nepočítá; automaticky to zkusí znovu za 30 min, hned po **Nabít teď**.

**Chlazení:** zapne nad **1 000 W** zátěže měniče (největší z AC out, příkonu AC IN
a DC výkonu) po 1 min, vypne pod **900 W** po 5 min, běží aspoň 10 min.

**Entity:** kalendář *Plán nabíjení ze sítě*; senzory *Plán nabíjení ze sítě* (kWh na příští noc, okna, důvod),
*Další nabíjení*, *Prognóza výdrže* (atribut `days` pro kartu), *Stav plánovače*;
binární *Nabíjení ze sítě*, *Nízký tarif*; přepínače *Povolit automatické
nabíjení / chlazení*, *Nabíjet od západu slunce*; nastavení *Strop nabíjení ze sítě*, *Minimální SoC*,
*Výkon nabíjení ze sítě (záloha)*, *Rezerva do další noci*, časy *Nabíjet ze sítě
nejdřív od / nejpozději do*, *Chlazení zapnout nad /
vypnout pod*, *Balancování po nabití na 100 %*, *Ukončit balancování pod rozdílem
článků*; tlačítka *Nabít teď* (do stropu), *Nabít na 100 %* (hned), *Nabít na 100 % v nízkém
tarifu* (jen noční okna NT, jinak čeká; skončí nejpozději ráno), *Vypnout nabíjení*, *Dnes v noci nenabíjet*.

**Služby:** `island_energy.charge_now` (volitelně `target_soc`, `duration` v min,
`low_tariff_only` — jen noční okna nízkého tarifu do konce noci),
`island_energy.stop_charging`, `island_energy.skip_tonight`, `island_energy.recompute`.
Tlačítko na dashboardu s vlastním cílem, např. na 80 % jen v nízkém tarifu:

```yaml
type: tile
entity: sensor.hybrid_energy_planner_status
name: Na 80 % v NT
tap_action:
  action: perform-action
  perform_action: island_energy.charge_now
  data:
    target_soc: 80
    low_tariff_only: true
```

**Nouzová pojistka** patří mimo integraci — když HA nebo integrace neběží, má
zafungovat sama. Doporučená automatizace:

```yaml
alias: FVE – AC IN pojistka
triggers:
  - trigger: numeric_state
    entity_id: sensor.pylontech_battery_id_512_nabijeni
    below: 15
actions:
  - action: switch.turn_on
    target:
      entity_id: switch.dub_0zd_fve_ac_in
```

Ještě spolehlivější je relé GX (start/stop podle SoC), které funguje i bez HA.
Pokud pojistka AC IN i vypíná, ať drží stejné šetrné pořadí: zapnout „Ignorovat
AC vstup“, počkat na odpojení GX (aktivní vstup ≠ `grid`, ~5–30 s), rozepnout
stykač, vypnout „Ignorovat AC vstup“.

### Karta Hybrid Energy Flow Card

Kartu přidáš přes výběr karet (**Hybrid Energy Flow Card**) a nakonfiguruješ v GUI editoru.
Nevyplněná čísla v editoru ukazují šedě výchozí hodnotu (např. 5000 W, 25 W)
a přepínače animace / sparklin jsou ve výchozím stavu zapnuté.
Ekvivalentní YAML:

```yaml
type: custom:fve-flow-card
title: Tok energie
pv:
  power: sensor.mppt_vykon_fotovoltaiky        # povinné
  energy_today: sensor.mppt_vynos_dnes
  energy_total: sensor.mppt_celkovy_vynos
  max_power_today: sensor.mppt_max_vykon_dnes
  voltage: sensor.mppt_napeti_fv
  current: sensor.mppt_proud_dc
  mppt_state: sensor.mppt_rezim
  mppt_switch: switch.mppt                     # ovládací tlačítko (s potvrzením)
  name: FVE panely                             # vlastní název panelu
  mppt_name: MPPT regulátor                    # vlastní název MPPT uzlu
battery:
  soc: sensor.baterie_nabijeni                 # povinné pro zobrazení baterie
  power: sensor.baterie_vykon                  # kladné = nabíjení (Victron)
  voltage: sensor.baterie_napeti
  current: sensor.baterie_proud
  temperature: sensor.baterie_teplota
  soh: sensor.baterie_zdravi
  runtime: sensor.baterie_odhadovana_vydrz
  cycles: sensor.fve_baterie_pocet_cyklu
  time_to_full: sensor.baterie_doba_do_nabiti
  capacity: sensor.baterie_kapacita
  nominal_voltage: 48                          # jmenovité napětí pro přepočet Ah → kWh (default 48)
  invert: false                                # true = kladné znamená vybíjení
  name: Baterie Pylontech                      # vlastní název baterie
inverter:
  power: sensor.multiplus_vystupni_vykon
  state: sensor.multiplus_stav
  voltage: sensor.multiplus_vystupni_napeti
  current: sensor.multiplus_vystupni_proud
  load_power: sensor.gx_kriticke_zateze        # celková ostrovní spotřeba (W)
  energy_today: sensor.dum_spotreba_dnes       # „Energie dnes" + LTS historie prognózy (5 dní)
  energy_yesterday: sensor.dum_spotreba_vcera  # model prognózy (Utility Meter last_period)
  days_in_service: sensor.fve_pocet_dni        # informační řádek
  fan_switch: switch.chlazeni_menice           # ovládací tlačítko ventilátoru
  name: MultiPlus-II
ac_in:                                         # AC IN měniče = nabíjení / průchod ze sítě (volitelné)
  power: sensor.multiplus_prikon_l1            # příkon ze sítě (W)
  active_input: sensor.gx_aktivni_vstupni_zdroj_ac   # grid / not_connected
  dc_power: sensor.multiplus_vykon_dc          # výkon se znaménkem, + = nabíjí (u Victronu AC strana)
  dc_current: sensor.multiplus_proud_dc        # DC proud (A, + = do baterie)
  dc_voltage: sensor.multiplus_napeti_dc       # DC napětí (V) — proud × napětí = energie do baterie
  energy_to_charger: sensor.multiplus_energie_z_ac_in_1_do_stridace  # kWh, total_increasing
  energy_passthrough: sensor.multiplus_energie_z_ac_in1_do_ac_out    # kWh, total_increasing
  floor: 0NP                                   # patro, přes jehož měření sítě je AC IN napájený
  phase: c                                     # jeho fáze (a / b / c)
grid:
  power: sensor.grid_ac_in_vykon               # když chybí, sečtou se patra
  phase_a: sensor.grid_ac_in_l1
  phase_b: sensor.grid_ac_in_l2
  phase_c: sensor.grid_ac_in_l3
  energy_total: sensor.grid_ac_in_energie
  name: Síť ČEZ
solcast:
  power_now: sensor.solcast_power_now
  remaining_today: sensor.solcast_remaining_today
  total_today: sensor.solcast_forecast_today
  total_tomorrow: sensor.solcast_forecast_tomorrow
  total_day3: sensor.solcast_forecast_day_3   # v Solcast často disabled by default
  total_day4: sensor.solcast_forecast_day_4
  total_day5: sensor.solcast_forecast_day_5
  total_day6: sensor.solcast_forecast_day_6
  total_day7: sensor.solcast_forecast_day_7
forecast:
  min_soc_pct: 10                               # jen bez integrace; s ní platí její „Minimální SoC“
floors:
  - name: 0NP
    grid_power: sensor.0np_grid_ac_out_vykon   # nepovinné, jinak součet fází
    grid_energy: sensor.0np_grid_ac_out_energie
    island_power: sensor.0np_fve_ac_out_vykon  # výkon z FVE na patře
    island_switchable: true                    # okruh FVE jde přepnout na síť (false = vždy z měniče)
    phase_a_entity: sensor.0np_grid_ac_out_l1
    phase_a_name: Pračka                       # vlastní název zásuvky/spotřebiče
    phase_a_icon: mdi:washing-machine
    phase_b_entity: sensor.0np_grid_ac_out_l2
    phase_b_name: Sušička
    phase_b_icon: mdi:tumble-dryer
    phase_c_entity: sensor.0np_grid_ac_out_l3
    phase_c_name: Sporák
    phase_c_icon: mdi:stove
options:
  max_flow_w: 5000      # výkon pro plnou rychlost animace
  deadband_w: 25        # pod tímto výkonem je linka „mrtvá"
  dots: 3               # počet světelných teček na lince
  min_duration: 1.4     # nejrychlejší oběh (s)
  max_duration: 6       # nejpomalejší oběh (s)
  animation: true
  floors_source: auto   # okruhy FVE pater: auto (podle výkonů) | fve | grid (ze sítě)
  # floors_source_entity: binary_sensor.okruhy_pater_ze_site  # stav přepínače (nepovinné)
back_button:
  enabled: true
  path: /lovelace/home  # prázdné = výchozí dashboard (/)
analysis:
  enabled: true         # tlačítko Analýza pod ZPĚT (default zapnuto)
  full_soc_pct: 99      # od jakého SoC je baterie „plná" (odhad nevyužité výroby)
```

### Barevné prahy (semafor)

Uzly FVE, baterie, měnič a grid podporují konfigurovatelné prahy — barva se
promítne do rámu uzlu, hlavní hodnoty a progress baru na spodku:

```yaml
pv:
  power: sensor.mppt_vykon
  yellow_from: 600      # pod 600 W červená
  green_from: 2000      # 600–2000 W žlutá, nad 2000 W zelená
  bar_max: 5000         # rozsah progress baru (default = options.max_flow_w)
battery:
  soc: sensor.baterie_nabijeni
  yellow_from: 15       # default 15 (pod = červená)
  green_from: 40        # default 40 (nad = zelená)
grid:
  power: sensor.grid_vykon
  yellow_from: 1500
  green_from: 2500
  severity_invert: true # vysoký odběr = špatný → obrácené barvy
```

Bez nakonfigurovaných prahů zůstává uzel ve výchozí barvě větve (zelená
ostrov / modrá grid). Baterie má prahy vždy (defaulty 15/40) a barví i ikonu
s fill podle SoC; progress bar u ní nahrazuje samotná ikona baterie.

Poznámky:

- **Historie** používá klouzavé okno posledních 48 hodin a pětiminutové průměry.
  Baterie zobrazuje SoC v %, ostatní numerické uzly výkon ve W. Klik na MPPT
  stav zůstává v nativním HA dialogu. Bez ApexCharts se nativní dialog použije
  automaticky jako fallback.
- **Solcast graf** je vystředěný na aktuálním čase: „Skutečnost" je reálný
  výkon FVE (`pv.power`, bez něj historie `solcast.power_now`) za posledních
  24 hodin, „Predikce" je přerušovaná křivka z `detailedForecast` — pokrývá
  celý dnešek od půlnoci i zítřek, takže jde porovnat i uplynulé hodiny.
  Hodnoty Solcastu se převádějí z kW na W.
- **Patra** jsou dynamický seznam — nové patro (např. 2NP, 1f) přidáš v editoru
  bez zásahu do kódu. Dokud patro nemá `island_power`, ostrovní tok se zobrazuje
  jen souhrnně z měniče a patrové ostrovní číslo je skryté.
- **Spoj ze sítě do patra** se kreslí jen u pater s gridovou větví
  (`grid_power` nebo aspoň jedna entita fáze). Patro jen s FVE spoj nemá
  a svislá linka sítě končí u posledního patra, které síť opravdu má.
  Fáze zapnuté jen přes „Zobrazit i bez entity" se za grid nepočítají.
  Bez nakonfigurovaných pater se toky do pater nekreslí vůbec.
- **Rozdělení patra**: pokud má patro `island_power`, box se svislou linkou
  rozdělí na levou FVE zónu a pravou grid zónu; šířky zón odpovídají počtu
  chipů na každé straně (1 FVE + 3 grid = 1:3). Bez FVE zabírají grid fáze
  celou šířku — jednofázové patro tak má jeden chip přes celý box.
  Hodnota FVE chipu je zelená, fáze modré; dlouhé názvy se zkrátí s „…"
  (plný název v tooltipu).
- **Okruhy FVE pater ze sítě** (`options.floors_source`): když jsou okruhy pater
  (`island_power`) ručně přepnuté na síť (např. panely pod sněhem), linky do nich
  vedou z boxu sítě místo z měniče, v barvě sítě. Hodnoty pater zůstávají, chip
  okruhu má ikonu sloupu a v hlavičce patra je „FVE ze sítě“. Měnič do pater nic
  nedává. `auto` (výchozí) to pozná sám: součet `island_power` pater je víc než
  1,3 × výkon měniče + 100 W (z měniče patra berou vždy méně, než dává, protože
  měnič napájí ještě něco navíc). Změna platí, až odhad vydrží 90 s. Při malých
  výkonech (patra i měnič pod 150 W) a v pásmu mezi prahy drží poslední stav.
  `fve` / `grid` stav pevně nastaví. Entita `floors_source_entity` (on / grid /
  síť = ze sítě, off / fve = z měniče) má v režimu `auto` přednost před odhadem.
  Okno Analýza podle toho dělí energii okruhů FVE pater (viz *Okno Analýza*).
  - **Patro, jehož okruh FVE zůstává na měniči** (např. zahradní domek), nastav
    `island_switchable: false` (v editoru patra *Okruh FVE lze přepnout na síť*).
    Kreslí se pak vždy z měniče, ve všech režimech. Do odhadu `auto` se nepočítá a
    jeho výkon se odečte od výkonu měniče. Když část pater jede ze sítě a část
    z měniče, má každý zdroj vlastní svislou linku.
- **Fáze bez vlastního názvu** se zobrazí jako L1/L2/L3 s ikonou `mdi:flash`.
- **Nedostupné entity** (`unavailable` / `unknown`) se zobrazí jako „—" a baterie
  zešedne — nevypadají jako 0 W / 0 %. Mini karta pak gauge vykreslí bez ručičky.
- **Vypnutá animace** (`options.animation: false`) ruší jen pulzující tečky;
  aktivní linky zůstávají barevné.
- **Aktivní chipy**: při |výkon| > 10 W se okraj chipu zvýrazní barvou fáze
  (L1/L2/L3) nebo FVE; pod prahem zůstane tlumený. Platí pro patra i AC-IN.
- **Grid (AC-IN)**: kompaktnější box než dřív; název sítě je malý titulek
  vpravo nahoře (stejný styl jako Solcast), ikona pylónu zůstává velká.
- **Ovládací tlačítka**: `inverter.fan_switch` zobrazí v panelu měniče chip
  Zapnout/Vypnout externí chlazení (přepíná rovnou, běžící ventilátor se točí),
  `pv.mppt_switch` zobrazí v panelu MPPT chip dole (přepnutí s potvrzením).
  Bez nakonfigurované switch entity se tlačítka nevykreslí.
- **Tlačítko nastavení**: ikonka ozubeného kolečka v pravém horním rohu karty
  přepne dashboard přímo do editačního režimu (HA URL param `?edit=1`) —
  ušetří průchod přes postranní menu. U panelového view s jedinou kartou se
  hned nabídne tužka pro úpravu konfigurace.
- **Tlačítko ZPĚT**: volitelné tlačítko pod měničem, případně pod tlačítkem
  Analýza (`back_button.enabled`).
  Cíl nastavíš v `back_button.path` (např. `/lovelace/home`); prázdná cesta
  vede na výchozí dashboard (`/`).
- **AC IN měniče (nabíjení ze sítě)** — sekce `ac_in`. Uzel sítě je hlavní
  přípojka domu; AC IN Victronu je zvlášť:
  - ve scéně se při příkonu na AC IN (nebo vstupu GX `grid`) ukáže modrý tok
    **síť → AC IN měniče**, v měniči řádek „AC IN … · nabíjí …“ a u baterie
    „▲ ze sítě …“ v barvě sítě — baterie se v tu chvíli nabíjí ze sítě, ne z FV,
  - když je AC IN napájený přes měření některého patra (`floor` + `phase`),
    jeho příkon se od té fáze a od patra odečte (jinak by patro ukazovalo
    i nabíjení měniče),
  - v Analýze se energie z AC IN (nabíječ + průchod) počítá jako **síť**:
    „Z FVE“ a soběstačnost jsou bez ní, v Patrech je samostatná položka
    **FVE – nabíjení ze sítě** (odečtená od patra, resp. z Neměřeno) a v DC
    bilanci uzel **Ze sítě (AC IN)** → baterie. Výroba FV (MPPT) se nemění.
- **Prognóza výdrže a nabíjení ze sítě** (s integrací FVE – energie a nabíjení (EK)):
  - tlačítko **PROGNÓZA** pod měničem otevře tabulku po dnech — **Ráno**
    (nejnižší SoC, než se baterie začne nabíjet z panelů), **Max** (nejvyšší SoC
    dne, u 100 % čas nabití) a **AC IN** (plánované nabíjení ze sítě v noci před
    daným dnem: kWh, čas a délka); čtvereček: zelená = nabije se na 100 %,
    oranžová = jen částečně, šedá = nenabíjí se, červená = ráno pod minimem,
  - blok **Nabíjení ze sítě** pod baterií: režim (*Automatický režim*, *Stínový
    režim*, *Nabíjí podle plánu* …), nejbližší plánované dobíjení („Další: dnes
    22:45–0:45“, „Dobije 4 kWh“), při nabíjení cíl a odhad konce a **příkon ze
    sítě** (jen když AC IN běží); s sekcí `ac_in` dnešní energie **nabíječ ·
    baterie · dům** a **celkem ze sítě** (přírůstek čítačů od půlnoci) a jedno
    tlačítko **Nabít teď** (dialog s cílem **50 / 80 / 100 %** — cíle pod
    aktuálním SoC jsou zašedlé — a volbou *Hned* — i ve vysokém tarifu, nebo
    *Jen v nízkém tarifu* — jen noční okna NT, jinak čeká a do rána skončí;
    automat zůstává zapnutý; u 100 % následuje balancování článků), během
    nabíjení jedno **Vypnout nabíjení**, při balancování **Ukončit balancování**
    se zbývajícím časem a rozdílem článků, při čekání na nízký tarif
    **Zrušit nabíjení na 80 %** (podle cíle)
    (po vypnutí se vrací k automatickému plánu). Automatické nabíjení (stínový
    režim) se zapíná jen v integraci (**Povolit automatické nabíjení**),
  - bez integrace se tlačítko ani blok nezobrazí,
  - `battery.capacity` může být v kWh, Wh nebo Ah; Ah se přepočte přes
    jmenovité napětí `battery.nominal_voltage` (default 48 V) — ne přes
    aktuální napětí, aby kapacita nekolísala s nabitím (400 Ah × 48 V = 19,2 kWh).
- Fullscreen: použij view `type: panel` s jedinou touto kartou
  (ukázka v `lovelace/fve_flow/fve-flow.yaml` v nadřazeném repu konfigurace).

### Okno Analýza

Tlačítko **ANALÝZA** pod měničem (pod ZPĚT a Prognózou, spodní hranou lícuje
s posledním patrem) otevře přehled za **24 h / Dnes / Včera / 7 / 14 / 30 / 60 / 90 dní** — výchozí je
klouzavých posledních 24 hodin. Karta k tomu nepotřebuje žádné nové entity —
bere ty, které už má, a jejich dlouhodobé statistiky z recorderu HA. Okno
zabírá skoro celou obrazovku (max. 1640 px), dva sloupce karet od šířky tabletu.

U **24 h** se plnění predikce Solcast počítá jen za dnešní část okna
(`detailedForecast` začíná o půlnoci).

- **Zdroje domu** — spotřeba z FVE (výstup měniče) vs. ze sítě, soběstačnost,
  průběh dne (u vícedenních období denní sloupce).
- **Patra** — tokový diagram FVE (měnič) a síť → patra + **Neměřeno**
  (hlavní dodávka − součet pater) a tabulka FVE / síť / celkem / podíl.
  Když patra naměří víc než hlavní měřák, okno upozorní na nesoulad měřáků.
  - **Okruhy FVE pater ze sítě:** energie okruhů FVE (`island_power` /
    `island_energy`) přepínatelných pater, která jela ze sítě, se počítá do
    sloupce Síť („z toho FVE“) a do Neměřeno sítě, ne do FVE. Kdy jely ze sítě,
    se určuje po hodinách: z historie `floors_source_entity`, jinak stejným
    pravidlem jako živá karta z hodinových průměrů výkonu pater a měniče (mezi
    prahy drží předchozí hodinu). Pevná volba `floors_source: fve | grid` platí
    zpětně pro celé zobrazené období, okno na to upozorní. Patra
    s `island_switchable: false` zůstávají FVE. Součty *Z FVE* a *Ze sítě* berou
    měnič a hlavní přípojku, ty se tím nemění. U *Ze sítě* je navíc „z toho
    okruhy FVE“.
- **FVE a predikce** — skutečná výroba vs. Solcast (`detailedForecast`, p50
  a pásmo p10–p90), plnění predikce, doba s plnou baterií a odhad možné
  nevyužité výroby (predikce − skutečnost v době, kdy SoC ≥ `full_soc_pct`).
  U minulých dní se porovnává s predikcí den předem. Pod grafem **heatmapa
  výroby po hodinách** (sloupce = dny, řádky = hodiny 4–22, barva = hodinový
  průměr výkonu FVE); hodiny s plnou baterií (hodinový průměr SoC ≥
  `full_soc_pct`, výchozí 99 %) jsou orámované — tam se výroba
  mohla omezovat. Heatmapy vždy odpovídají vybranému období (u 24 h dva
  sloupce Včera / Dnes jen s hodinami uvnitř okna).
- **MPPT · baterie · střídač** — DC bilance: FVE → baterie / střídač,
  baterie → střídač, střídač → dům a ztráty; účinnost, SoC min–max,
  ekvivalentní cykly, průběh výkonů a SoC. Blok **Baterie vs. spotřeba**:
  kapacita × počet dní, vybito, využití kapacity a kolik spotřeby z FVE
  pokryla baterie; u vícedenních období denní sloupce vybito vs. spotřeba z FVE
  s čárou kapacity baterie. Dole **heatmapa SoC po hodinách** (0–24 h):
  výrazné barevné přechody SoC — do `yellow_from` (15 %) červená, do
  `green_from` (40 %) sytá oranžová, 40–60 % přes fialovou k modré, 60–80 %
  k světle zelené, 80–100 % do tmavě zelené; hodiny s průměrným SoC ≥ 98 %
  mají navíc bílý rámeček.
- **Zatížení fází** (přes celou šířku, pro dimenzování měniče) — fáze sítě L1–L3
  (`grid.phase_a/b/c`, jinak součet fází pater) a výstup měniče složené nad
  sebou. **Špička současně** = nejvyšší součet 5min průměrů (spodní odhad),
  **Horní odhad** = nejvyšší součet 5min maxim fází (nemusela nastat
  současně); skutečný požadavek na měnič leží mezi nimi. U vícedenních období denní
  špičky. Nejpřesnější v 24 h / Dnes / Včera — krátké rázy statistiky vyhlazují,
  starší dny (> 10 dní) jsou jen hodinové.

Všechny grafy a heatmapy mají **bublinu s hodnotami** — po najetí myší nebo
klepnutí prstem (na dotyku jde i přejíždět po grafu) ukáže čas / den a hodnoty
všech řad (u skládaných i celkem, u výroby predikci a pásmo p10–p90, u heatmap
výrobu i SoC dané hodiny).

Zdroje hodnot (bere se první dostupný):

| Veličina | Zdroj |
| --- | --- |
| Dům z FVE | `inverter.energy_today` → integrál `inverter.load_power` / `power` → součet `island_energy` pater |
| Dům ze sítě | `grid.energy_total` → `grid.energy_today` → integrál `grid.power` / fází → součet `grid_energy` pater |
| Výroba FVE | `pv.energy_today` → `pv.energy_total` → integrál `pv.power` |
| Nabito / vybito | integrál `battery.power` (kladná / záporná část) |
| Patro | `island_energy` / `grid_energy` → integrál výkonu patra nebo fází |
| Predikce | Dnes atribut `detailedForecast`; minulé dny `total_today` po půlnoci z historie (záložně `total_tomorrow`) |

Poznámky:

- Hodnota s **„≈"** je odhad (integrál výkonu, mezery v datech, u starších
  dnů baterie jen hodinové průměry). Chybějící data = „—".
- Zdroje se doplňují **po dnech**: když má měřák kratší historii (např. Utility
  Meter založený před 11 dny), chybějící dny se dopočítají z dalšího zdroje
  v tabulce (typicky integrál výkonu). První, neúplný den nového měřáku se
  také bere z dalšího zdroje.
- **Neměřeno, nesoulad měřáků a DC bilance** se počítají jen ze dnů, kdy mají
  data všechny zúčastněné měřáky — okno pak napíše „za X z Y dní".
- Statistiky vznikají jen u entit se `state_class` (`measurement` u výkonu,
  `total_increasing` u energie).
- Recorder drží 5min statistiky standardně 10 dní — u delších období se starší část
  baterie počítá z hodinových průměrů. Historie predikce Solcast je omezená
  retencí recorderu (`purge_keep_days`).
- DC bilance předpokládá, že se baterie nabíjí jen z FVE a síť nevede přes
  střídač. Ztráty zahrnují vlastní spotřebu měniče, DC vedení i chyby měření.
- Dny se počítají podle časové zóny prohlížeče (má sedět s HA serverem).

## Hybrid Energy Flow Mini Card

Druhá karta ve stejném balíčku — kompaktní shrnutí pro hlavní dashboard
(nahrazuje např. samostatnou kartu „Solární výroba" + „Stav baterie").
Baterie je hlavní ukazatel jako půlkruhový gauge se semaforovými zónami,
po stranách spotřeba z FVE a ze sítě, pod ním (když FVE vyrábí) hlavičkové
hodnoty „Realita" vs. „Predikce" a lehký graf dnešního dne.
**Klik kamkoli na kartu** naviguje na velký Hybrid Energy Flow dashboard.

![Hybrid Energy Flow Mini Card — náhled](docs/preview-mini.png)

```yaml
type: custom:fve-flow-mini-card
title: Hybrid Energy Flow
battery:
  soc: sensor.baterie_nabijeni                 # povinné
  power: sensor.baterie_vykon                  # kladné = nabíjení (Victron)
  runtime: sensor.baterie_odhadovana_vydrz
  time_to_full: sensor.baterie_doba_do_nabiti
  invert: false
  charge_threshold_w: 25                       # default 25 — od kolika W se počítá "nabíjí"
  yellow_from: 15                              # default 15
  green_from: 40                               # default 40
  name: Baterie Pylontech
fve_load: sensor.gx_kriticke_zateze            # spotřeba z FVE — vlevo u gauge
fve_load_name: FVE                             # vlastní popisek vlevo (default FVE)
grid_power: sensor.grid_ac_in_vykon            # spotřeba ze sítě — vpravo u gauge
grid_name: síť                                 # vlastní popisek vpravo (default síť)
pv_power: sensor.mppt_vykon_fotovoltaiky       # „Realita" + graf dnešní výroby
solcast_power_now: sensor.solcast_power_now    # „Predikce"
solcast_total_today: sensor.solcast_forecast_today  # zdroj detailedForecast pro graf
chart_min_power_w: 50                          # default 50 — pod touto hodnotou aktuální výroby se graf skryje
navigation_path: /lovelace/fve-flow            # cesta velkého dashboardu
```

Poznámky:

- **AC IN měniče**: s `ac_in_power` se při nabíjení / průchodu ze sítě jeho
  příkon odečte od hodnoty FVE vlevo (zátěž v tu chvíli jede ze sítě).
- **Spotřeba FVE / síť**: `fve_load` a `grid_power` se zobrazí vlevo/vpravo
  vedle bateriového gauge. Popisky řídí `fve_load_name` / `grid_name`
  (default „FVE" / „síť"). Bez entity se daná strana nevykreslí — karta dává
  smysl i v noci, kdy spodní graf výroby zmizí.
- **Bez `apexcharts-card`** — graf je vlastní lehký SVG (žádná externí závislost).
- **Stav baterie**: pokud je vyplněné `battery.power`, zobrazí se pod názvem řádek
  „Nabíjení …" / „Vybíjení …" / „Klidový stav" s vektorovou šipkou nahoru/dolů
  (stejný styl jako nativní `mdi:arrow-up-bold` / `mdi:arrow-down-bold` v HA) —
  prahy řídí `battery.charge_threshold_w`.
- **Výdrž / doba do nabití**: `battery.runtime` se zobrazí vždy, `battery.time_to_full`
  jen dokud baterie nabíjí (výkon ≥ `battery.charge_threshold_w`, default 25 W — sniž,
  pokud chceš vidět dobu do nabití i při velmi slabém nabíjení).
- **Pruh energie baterie**: dole v boxu baterie „V baterii X kWh · z Y kWh“
  (SoC × kapacita) s pruhem v barvě SoC a ryskou na minimu SoC — s integrací
  FVE – energie a nabíjení (EK) její *Minimální SoC*, bez ní `forecast.min_soc_pct` (default 10 %). Jen když je známá kapacita
  (`battery.capacity` v kWh / Wh / Ah).
- **Graf jen při výrobě**: celá spodní sekce (hodnoty „Realita"/„Predikce" i graf) je
  vidět jen dokud aktuální výkon FVE ("Realita") dosahuje alespoň `chart_min_power_w`
  (default 50 W) — v noci nebo při zanedbatelné výrobě se úplně skryje (žádný
  placeholder text, žádné osamocené „0 W"), jakmile výroba znovu naběhne, sekce se
  zase objeví. Když je sekce skrytá, **celá karta se reálně zmenší** (ne jen
  posune obsah) — v masonry pohledu to funguje automaticky, v „sections"
  pohledu je potřeba mít u karty v editoru rozvržení výšku nastavenou na
  „Automaticky" (YAML: `grid_options: { rows: auto }`), jinak HA výšku karty
  natvrdo vynutí a prostor se neuvolní.
- **Graf „dnes"** kombinuje historii `pv_power` od půlnoci (plná plocha, zelená)
  a Solcast predikci z atributu `detailedForecast` (přerušovaná čára, žlutá),
  se svislou značkou aktuálního času.
- **Navigace**: bez `navigation_path` otevře klik jen nativní historii baterie
  (fallback), jinak přepne na zadaný dashboard stejným mechanismem jako
  tlačítko nastavení ve velké kartě.
- Konfiguruje se stejně přes GUI editor karty (výběr **Hybrid Energy Flow Mini Card**).

## Vývoj

```bash
npm install
npm run build      # custom_components/island_energy/frontend/fve-flow-card.js
npm run watch      # rebuild při změně
npm run typecheck

python3.14 -m venv .venv && .venv/bin/pip install -r requirements_test.txt
.venv/bin/pytest                 # jádro (bez HA) + integrace (HA test harness)
.venv/bin/pytest tests/core      # jen čisté jádro
.venv/bin/ruff check . && .venv/bin/ruff format --check .
```

Jádro výpočtů (`custom_components/island_energy/core/`) je čistý Python bez
importů HA: prognóza, plánovač, HDO a chlazení. Bundle karet v gitu není,
staví ho CI do zipu vydání.

## Vydání verze

1. Stejnou verzi zapiš do `custom_components/island_energy/manifest.json`
   a `package.json` (SemVer, předběžná verze např. `2.0.0-beta.1`).
2. Doplň nahoru do `CHANGELOG.md` sekci `## vX.Y.Z — RRRR-MM-DD`; z ní vznikne text
   vydání, který HA / HACS ukazuje v okně aktualizace.
3. Commit `Release vX.Y.Z: krátký popis`, `git tag vX.Y.Z`, push commitu i tagu.
4. Workflow **Release** zkontroluje verze, zbuildí karty do integrace, zabalí
   `island_energy.zip` a založí release (s pomlčkou v tagu jako předběžné vydání).

## Známá omezení

- Vlastní graf vyžaduje nainstalovanou `apexcharts-card`; bez ní se použije
  nativní HA historie.
- Export do gridu se nevizualizuje (ostrovní systém nedodává do sítě).
- Fáze jsou max. 3 na patro (A/B/C dle Shelly 3EM).
- Prognóza a plán jsou model: Solcast p50 a průměrný hodinový odběr posledních
  7 dní; víkend od všedního dne nerozlišuje a neví, že dnes bude spotřeba jiná.
  Bez long-term statistics u výkonu FV / baterie spadne profil odběru na výstup
  měniče nebo na záložní denní spotřebu.
- HDO z integrace EG.D zná jen dnešek a zítřek, další dny plánovač odhaduje
  podle zítřejšího rozpisu.
- Nouzovou pojistku (nízké SoC → AC IN) integrace nenahrazuje, nech ji jako
  automatizaci nebo relé GX.
- Analýza stojí na dlouhodobých statistikách HA: 5min data drží recorder
  standardně ~10 dní, starší dny jsou hodinové (špičky fází a nabíjení /
  vybíjení baterie jsou tam hrubší). Krátké rázy pod 5 min statistiky vyhlazují.
- DC bilance v Analýze předpokládá nabíjení baterie jen z FVE; když
  `inverter.energy_today` neměří přesně AC výstup měniče, vyjdou ztráty
  nereálně (např. 0 %).

## Autor

**[elvisek2020](https://github.com/elvisek2020)** — integrace a karta vznikly na míru
vlastní instalaci: ostrovní FVE na Victronu (MultiPlus-II 48/5000, SmartSolar
MPPT, Pylontech) + třífázový grid měřený přes Shelly po patrech. Licence MIT.
