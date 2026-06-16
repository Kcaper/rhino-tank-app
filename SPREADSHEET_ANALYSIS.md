# Rhino Tank Spreadsheet — Technical Map (REV 10, 2026-06-16)

Source: `/Users/johnpapenfus/Downloads/Rhino tank - REV 10 - 2026-06-16.xlsx`

This document is a granular, cell-level reference for porting the calculation engine to a web app. Every input, every formula and every cross-sheet dependency is captured. Cached values quoted below are the values stored in the file as of REV 10 (i.e. for the current input set: 8.05 m tall × 12-panel ring tank).

> **Important** — REV 10 contains a single broken reference (`'16 BRACKET PLATES'!G30 = '2 LITRES'!#REF!`) which propagates `#REF!` errors into 72 downstream cells, including the total mass in `9 BOM!I87`, the bracket wing-plate lengths in `16 BRACKET PLATES!E7:I25`, and the stability summary in `8 STABILITY!B22:D36`. See **Open Questions §6.1**.

---

## 1. TOP-LEVEL INPUTS

All user-entered values live on **`2 LITRES`** (the sheet named *2 LITRES* — the file's "1 START" sheet has no cells; it appears to be a cover/navigation page implemented with shapes that openpyxl does not see). A handful of secondary inputs live on `7 SANS 10160` (wind), `5 SLAB` (foundation geometry), `4 BOLTED JOINTS` (bolt sizes / spacings) and `6 SHUTTERS` (formwork). Everything that is computed in the rest of the workbook can be traced back to these.

### 1.1 Primary inputs on `2 LITRES`

| Cell | Label (col A) | Current value | Unit | Notes / valid range |
|------|---------------|---------------|------|---------------------|
| `F19` | (a) Length of plate as supplied by supplier | `2450` | mm | Raw plate length |
| `F20` | (b) Overlap with adjacent plates | `125` | mm | Horizontal overlap |
| `F21` | (c) Horizontal module | `=F19-F20` → `2325` | mm | Derived (not input, but adjustable) |
| `F22` | (d) Width of plate as supplied | `1200` | mm | Raw plate width |
| `F23` | (e) Overlap with plate above | `50` | mm | Vertical overlap |
| `F24` | (f) Vertical module | `=F22-F23` → `1150` | mm | Derived |
| `F25` | (g) Net capacity required by client | `500` | kL | The "target" volume |
| `F26` | (h) Selected tank height H | `8.05` | m | **Pick from rows 5..14 column B** of capacity table; must be one of `1.15, 2.30, 3.45, 4.60, 5.75, 6.90, 8.05, 9.20, 10.35, 11.50` m (i.e. an integer number of panel-rings) |
| `F27` | (i) Free board FB (top to overflow) | `100` | mm | |
| `F28` | (j) Top capacity level TCL | `=F26-F27/1000` → `7.95` | m | Derived |
| `F29` | (k) Outlet invert level IL = BCL | `400` | mm | |
| `F30` | (l) Useful water height | `=F28-F29/1000` → `7.55` | m | Derived |
| `F31` | (m) Number of panels per ring | `12` | panels | Trial-and-error; valid: `4, 6, 8, … 32` (even, mapped to columns C..Q in the capacity table) |
| `F32` | (n) Corresponding average diameter D | `=F31*F21/1000/PI()` → `8.880845…` | m | Derived |
| `F34` | (p) Density of liquid q | `1000` | kg/m³ | Water = 1000; can change for slurries |
| `F35` | (q) Min yield strength Fy of sheets | `355` | MPa | Steel grade |
| `F36` | (r) Ultimate tensile strength Fu of sheets | `470` | MPa | Steel grade |
| `F37` | (s) Ultimate tensile strength Fu of bolts | `800` | MPa | `800` for grade 8.8, `1000` for grade 10.9 |
| `F38` | (t) Minimum shell thickness | `2.5` | mm | ≥ 1.6 mm enforced by `H38` validator |

Range-validation messages already in the file:
- `H32`: warns when any required shell thickness exceeds 12 mm (steel-plate supply limit).
- `H35..H38`: text reminders / validators.

### 1.2 Secondary inputs (per-ring, on `4 BOLTED JOINTS`)

For each of the 10 possible panel-rings (rows 5..14) the user can override:

| Column | Symbol | Current value (all rings) | Unit | Notes |
|--------|--------|---------------------------|------|-------|
| `E` | `dhole` — hole diameter | `14` | mm | |
| `F` | `dbolt` — bolt diameter | `12` | mm | |
| `K` | `S1` — selected vertical bolt spacing | `50` | mm | |
| `V` | number of bolt columns | `2` (rings 1-3), `3` (rings 4-10) | – | 2 or 3 |
| `W` | bolt grade | `8.8` (rings 1-4), `10.9` (rings 5-10) | – | drives `Z` allowable shear |

### 1.3 Wind / SANS 10160 inputs (`7 SANS 10160`)

| Cell | Label | Current value | Unit | Choice |
|------|-------|---------------|------|--------|
| `C3` | Fundamental basic wind speed Vb,0 | `28` | m/s | 28 most of country; 32 Karoo; 36 Beaufort-West→Cradock strip |
| `C4` | Design life | `10` | yrs | |
| `C6` | Shape parameter K | `0.2` | – | SANS recommended |
| `C10` | Reference plane height z0 | `0` | m | 0/0/3/5 for terrain A/B/C/D |
| `C11` | Gradient height zg | `300` | m | 250/300/350/400 for A/B/C/D |
| `C12` | Cut-off height zc | (blank) | m | 1/2/5/10 for A/B/C/D — **currently empty**, see Open Questions §6.2 |
| `C15` | Terrain exponent α | `0.095` | – | 0.07/0.095/0.12/0.15 for A/B/C/D |
| `C17` | Min roughness cr(z)min | `0.85` | – | 0.92/0.85/0.73/0.71 for A/B/C/D |
| `C19` | Topography factor co(z) | `1` | – | 1 unless upwind slope > 3° |
| `C21` | Air density ρ | `1` | kg/m³ | 1.20/1.12/1.06/1.00/0.94 at 0/500/1000/1500/2000 m a.s.l. |
| `C26` | Pressure coefficient at α=0 cp0 | `1` | – | Per SANS Figure 29 |

### 1.4 Slab / formwork inputs

- `5 SLAB!B4` — extension of slab beyond tank diameter = `400` mm
- `5 SLAB!B10` — overlap of reinforcing mesh = `400` mm
- `5 SLAB!B12` — wastage from circular shape = `0.1` (= 10%)
- `5 SLAB!B15` — stool spacing both directions = `1.2` m
- `6 SHUTTERS!B6,B7` — shutterply dimensions (`2400 × 1200` mm)
- `6 SHUTTERS!B13` — connector length = `300` mm
- `6 SHUTTERS!B23` — peg diameter = `12` mm
- `6 SHUTTERS!B24` — peg spacing = `600` mm
- `6 SHUTTERS!B27` — peg depth into ground = `200` mm

### 1.5 Other engineering inputs (used elsewhere)

- `8 STABILITY!B2` — wind overturning load factor = `1.3`
- `8 STABILITY!B24` — mass-reduction load factor in wind = `0.9`
- `8 STABILITY!B31` — unit weight of concrete = `23` kN/m³
- `8 STABILITY!AC8` — allowable HD-bolt tensile stress = `400` MPa
- `8 STABILITY!AC22` — number of M12.7 bolts in upright plate of bracket = `10`
- `8 STABILITY!AC25` — allowable shear stress per bolt = `200` MPa
- `8 STABILITY!AC26` — bolt diameter for bracket-to-shell = `12.7` mm
- `8 STABILITY!B14, B15, B21` — dome forces W1, W2, and dome mass; **all zero** in this REV (tank has no dome) — see Open Questions §6.3.
- `18 FLOOR BRACKET!AD14, AD16` — HD anchor stud / nut size = `M24`
- `18 FLOOR BRACKET!E7, C17, A23` — floor-bracket plate dimensions (`100`, `200`, `125` mm)
- `20 WIND!C5` — front-zone half-angle = `30°`
- `20 WIND!C8` — triangular pressure reduction factor = `0.5`
- `20 WIND!C12` — F4 zone boundary angle = `98°`

---

## 2. TOP-LEVEL OUTPUTS

The user reads these out:

| Output | Where | Current value |
|--------|-------|---------------|
| **Net tank capacity** (kL) | `2 LITRES!F33` | `467.68` kL (= `93.5%` of 500 kL target, per `2 LITRES!J33`) |
| **Average diameter D** (m) | `2 LITRES!F32` | `8.881` m |
| **Number of panel-rings** | `15 RINGS&STIFFS!W3` | `7` rings (= H/vertical-module) |
| **Number of panels per tank** | `15 RINGS&STIFFS!W5` | `84` panels |
| **Required shell thickness per ring** (mm) | `3 SHELL!D4:D13` (calc) and `E4:E13` (selected) | top→bottom: `0.38→2.74` calc, all rounded up to `2.5–3.0` mm |
| **Panels per ring with bracket holes by thickness** | `3 SHELL!Z14:AI14` | for current tank: 48 panels of 2.5 mm |
| **Panels per ring without bracket holes by thickness** | `3 SHELL!AJ14:AS14` | 24 × 2.5 mm + 12 × 3 mm |
| **Total stiffener rings required** | `15 RINGS&STIFFS!W6` | `4` rings |
| **Total brackets** | `15 RINGS&STIFFS!W8` | `192` |
| **Stiffener thickness** | `3 SHELL!AE18` | `5` mm |
| **Total stiffener plates** | `3 SHELL!AE19` | `48` |
| **Slab thickness** | `5 SLAB!B7` | `200` mm |
| **Slab diameter** | `5 SLAB!B5` | `9.681` m |
| **Concrete volume** | `5 SLAB!B8` | `14.72` m³ |
| **Reinforcing mesh ref + qty** | `5 SLAB!B14, B13` | Ref `617`, `14` sheets |
| **Holding-down stud size / qty** | `18 FLOOR BRACKET!AD14, AQ2` | M24 × `12` studs |
| **Factor of safety vs wind overturning** | `8 STABILITY!B36` | currently `#REF!` (broken — should be > 1.5) |
| **HD-bolt uplift FOS** | `8 STABILITY!AC14` | `11.89` (OK) |
| **Bracket-bolt shear FOS** | `8 STABILITY!AC20, AC29` | `9.62 / 22.20` (OK) |
| **BOM total mass** | `9 BOM!I87` | currently `#REF!` (broken) |
| **Slab BOM total mass** | `9 BOM!I93` | `36 251 kg` |
| **Stiffener parent-plate count** | `14 STIFFENERS!J37` | `8` parent plates (3000×1500 mm) |
| **Bolt hole pattern per panel** | `11 PANEL!BF39 / BF40` | `140` holes (with brkt holes) / `136` (without) |

---

## 3. SHEET-BY-SHEET BREAKDOWN

### 3.1 Sheet **`1 START`**

**Purpose.** Cover / navigation sheet. **It contains no cells with values or formulas.** Almost certainly a graphical sheet (buttons, shapes, hyperlinks) — openpyxl ignores shapes and drawing primitives so they're invisible to the analysis tool. From a port perspective there is nothing to translate.

**Inputs / Outputs / Dependencies.** None.

---

### 3.2 Sheet **`2 LITRES`** — Capacity selection table + master input form

**Purpose.** Two-in-one sheet. Rows 1–15 are the **net-capacity lookup table** that lets the engineer eyeball which (diameter × height) combination matches the client's required volume. Rows 18–38 are the **master input form** where every primary value comes from. Every other sheet root-references `'2 LITRES'!F19..F38` (and the derived `F21, F24, F28, F30, F32`).

**Inputs.** See §1.1.

**Key formulas.**

Top capacity table (rows 3–14):

| Cell | Formula | Meaning |
|------|---------|---------|
| `C3..Q3` | `=ROUND($F$21/1000*C15/PI(),12)` | Average diameter for column n: `D = n_panels × horizontal_module / π` |
| `C15..Q15` | Constants `4, 6, 8, … 32` | Number of panels per ring for that column |
| `B5..B14` | `=F24/1000`, `=B(row-1)+F24/1000` | Cumulative tank height as panel-rings stack (1.15, 2.30 … 11.50 m) |
| `C5..Q14` | `=PI()/4*C$3^2*($B5-$F$27/1000-$F$29/1000)` | Useful volume kL = π/4 · D² · (H − FB − IL) |

The user reads off the row whose `B` value (height) and column whose `3` value (diameter) gives a capacity ≥ target, then enters those numbers in `F26` and `F31` respectively.

Derived inputs at the bottom of the form:

| Cell | Formula | Meaning |
|------|---------|---------|
| `F21` | `=F19-F20` | Horizontal module mm |
| `F24` | `=F22-F23` | Vertical module mm |
| `F28` | `=F26-F27/1000` | TCL m |
| `F30` | `=F28-F29/1000` | Useful water height m |
| `F32` | `=F31*F21/1000/PI()` | Average diameter D (m) |
| `F33` | `=PI()/4*F32^2*F30` | Net capacity kL |
| `J33` | `=F33/F25%` | % of client requirement |
| `H32` | `=IF(MAX('3 SHELL'!D4:D13)>12, "WARNING ...", "OK")` | Sanity check |

A merge oddity (`A1:P1` runs the headline title) and stray formula `AF5: =('2 LITRES'!F32*1000)^2*100089.818` appears in row 5 — this looks like a leftover from an old calculation. **See Open Questions §6.4.**

**Outputs.** F32 (diameter) and F26 (height) are the upstream entry points for *everything* downstream.

**Cross-sheet dependencies.** Inputs only; this sheet pulls from no other sheet (with the exception of `H32` reading back from `3 SHELL`).

---

### 3.3 Sheet **`15 RINGS&STIFFS`** — Stiffener-ring count lookup

**Purpose.** Tabulates how many *circumferential stiffener-rings* are required as a function of tank panel-ring count (1–10). Provides a per-tank summary in column W.

**Inputs.** None (entirely derived from `2 LITRES!F26, F24, F31`).

**Key formulas.**

| Cell | Formula | Meaning |
|------|---------|---------|
| `W3` | `='2 LITRES'!F26*1000/'2 LITRES'!F24` | Number of panel-rings = H / vertical-module = 7 |
| `C4..U4` | `='2 LITRES'!$F$31` | Panels per ring (constant) |
| `C5..U5` | `=Ci3*Ci4` | Panels per tank for each panel-ring scenario |
| `W6` | `=IF(W3<3,1,IF(W3=3,2,IF(W3=4,2,IF(W3=5,3,IF(W3=6,3,IF(W3>6,4))))))` | **Lookup**: stiffener-rings vs panel-rings |
| `C6..U6` | constants `1,1,2,2,3,3,4,4,4,4` | Same lookup as a horizontal table |
| `C7..U7` | `=Ci4*Ci6` | Stiffener plates per panel-ring count |
| `C8..U8` | `=Ci7*4` | Brackets = 4 per stiffener plate |

The stiffener-ring lookup is the **fixed rule**:

| Panel-rings in tank | 1 | 2 | 3 | 4 | 5 | 6 | 7+ |
|---|---|---|---|---|---|---|---|
| Stiffener-rings | 1 | 1 | 2 | 2 | 3 | 3 | 4 |

`D15:V60` columns hold visual placement labels (height of each stiffener ring × vertical module).

**Outputs.** `W6` (no. stiffener rings), `W7` (no. stiffener plates), `W8` (brackets).

**Cross-sheet dependencies.** Reads `2 LITRES!F26, F24, F31`. The values aren't read directly downstream — `3 SHELL` and `14 STIFFENERS` re-derive stiffener counts independently. **See Open Questions §6.5.**

---

### 3.4 Sheet **`3 SHELL`** — Per-ring shell-plate thickness + summary tables

**Purpose.** Sizes the shell plate for each of the 10 possible panel-rings (top→bottom), checks vertical compression against AWWA Eqn 5-2, picks an available thickness from a discrete list, and counts the panels-per-thickness for the BOM.

**Layout.**

- Columns `A..N` — 10 rows (one per panel-ring) with calculation + warnings
- Columns `O..X` — count of *all* panels of each available thickness (1.6/2/2.5/3/4/5/6/8/10/12 mm)
- Column `Y` — selector flag (1 if ring is "high enough up that it carries brackets")
- Columns `Z..AI` — panels **with bracket holes** of each thickness
- Columns `AJ..AS` — panels **without bracket holes** of each thickness
- Rows 17–30 — circumferential-stiffener thickness selection + dome compression check

**Key formulas (row 4 = top ring; same structure repeats rows 5..13):**

| Cell | Formula | Meaning / units |
|------|---------|---|
| `B4` | `=IF('2 LITRES'!F$26>=C4,1,0)` | Active flag (1 if this ring exists for the chosen H) |
| `C4` | `=ROUND('2 LITRES'!B5,2)` | Depth from top to bottom of this ring (m) |
| `D4` | `=TRUNC((C4-'2 LITRES'!F$28/1000)*'2 LITRES'!F$32*'2 LITRES'!F$34*9.81/2/'4 BOLTED JOINTS'!S5*'4 BOLTED JOINTS'!K5/('4 BOLTED JOINTS'!K5-('4 BOLTED JOINTS'!E5+2))*B4/1000,2)` | **Calculated thickness** `t_eqn` (mm). Plain English: `t = (head × D × ρ × g / 2) / σ_allow × S/(S-d-2) × 1mm`. Uses ring's water-head, diameter, density, gravity (9.81), allowable tensile stress S5 from `4 BOLTED JOINTS`, bolt spacing K5, hole diameter E5 +2 mm clearance. |
| `E4` | Nested IF picking from `{2.5, 1.6, 2, 2.5, 3, 4, 5, 6, 8, 10, 12}` | Snaps `D4` up to the next standard thickness ≥ F38 min |
| `F4` | `=INT(PI()*'2 LITRES'!F$32/'2 LITRES'!F$21*1000)*B4` | Panels in this ring (= round-down(π·D / horizontal_module)) = 12 |
| `G4` | `=103.4*(2/3)*(100*E4/('2 LITRES'!F$32*1000/2)*(2-(2/3)*(100*E4/('2 LITRES'!F$32*1000/2))))` | **AWWA Eqn 5-2** allowable compressive stress (MPa). Simplified `f_allow = 103.4 × (2/3) × x(2-2/3·x)` where `x = 100·t/R` |
| `H4` | `=15000*0.00689475728` → `103.42` | Max allowable stress (15 ksi → MPa, hardcoded) |
| `I4` | `=B4*(7850*E4*PI()*'2 LITRES'!F$32*1000*'11 PANEL'!BU$18/1000000000*9.81/(PI()*'2 LITRES'!F$32*1000*(E4+0.0000001)))` | Compressive stress on this ring from its own mass (MPa) — derives from ring's own weight ÷ horizontal cross-section. Density 7850 kg/m³ steel. |
| `J4` | `=I4*B4` (row 4); `=(J(n-1)+I(n))*B(n)` for n>4 | **Cumulative compressive stress** from all rings above |
| `K4` | `=+L$26*9.81/(PI()*'2 LITRES'!F$32*1000*(E4+0.0000001))*B4` | Compressive stress contribution from dome (uses dome mass at `L26`) |
| `L4` | `=K4+J4` | Total compressive stress |
| `M4` | `=IF(G4>H4,1,"")` | Warning 1 flag if `G > H` |
| `N4` | `=IF(L4>G4,"2","")` | Warning 2 flag |
| `O4..X4` | `=IF(E4=O$3,F4,0)` | Bucket the ring's panel count under the matching thickness column |
| `Y4` | `1` (top ring) / various lookups for others | "Has brackets" selector based on which ring number this is and whether tank height matches. Logic is a chain of `IF('2 LITRES'!F26 = '3 SHELL'!C(x), 1, 0)`. |
| `Z4..AI4` | `=Y_row * O_row` | Panels with brackets by thickness |
| `AJ4..AS4` | `=O_row - Z_row` | Panels without brackets by thickness |
| `O14..AS14` | `=SUM(...:13)` | Column totals fed into BOM |

Stiffener-thickness selection block:

| Cell | Formula | Meaning |
|------|---------|---|
| `Z17..AI17` | `=IF(Z3<5,5,Z3)*Z15` | Stiffener thickness = max(panel thickness, 5 mm) for each thickness column that exists |
| `AE18` | `=MAX(Z17:AI17)` | **Final stiffener thickness** = `5` mm (output) |
| `AE19` | `=SUM(Z14:AI14)` | **Total stiffener plates** = `48` (= panels-with-brackets total) |

Dome / vertical-compression check block (rows 26-30):

| Cell | Formula | Meaning |
|------|---------|---|
| `L26` | constant `0` | Dome mass (kg) — manually entered from companion "dome program" |
| `L27` | `='9 BOM'!I87` | Shell mass from BOM — **currently `#REF!`** |
| `L28` | `=SUM(L26:M27)` | Total mass |
| `L29` | `=L28*9.81/(MAX(E4:E13)*PI()*'2 LITRES'!F32*1000)` | Vertical compression in lower ring (MPa) |
| `L30` | `=MAX(G4:G13)` | Allowable compression — pulls highest allowable per ring |
| `O29` | `=IF(L29<=L30,"OK","VERTICAL COMPRESSION IS TOO GREAT")` | Sanity check |

**Outputs consumed downstream:**
- `E4:E13` → `4 BOLTED JOINTS!D5:D14` (each ring's selected thickness)
- `F4:F13` (panel counts) → `4 BOLTED JOINTS` indirectly, `9 BOM`
- `Z14:AS14` (panel-count-by-thickness) → `9 BOM!E4:E25`
- `AE18` (stiffener thickness) → `9 BOM!D29..D33`, `16 BRACKET PLATES!G32, W42, W46`, `14 STIFFENERS` calls
- `AE19` (stiffener plate count) → `9 BOM!E29`, `14 STIFFENERS!J36`
- `B4:B13` (ring-active flags) → `4 BOLTED JOINTS!B5:B14`, `16 BRACKET PLATES!C7..C25`

**Cross-sheet dependencies.** Reads `2 LITRES` (depth, diameter, density, height, min thickness), `4 BOLTED JOINTS!S5:S12, K5:K12, E5:E12` (allowable stress, bolt spacing, hole diameter), `11 PANEL!BU18` (panel width), `9 BOM!I87` (total mass for compression check).

---

### 3.5 Sheet **`4 BOLTED JOINTS`** — Per-ring bolted-joint design

**Purpose.** For each panel-ring, computes the tensile, shear and bearing stresses at the vertical bolted seam between panels and checks them against AWWA equations 5-3, 5-4, 5-5. Outputs the allowable tensile stress per ring (column S) which feeds back into the shell-thickness calculation on sheet `3 SHELL`.

This is a **highly iterative / coupled** computation: `3 SHELL!D4` depends on `4 BOLTED JOINTS!S5,K5,E5`, and `4 BOLTED JOINTS!D5` depends on `3 SHELL!E4`. The author has used a "+0.00000001" stabiliser on `D` to prevent division-by-zero when a ring is inactive.

**Inputs (row 5 = top ring; structure repeats rows 5..14):**

| Cell | Value | Meaning |
|------|-------|---|
| `E5` | `14` | Hole diameter mm |
| `F5` | `12` | Bolt diameter mm |
| `K5` | `50` | S1 vertical bolt spacing mm |
| `V5` | `2` (or 3 for rows 8+) | Number of vertical bolt columns |
| `W5` | `8.8` (or 10.9) | Bolt grade |

**Key formulas (row 5; same for rows 6..14):**

| Cell | Formula | Meaning / units |
|------|---------|---|
| `B5` | `=IF('2 LITRES'!F$26>=C5,1,0)` | Active flag |
| `C5` | `='3 SHELL'!C4` | Depth (m) |
| `D5` | `='3 SHELL'!E4*B5+0.00000001` | tshell (selected) (mm) |
| `G5` | `=(N5*224.8)/0.6/('2 LITRES'!F$35*145)/(D5*0.0394)*25.41` | **S2** min spacing per Eqn 5-3 (mm). Unit constants 224.8, 145, 0.0394, 25.41 are imperial-↔-metric conversions. |
| `H5` | `=IF(D5>0.0001,F5*2,0)` | **S3** min spacing per clause 5.5.1 = `2 × d_bolt` |
| `I5` | `=IF(G5>H5,G5,H5)` | **Smin** = max(S2, S3) |
| `L5` | `=(K5-E5)/K5%` | % of plate left on the bolt line (net section %) |
| `M5` | `=(C5-'2 LITRES'!F$28/1000)*'2 LITRES'!F$32*'2 LITRES'!F$34*9.81/D5/1000/2/(L5/100)*B5+1e-10` | **ft1** — tensile stress in plate at first bolt line (MPa). Formula: head × D × ρ × g / (2·t) / (S-d)/S |
| `N5` | `=M5/1000*(K5-E5)*D5/V5` | **P_shear** — shear force per bolt (kN) |
| `O5` | `=N5*1000/F5/D5` | **f_hole** — bearing stress on hole (N/mm²) |
| `P5` | `=0.6*'2 LITRES'!F$35*(1-0.9*1/V5+3*1/V5*F5/K5)` | **ft2** per AWWA Eqn 5-4: `0.6·Fy·(1 - 0.9r + 3r·d/s)` where `r = 1/n_columns` |
| `Q5` | `=0.6*'2 LITRES'!F$35` | Cap at `0.6·Fy` |
| `R5` | `='2 LITRES'!F$36*0.4` | **ft3** per Eqn 5-5: `0.4·Fu` |
| `S5` | `=MIN(P5:R5)` | **ft_allow** — ruling allowable tensile stress (MPa) — **fed back to `3 SHELL!D4`** |
| `T5` | `=F5/25.4*B5` | Bolt diameter in inches |
| `U5` | `=PI()/4*F5^2*0.75` | Stress area of bolt threaded portion (mm²) (0.75 = ASME thread factor) |
| `X5` | `=N5*1000/U5` | **f_shear** — shear stress in bolt (N/mm²) |
| `Y5` | `=IF(W5=8.8,800·0.6·0.9/2.2,…)` or `='2 LITRES'!F$37*0.6*0.9/2.2` | Allowable bolt shear (using fixed grade-stripping ratios) |
| `Z5` | `=IF(W5=8.8,200,IF(W5=10.9,250,0))` | **f_shear max** = `0.25 × Fu_bolt` (clause 5.6) |

Warning flags in columns AA..AG:

| Col | Test | Triggers |
|-----|------|---|
| `AA` | `IF(K<I,"1","")` | Warning 1: chosen spacing K1 < Smin |
| `AB` | `IF(V=1," ",IF(L>85,2,""))` | Warning 2: %plate > 85% with > 1 bolt column |
| `AC` | `IF(F>=E,3,"")` | Warning 3: bolt ≥ hole |
| `AD` | `IF(O>'2 LITRES'!F$35*1.35,4,"")` | Warning 4: bearing stress > 1.35·Fy |
| `AE` | `IF(X>Z,"5","")` | Warning 5: shear > allowable |
| `AF` | `IF('3 SHELL'!D>12,6,"")` | Warning 6: required thickness exceeds available |
| `AG` | bolt-size whitelist | Warning 8: bolt diameter not in supplier list `{10,12,12.7,14,16,20}` |

**Outputs consumed.** `S5..S14` (allowable tensile), `E5..E14, F5..F14, K5..K14, V5..V14` consumed by `3 SHELL` and `9 BOM` and the bracket plate sheet.

---

### 3.6 Sheet **`5 SLAB`** — Foundation slab design

**Purpose.** Sizes the round reinforced-concrete floor slab from tank diameter using a lookup table at rows 21–30. Outputs slab diameter, thickness, concrete volume, mesh-sheet count, mesh reference, and stool count.

**Inputs.** `B4=400 mm` (extension), `B10=400 mm` (mesh overlap), `B12=0.1` (wastage), `B15=1.2 m` (stool spacing).

**Lookup table (rows 21-30, columns C..Q corresponding to 4..32 panels):**

| Panels per ring | 4 | 6 | 8 | 10 | 12 | 14 | 16 | 18 | 20 | 22 | 24 | 26 | 28 | 30 | 32 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Diameter (m) | 2.96 | 4.44 | 5.92 | 7.40 | 8.88 | 10.36 | 11.84 | 13.32 | 14.80 | 16.28 | 17.76 | 19.24 | 20.72 | 22.20 | 23.68 |
| Slab thickness (mm) | 150 | 150 | 150 | 200 | 200 | 200 | 200 | 200 | 200 | 250 | 250 | 250 | 250 | 250 | 300 |
| Mesh REF | 515 | 515 | 515 | 617 | 617 | 617 | 617 | 617 | 617 | 888 | 888 | 888 | 888 | 888 | 888 |

(Rows 21..30 store the table; rows 25..29 are the C..Q diameters / thicknesses / mesh refs.)

**Key formulas.**

| Cell | Formula | Meaning |
|------|---------|---|
| `B3` | `='2 LITRES'!F32` | Diameter of tank |
| `B5` | `=B3+2*B4/1000` | Diameter of slab |
| `B6` | `=PI()/4*B5^2` | Area of slab (m²) |
| `B7` | `=IF(B3<=E25,E27,IF(B3<=K25,K27,L27))` | **Slab thickness lookup** — uses small / mid / large diameter band |
| `B8` | `=B6*B7/1000` | Concrete volume (m³) |
| `B11` | `=(6-B10/1000)*(2.5-B10/1000)` | Effective mesh coverage after overlap |
| `B13` | `=ROUNDUP(B6/B11*(1+B12)*2,0)` | Mesh sheets (×2 for top+bottom layers) |
| `B14` | nested IF using same diameter bands | Mesh REF lookup |
| `B16` | `=ROUNDDOWN(B6/B15/B15,0)` | Y10 stool count |

**Outputs.** `B5` (slab Ø) → `6 SHUTTERS`, `8 STABILITY`. `B7, B8, B13, B14, B16` → `9 BOM`.

**Cross-sheet dependencies.** Reads `2 LITRES!F32` only.

---

### 3.7 Sheet **`6 SHUTTERS`** — Slab formwork BOM

**Purpose.** Tallies the 9 mm shutterply panels, connector lengths and Y12 steel stakes needed to form the slab.

**Inputs.** Constants `B6=2400 mm, B7=1200 mm` (shutterply size), `B13=300 mm` (connector length), `B23=12 mm` (peg Ø), `B24=600 mm` (peg spacing), `B27=200 mm` (peg ground depth).

**Key formulas.**

| Cell | Formula | Meaning |
|------|---------|---|
| `B3` | `='5 SLAB'!B5` | Diameter of slab |
| `B4` | `=B3*PI()` | Circumference of slab |
| `B5` | `='5 SLAB'!B7` | Height of slab (mm) |
| `B8` | `=ROUNDDOWN(B7/B5,0)` | Lengths per shutterboard |
| `B9` | `=B4/(B6/1000)` | Lengths around outer shutter |
| `B10` | `=ROUNDUP(B9,0)` | Equivalent full lengths |
| `B14` | `=B6/B13` | Connectors per length |
| `B16` | `=ROUNDUP(B15/B14,0)` | Lengths required for connectors |
| `B19` | `=B16+B10` | Total lengths |
| `B20` | `=ROUNDUP(B19/B8,0)` | Total shutterboards |
| `B25` | `=B4/(B24/1000)` | Number of stakes |
| `B28` | `=B26+B27` | Stake length (mm) |
| `B29` | `=PI()/4*B23^2*B28/1e9*7860*B25` | Total mass of stakes (kg) |

**Cross-sheet dependencies.** Reads `5 SLAB!B5, B7`. Doesn't feed into BOM totals.

---

### 3.8 Sheet **`7 SANS 10160`** — Wind action (SANS code)

**Purpose.** Implements **SANS 10160-3 Wind Actions** to compute peak wind pressures on the cylindrical tank.

**Inputs.** See §1.3 (rows 3..21 — terrain, return period, air density, etc.). Note `C12` (cut-off height zc) is *empty* — see Open Questions §6.2.

**Key formulas.**

| Cell | Formula | Meaning |
|------|---------|---|
| `C5` | `=1/C4` | Annual probability of exceedance |
| `C7` | `=((1-K·ln(-ln(1-p)))/(1-K·ln(-ln(0.98))))^0.5` | Return-period probability factor c_prob |
| `C8` | `=C3*C7` | Basic wind speed Vb (m/s) |
| `C9` | `=C8*1.4` | Peak basic gust speed Vb,peak (m/s) — 1.4 = 3 s gust factor |
| `C13` | `='2 LITRES'!F26` | Height above ground = tank height |
| `C14` | `=IF(C13>C12,C13,C12)` | Height to use for terrain factor |
| `C16` | `=1.36*((C14-C10)/(C11-C10))^C15` | Calculated roughness factor cr(z) |
| `C18` | `=IF(C16>C17,C16,C17)` | Use the larger of calc'd vs min |
| `C20` | `=C19*C18*C9` | Peak wind speed vp(z) (m/s) |
| `C22` | `=0.5*C21*C20^2` | **Peak wind pressure qp(z)** (Pa) = ½ρv² |
| `C23` | `=15e-6` | Kinematic viscosity of air (m²/s) |
| `C24` | `='2 LITRES'!F32` | Diameter |
| `C25` | `=C24*C20/C23` | Reynolds number Re |
| `C27` | `=146.84*C25^-0.042` | Position of min pressure α_min (deg) — fitted to SANS Table 19 |
| `C28` | `=-3.332*LN(C25)+128.59` | Alternative α_min (log-fit) |
| `C29` | `=0.2341*LN(C25)-5.28` | Min pressure coefficient cp0,min — log-fitted to Table 19 |
| `C30` | `=405.56*C25^-0.084` | Flow separation angle αA (deg) — exp-fit |
| `C31` | `=-9.996*LN(C25)+265.7` | Alternative αA (log-fit) |
| `C32` | `=-0.132*LN(C25)+1.2861` | Base pressure coefficient cp0,h — log-fit |
| `C33` | `=C13*C24` | Reference area A_ref (m²) |
| `C35` | `=C26*C22` | Max positive pressure at front (we), Pa |
| `C36` | `=C29*C22` | Min pressure at α_min (we), Pa |
| `C37` | `=C32*C22` | Negative pressure α_A → 180° (we), Pa |

(Rows 38..56 are blank.)

The curve-fit equations in `C27..C32` are author-derived best fits to the SANS Table 19 data (see sheet `19 COEFFS` for the table). The fits are documented inline via cell comments: "equation based on data from table 19".

**Outputs.** `C35, C36, C37` → `20 WIND!C7, C25, C16/C24`.

**Cross-sheet dependencies.** Reads `2 LITRES!F26, F32`. (Implicit dependency on `19 COEFFS` data, but the table values are baked into the curve-fits — `7 SANS 10160` does not formulaically read `19 COEFFS`.)

---

### 3.9 Sheet **`8 STABILITY`** — Wind-overturning + HD-bolt stability check

**Purpose.** Final SANS check that the tank cannot overturn (or lift off the slab) in design wind. Two side-by-side analyses:
- Columns A..D: Overturning-moment FOS using moment of dome + shell mass × half-radius against wind moment.
- Columns AB..AE: HD anchor-bolt tensile check assuming 14 % of bolts resist all uplift, plus a parallel check for bracket-to-shell M12.7 bolts.

**Inputs.** See §1.5. Note `B14, B15, B21` are zero (no dome).

**Key formulas (overturning side):**

| Cell | Formula | Meaning |
|------|---------|---|
| `B2` | `1.3` | Wind LF |
| `B5` | `=B4/2` | Radius (m) |
| `B7` | `='20 WIND'!C10*B2` | F1 with LF (kN) |
| `B8` | `='20 WIND'!C41*2*B2` | F2x × 2 × LF |
| `B9` | `='20 WIND'!C30*B2*2` | F3x × 2 × LF |
| `B10` | `='20 WIND'!C17*B2` | F4 with LF |
| `B11` | `=SUM(B7:B10)` | Net lateral force (kN) |
| `B12` | `='2 LITRES'!F26/2` | Lever arm H/2 |
| `B13` | `=B11*B12` | Overturning moment from shell (kNm) |
| `B14, B15` | manual `0` | Dome force components W1, W2 |
| `B16, B17` | `=0.4244*'2 LITRES'!F32/2` | Dome force lever arms (kNm) |
| `B18` | `=(B16+B5)*B14+(B5-B17)*B15` | Overturning moment from dome (kNm) |
| `B19` | `=B18+B13` | Total overturning moment |
| `B22` | `='9 BOM'!I87` | Mass of shell — **currently `#REF!`** |
| `B23` | `=B22*9.81/1000` | Weight of shell (kN) |
| `B24` | `0.9` | Mass-reduction LF in wind |
| `B25` | `=B24*B23` | Wshell with LF |
| `B26` | `=B24*B21*9.81/1000` | Wdome with LF (=0 here) |
| `B27` | `=SUM(B25:B26)` | Total dead weight on shell |
| `B28` | `=B27*B5` | Righting moment from shell+dome |
| `B32` | `=B31*PI()/4*B29^2*B30/1000*0.9` | Self-weight of slab × 0.9 LF (kN) |
| `B33` | `=B29/2` | Lever arm of slab |
| `B34` | `=B33*B32` | Slab righting moment (kNm) |
| `B35` | `=B28+B34` | Total righting moment |
| `B36` | `=B35/B19` | **FOS = M_righting / M_overturning** |
| `D36` | `=IF(B36>1.5,"OK ...","DANGER...")` | Verdict |

**Key formulas (HD-bolt side):**

| Cell | Formula | Meaning |
|------|---------|---|
| `AC5` | `='2 LITRES'!F31` | HD bolts per tank = panels per ring (1 floor bracket per panel join) |
| `AC6` | `=0.14*AC5` | Effective bolts under tension (14% nominal upwind) |
| `AC8` | `400` | Allowable tensile stress (MPa) |
| `AC9` | `='18 FLOOR BRACKET'!AD14` | HD-bolt diameter = M24 |
| `AC10` | `=AC6*AC8*AC9^2*PI()/4/1000*0.75` | Allowable tensile force (kN), 0.75 = stress-area factor |
| `AC11` | `=B19` | Wind overturning moment |
| `AC12` | `=B4` | Lever arm ≈ diameter |
| `AC13` | `=AC11/AC12` | Uplift force on HD bolts (kN) |
| `AC14` | `=AC10/AC13` | FOS, with verdict in `AE14` |
| `AC16..AC20` | Horizontal-shear-on-HD-bolts version, using `AC25 = 200 MPa` shear allow | |
| `AC22..AC29` | Same logic for vertical M12.7 bolts in bracket upright plate | |

**Cross-sheet dependencies.** Reads `2 LITRES!F26, F31, F32`. `20 WIND!C10, C17, C30, C41`. `5 SLAB!B5, B7`. `18 FLOOR BRACKET!AD14`. `9 BOM!I87`.

---

### 3.10 Sheet **`9 BOM`** — Bill of materials

**Purpose.** Itemized BOM of every component the tank needs, with quantities and **mass per item** (cost columns G/H are zeros — pricing isn't filled in). Mass formulas use **steel density 7860 kg/m³** (note: SHELL sheet uses 7850 — see Open Questions §6.6).

**Block layout:**

| Rows | What |
|------|---|
| 4–13 | Panels **with** bracket holes (1.6 … 12 mm) |
| 16–25 | Panels **without** bracket holes (1.6 … 12 mm) |
| 27 | Backing plates |
| 29–30 | Circumferential stiffeners (formed) + parent plates |
| 33–36 | Bracket components: high-slot base, low-slot base, wings, triangle stiffeners |
| 39–48 | Bracket washers (1.6 … 12 mm) |
| 51–53 | Floor brackets: upright, base, triangle |
| 56–59 | Epoxy baking process tallies |
| 62–64 | M24 HD studs + nuts + heavy washers |
| 67–69 | M12 panel bolts + nuts + washers |
| 72–74 | M12 stiffener bolts + nuts + washers |
| 76 | Silicone sealant between panels |
| 78 | Liquid epoxy for anchor holes |
| 80 | Flexible sealant in circumferential slot |
| 82 | Fillet sealant between panel and floor |
| 84 | Magnesium anode |
| 86 | "Aquadam" poster |
| 87 | **Total mass** = `SUM(I3:I86)` — **currently `#REF!`** because of broken bracket-wings cells |
| 89–93 | Slab BOM (concrete, mesh, stools) → `I93 = 36 251 kg` |

**Key mass formulas (panels):**

| Cell | Formula | Meaning |
|------|---------|---|
| `B4..B25` | `='11 PANEL'!AK$1` → `2450` | Panel length (mm) |
| `C4..C25` | `='11 PANEL'!BU$18` → `1200` | Panel width (mm) |
| `D` | constant per thickness | Thickness (mm) |
| `E` | `='3 SHELL'!Z14..AS14` | Quantity (panels) |
| `I` | `=B*C*D/1e9*7860*E` | **Mass = vol(m³) × ρ_steel × qty** |

**Bracket washer formulas (e.g. row 41 — 2.5 mm bracket washer):**

```
B41 = '16 BRACKET PLATES'!N$14 = 48                    (washer outer Ø, mm)
D41 = IF(SUM('3 SHELL'!AB$5:AB$13)>0,'3 SHELL'!AB$3,0)  (2.5 mm if any ring uses that thickness)
E41 = IF(D41>0,'2 LITRES'!F$31,0)                       (panels per ring)
I41 = PI()/4*(B41^2-14^2)*D41/1e9*7860*E41             (washer mass)
```

**Bolt mass formulas (row 67 — panel bolts):**

```
B67 = MAX('3 SHELL'!E4:E13) + '9 BOM'!D27 + '9 BOM'!C67 + 2+2+5 = 27 mm  (bolt length)
C67 = '4 BOLTED JOINTS'!F5 = 12 mm                                       (bolt Ø)
D67 = PI()/4*C67^2*B67/1e9*7860                                          (mass of one bolt)
E67 = '11 PANEL'!BF39/2*SUM(E4:E13) + ('11 PANEL'!BF40/2)*SUM(E16:E25)   (qty bolts)
I67 = PI()/4*12.7^2*40/1e9*7860*E67                                      (total mass)
```

Note: the `I67` mass formula uses **hardcoded `12.7 mm × 40 mm`** instead of `C67` × `B67`. This appears to be an old / inconsistent hardcoding — see Open Questions §6.7.

**Sealant formulas (row 76):**

```
E76 = (PI()*'2 LITRES'!F32 * ('2 LITRES'!F26/('2 LITRES'!F24/1000) - 1)*50*1
       + '2 LITRES'!F26*1000*'2 LITRES'!F31*100*1) / 1e6
```

Translation: silicone litres = horizontal_runs (mm) × 50 mm² (cross-section) + vertical_runs (mm) × 100 mm² (cross-section), all ÷ 1e6 to litres. Then `I76 = E76*1.1` (10% safety factor).

**Anchor-hole epoxy (row 78):**

```
B78 = '18 FLOOR BRACKET'!AJ25  (200 mm depth)
C78 = '18 FLOOR BRACKET'!AF28  (40 mm Ø)
E78 = '2 LITRES'!F31 * PI() * (C78^2 - C62^2) * B78 / 1e6
       (panels × annular volume between drilled hole and stud)
```

**Concrete (row 90):** `E90 = '5 SLAB'!B8 = 14.72 m³`; `I90 = E90 × 2400 = 35 331 kg` (concrete density 2400 kg/m³ baked in).

**Outputs.** `I87` (total shell mass — broken), `I93` (slab mass = 36251 kg).

**Cross-sheet dependencies.** Reads from almost every sheet — see formulas above.

---

### 3.11 Sheet **`16 BRACKET PLATES`** — Stiffener-bracket geometry

**Purpose.** Specifies the wing-plate lengths, base-plate dimensions, hole positions and bracket counts for stiffener brackets. There are **four bracket columns per stiffener** (long-into-high-slot, short-into-high-slot, long-into-low-slot, short-into-low-slot). The sheet is dimensionally large (267 rows × 77 cols) because rows 100–267 hold large-area visual diagrams; the calculations all live in rows 1–100.

**Inputs (constants embedded in the sheet):**

| Cell | Value | Meaning |
|------|-------|---|
| `V5` | `20` | "L" constant (mm) |
| `T5` | `=G32*27` → `135` | (stiffener_thickness × 27) — `27` is a hardcoded shape coefficient |
| `P26` | `20` | (mm) |
| `R52` | `20` | (mm) |
| `N14` | `48` | Bracket-washer outer Ø |
| `F70` | `24` | (mm) |
| `F74` | `48` | (mm) |
| `E37, E42, E52, E64` | `25, 25, 75, 25` | Base-plate strip widths |
| `D50` | `=E37+E42+E52+E64` → `150` | Sum of base-plate strips |
| `W42` | `='3 SHELL'!AE18` → `5` | Wing-plate thickness = stiffener thickness |
| `K68` | `='4 BOLTED JOINTS'!E5` → `14` | Hole diameter for shell join |

**Key formulas (row 7 — ring 1 wings):**

```
E7 = (R$52 + P$26 - N$36 - N$57/2 + T5 + V5) * C7    (Column 1 length, mm)
   = (20 + 20 - 5 - #REF!/2 + 135 + 20) * 1 = #REF!
F7 = (AB$53 + X$28 - G$30/2 - B7 - G$32 + AD5 + AF5) * C7    (Column 2 length)
G7 = F7
H7 = E7
I7 = MAX(E7:H7)    (longest wing for laser-cut sizing)
```

The "#REF!" comes from `N$57 = G$30 = '2 LITRES'!#REF!`. Cell `G30` was clearly meant to be "thickness of silicone" but the source cell on `2 LITRES` has been deleted between revisions. **See Open Questions §6.1.**

Per-ring quantity formulas:

```
E8 = '2 LITRES'!$F$31 * $D8         (panels per ring × active flag)
D8 = 1, D10 = IF(D5<D11,0,1), D12 = IF(D5=D15,1,IF(D5>=D19,1)), D14 = IF(D5=D17,1,IF(D5=D19,1,0))
```

The `D` column (rows 8..26) is a lookup that determines which rings get brackets based on tank height. The pattern is: brackets go on every other ring on the upper half plus where stiffeners terminate. **The logic is hard to follow without the original engineer's notes — see Open Questions §6.5.**

Row 27 totals:

```
E27..H27 = SUM of columns above (E8+E10+...+E26)    (one per bracket column)
I27 = MAX(I7..I26)                                  (longest single wing) — currently #REF!
J27 = SUM(J7..J26) = 96                              (high-slot bases qty)
K27 = SUM(K7..K26) = 96                              (low-slot bases qty)
L27 = SUM(L7..L26) = 192                             (triangle stiffener qty)
```

**Outputs.** `D50` (base-plate length 150 mm), `F74` (washer Ø 48 mm), `N14` (bracket washer count 48), `J27, K27, L27` (qty), `I27` (longest wing — broken), `W42, W46` (thicknesses), `G32` (bracket plate thickness). Used by `9 BOM!B27..D27, B33..E36, B39..B48`.

**Cross-sheet dependencies.** Reads `2 LITRES!F31, F26, F24`, `3 SHELL!E4:E13, B4:B13, AE18`, `4 BOLTED JOINTS!E5`. **Single broken upstream cell: G30 → '2 LITRES'!#REF!.**

---

### 3.12 Sheet **`11 PANEL`** — Panel hole layout

**Purpose.** Computes the bolt-hole pattern dimensions for a single panel and the total holes per panel.

**Inputs (constants).** `M4=50`, `AR4=100`, `BL4=25`, `K6=25`, `Q6=325`, `Y6=600`, `AI6=250`, `AM6=250`, `AV6=600`, `BF6=325`, `BO6=25`, `J23=50`, `L35=25`, `N35=25`, `BI35=50`, `BO35=25` (all in mm — these are the dimensions on the panel drawing).

**Key formulas.**

```
AK1 = 23*AR4 + M4 + BI35 + K6 + BL4 = 2450 mm    (panel length)
Z2  = AK1/2 - K6 - L35 = 1175 mm                  (half panel less margins)
BR12 = 23*J23 = 1150 mm                            (= vertical module - overlap)
BU18 = 2*BO6 + BR12 = 1200 mm                      (panel width)
V36 = Z2 + AW2 = 2350 mm                            (length less corners)

Y39 = ('4 BOLTED JOINTS'!V$5 * 22 * 2) + 4 = 92    (panel-side bolt holes if 2 cols × 22 rows + 4 corners)
Y40 = ('4 BOLTED JOINTS'!V$5 * 22 * 2)      = 88   (same but no bracket holes)
AB39 = 48                                            (bracket holes - fixed for panels with brackets)
AB40 = 48                                            (constant)
BF39 = Y39 + AB39 = 140                              (total holes panel-with-brackets)
BF40 = Y40 + AB40 = 136                              (total holes panel-no-brackets)
```

**Outputs.** `AK1` (length 2450 mm), `BU18` (width 1200 mm), `BF39, BF40` (hole counts) all feed `9 BOM` and `3 SHELL`.

**Cross-sheet dependencies.** Reads `4 BOLTED JOINTS!V5` (number of bolt columns).

---

### 3.13 Sheet **`12 ASSEMBLY`**

**Purpose.** Looks like a *near-empty* sheet — only three computed cells. The sheet is heavily merged (lots of layout regions) but no data: probably a visual assembly drawing implemented in shapes.

**Cells.**

```
N3   = 25
BR3  = 37.5
BU10 = 23 * M20 = 0    (M20 empty)
BX15 = 2*BR3 + BU10 = 75
```

**Outputs.** None consumed elsewhere.

**Open question.** Why is `M20` empty? Was this a panel-thickness override field that was disabled? See §6.8.

---

### 3.14 Sheet **`13 BRACKET POSITIONS`**

**Purpose.** Legend / nomenclature sheet that names the four bracket columns ("Column 1: Long-Into-High-Slot", "Column 2: Short-Into-High-Slot", etc.) for the drawings. No calculations.

**Cells.** Only string labels — see dump file. Drives nothing downstream.

---

### 3.15 Sheet **`14 STIFFENERS`** — Polar coords for stiffener cut-out

**Purpose.** Produces polar coordinates (radius, angle) of every hole and corner of one circumferential stiffener plate, so the CNC laser can cut the stiffener from a flat parent plate. Also calculates the parent plate sizing.

**Key formulas.**

```
C29 = '2 LITRES'!F32 / 2 = 4.440 m                 (tank radius)
C27 = C29 + '16 BRACKET PLATES'!P26/1000 = 4.460   (inner stiffener radius)
C25 = C27 + '16 BRACKET PLATES'!R52/1000 = 4.480   (next out)
C23 = C25 + '16 BRACKET PLATES'!T5/1000 = 4.615    (outer)
C21 = C23 + '16 BRACKET PLATES'!V5/1000 = 4.635    (outermost corner)

N4  = 90 - DEGREES(925/1000/C29)   = 78.06°        (angle at hole "925 mm" from centreline)
N10 = 90 - DEGREES(1000/1000/C29)  = 77.10°
N14 = 90 - DEGREES(1175/1000/C29)  = 74.84°
N18 = 90 - DEGREES(1350/1000/C29)  = 72.58°
N24 = 90 - DEGREES(1375/1000/C29)  = 72.26°
J7  = 90 - DEGREES(325/1000/C29)   = 85.81°
```

The hardcoded distances `925, 1000, 1175, 1350, 1375, 325` mm are *chord distances* from the stiffener centreline to each hole / corner.

Parent-plate sizing (rows 30–37):

```
J31 = 2*C21*1000*COS(RADIANS(N24)) = 2825 mm       (parent-plate length)
J32 = (C21 - C27*SIN(RADIANS(N24)))*1000 = 387 mm  (parent-plate width)
J33 = (C21 - C27)*1000 = 175 mm                     (extra width per additional stiffener)
J34 = ROUNDDOWN((1500-J32)/J33, 0) = 6              (stiffeners per parent plate, 3000×1500)
J36 = '3 SHELL'!AE19 = 48                            (total stiffeners)
J37 = J36 / J34 = 8                                  (parent plates needed)
```

(Rows 2–30 are a polar coords table P2:R30 listing one row per cut feature.)

**Outputs.** `J31, J32, J37` → `9 BOM!B29, C29, E30`.

**Cross-sheet dependencies.** Reads `2 LITRES!F32`, `3 SHELL!AE19`, `4 BOLTED JOINTS!E5, F5`, `16 BRACKET PLATES!P26, R52, T5, V5`.

---

### 3.16 Sheet **`17 BACKING PLATE`**

**Purpose.** Specifies the small 150 × 100 mm backing plates that go between the panel and each bracket. Mostly drawing dimensions.

**Cells.**

```
A4 = '4 BOLTED JOINTS'!E5 = 14 mm          (hole Ø)
B5 = '4 BOLTED JOINTS'!F5 = 12 mm          (bolt Ø)
D4, E7, C7, D6, F9, G12, G14, G16, A13   = 100, 25, 25, 50, 25, 50, 50, 25, 150 mm (drawing dimensions)
V11 = '9 BOM'!E27 = 72                     (qty)
```

**Outputs.** `A13 = 150` (length) and `D4 = 100` (width) → `9 BOM!B27, C27` (backing-plate dimensions).

**Cross-sheet dependencies.** Reads `4 BOLTED JOINTS!E5, F5`, `9 BOM!E27`.

---

### 3.17 Sheet **`18 FLOOR BRACKET`**

**Purpose.** Specifies the floor brackets that bolt the bottom panel-ring to the slab and house the HD anchor stud. Includes the slot length that allows for thermal/hydraulic expansion of the tank.

**Key formulas.**

```
AQ2  = '2 LITRES'!F31 = 12                         (total floor brackets = panels per ring)
AA7  = ('2 LITRES'!F32)^2*'2 LITRES'!F34*9.81*'2 LITRES'!F26
        /200000000000/2/(MAX('3 SHELL'!E4:E13)/1000)/2*1000  = 2.595 mm
   (Radial bulge of tank wall as it fills — D²·ρ·g·H / (2·E·t·R) with E=200 GPa for steel)

C10  = '4 BOLTED JOINTS'!F5 = 12 mm                 (hole Ø for shell-bracket bolts)
AD14 = 24 mm                                         (M24 HD stud)
AD16 = 24                                            (M24 nut)
J17  = H17+H15+G12+H19+H21+H22+H23 = 250 mm         (upright plate height = sum of clearances)
AJ25 = IF(F32 < '5 SLAB'!F25, 150,
        IF(F32 < '5 SLAB'!L25, 200, 250))            (anchor-hole depth from slab thickness band)
F35  = AA7*6 + AD14 = 39.6 mm                        (HD-stud slot length: 6× expansion + bolt Ø)
```

Dimensions of sealant beds:

```
M17 × P17 = 30 × 30 mm   (filleted sealant cross-section between panel and floor)
M32 × P32 = 60 × 60 mm   (flexible sealant in circumferential slot)
AF28 = 40 mm              (anchor-hole drilled diameter)
```

**Outputs.** Consumed by `8 STABILITY!AC9`, `9 BOM!B51, C51, B52, B53, C63, B78, C78, B80, C80, D80, B82, C82, D82, AJ25`.

**Cross-sheet dependencies.** Reads `2 LITRES!F31, F32, F34, F26`, `3 SHELL!E4:E13`, `4 BOLTED JOINTS!F5`, `5 SLAB!F25, L25`.

---

### 3.18 Sheet **`19 COEFFS`** — SANS Table 19 raw data

**Purpose.** Lookup table from **SANS 10160-3 Table 19** ("Typical values for the pressure distribution around circular cylinders for different Reynolds number ranges and without end effects"). The values are **not directly referenced** by `7 SANS 10160` (which uses curve-fits) but should be retained for porting fidelity.

**Table contents.**

| Re | αA,min (deg) | αA (deg) |
|---|---|---|
| 500 000 | 85 | 135 |
| 2 000 000 | 80 | 120 |
| 10 000 000 | 75 | 105 |

| Re | Cp0,min | cp0,h |
|---|---|---|
| 500 000 | -2.2 | -0.4 |
| 2 000 000 | -1.9 | -0.7 |
| 10 000 000 | -1.5 | -0.8 |

Cells: `I17:K24`. No formulas, just constants.

**Note.** The curve-fits in `7 SANS 10160!C27..C32` are author-derived best fits to these six rows. A port could either keep the fits or interpolate the table linearly in `log(Re)` (the table is sparse so the fits are a reasonable engineering approximation).

---

### 3.19 Sheet **`20 WIND`** — Lateral wind force decomposition

**Purpose.** Takes the three pressure regimes from `7 SANS 10160!C35, C36, C37` and computes the four discrete lateral forces (F1, F2x×2, F3x×2, F4) and their lever arms, then sums to a total `C43`. The mental model is that the cylinder sees four pressure zones around its circumference (front, side-shoulder, side-suction, rear) and you compute the net horizontal force from each.

**Key formulas.**

| Cell | Formula | Meaning |
|------|---------|---|
| `C3` | `='2 LITRES'!F26` | Tank height |
| `C4` | `='2 LITRES'!F32/2` | Tank radius |
| `C5` | `30` | F1 zone half-angle (deg) |
| `C6` | `=2*C4*SIN(RADIANS(C5))` | Frontal width on 60° segment |
| `C7` | `='7 SANS 10160'!C35` | we max +ve (front) |
| `C8` | `0.5` | Reduction factor (triangular pressure) |
| `C9` | `=C7*C8` | Average front pressure |
| `C10` | `=C9*C6*C3/1000` | **F1** = avg_pressure × frontal_width × height (kN) |
| `C12, C13` | `98, 180` | F4 zone (rear) boundary & centreline |
| `C14` | `=C13-C12 = 82°` | Rear-zone half-segment |
| `C15` | `=2*C4*SIN(RADIANS(C14))` | Frontal width of F4 |
| `C16` | `=-'7 SANS 10160'!C37` | Pressure at rear (positive value) |
| `C17` | `=C16*C15*C3/1000` | **F4** (kN) |
| `C19..C28` | F3 zone — parabolic suction integration | |
| `C29` | `=C28*C23*C3/1000` | **F3** (kN) |
| `C30` | `=C29*COS(RADIANS(C19))` | **F3x** (lateral component) |
| `C32..C41` | F2 zone — triangular | |
| `C39` | `=C38*C3*C37/1000` | **F2** |
| `C41` | `=C39*COS(RADIANS(C40))` | **F2x** |
| `C43` | `=(C10+C17+C30*2+C41*2)*1.3` | **Total lateral overturning force × 1.3 LF** = `42.31 kN` (matches `8 STABILITY!B11`) |

**Outputs.** `C10, C17, C30, C41` (and `C43` as a check) → `8 STABILITY!B7, B10, B9, B8`.

**Cross-sheet dependencies.** Reads `2 LITRES!F26, F32`, `7 SANS 10160!C35, C36, C37`.

---

### 3.20 Sheet **`21 ASPECT RATIO`** — Reference table (informational only)

**Purpose.** A pedagogical comparison table showing six reference designs of 600-kL tanks at different aspect ratios (very squat 18.4×2.3 m through to very tall 6.5×18.4 m), with computed volumes, surface areas and qualitative advantages / disadvantages. **No live engineering output** — this is a brochure-quality reference for the user.

Six fixed rows. Columns: A = height, B = diameter, C = aspect ratio, D = type, E = volume, F = shell-area, G = floor-area, H = advantages text, P = disadvantages text. All formulas are trivial `=A*B`, `=PI()*B*A` etc.

**Outputs.** None consumed elsewhere.

---

### 3.21 Sheet **`22 PROTECTION`**

**Purpose.** **Empty sheet** (one blank cell A1, no formulas). Presumably a placeholder for future cathodic-protection / coating notes. Skip when porting.

---

## 4. CALCULATION DAG (high-level)

Below is the dependency flow. Read top-down (inputs flow downwards):

```
                ┌────────────────────────────────┐
                │   USER ENTERS ON `2 LITRES`    │
                │ • F19-F25  plate dimensions    │
                │ • F26      tank height H       │
                │ • F31      panels per ring     │
                │ • F27,F29  free board, IL      │
                │ • F34      density q           │
                │ • F35,F36  Fy, Fu of plate     │
                │ • F37      Fu of bolt          │
                │ • F38      min thickness       │
                └─────────┬──────────────────────┘
                          │
                          v
        ┌───────────────────────────────────────┐
        │ Derived geometry on `2 LITRES`         │
        │   F21 horiz module = F19-F20           │
        │   F24 vert module  = F22-F23           │
        │   F28 TCL  = F26-F27/1000              │
        │   F30 useful H = F28-F29/1000          │
        │   F32 diameter D = F31*F21/π/1000      │
        │   F33 capacity = π/4·D²·useful H       │
        └───────┬────────────────────────────────┘
                │
   ┌────────────┼──────────────────┬──────────────────┬────────────────────────────┐
   │            │                  │                  │                            │
   v            v                  v                  v                            v
┌──────────┐ ┌────────────┐  ┌──────────────────┐ ┌─────────────┐         ┌──────────────────────┐
│15 RINGS  │ │5 SLAB      │  │7 SANS 10160      │ │11 PANEL     │         │3 SHELL  ⟷ 4 BOLTED   │
│&STIFFS   │ │  slab Ø,   │  │  qp(z), cp0,h    │ │  hole count │   ┌─────│  JOINTS (coupled)    │
│  ring &  │ │  thickness,│  │  Re, alphas      │ │  AK1, BU18  │   │     │  ring-by-ring        │
│  stiff   │ │  mesh ref  │  └────┬─────────────┘ │  BF39, BF40 │   │     │  (D, E, S, K, V, F)  │
│  counts  │ └────┬───────┘       │               └─────┬───────┘   │     └────┬─────────┬───────┘
└────┬─────┘      │              v                      │           │          │         │
     │            v        ┌─────────────┐              │           │          │         │
     │       ┌─────────┐   │ 20 WIND     │              │           │          v         v
     │       │6 SHUT-  │   │  F1..F4,    │              │           │   ┌──────────┐ ┌───────────────┐
     │       │ TERS    │   │  C43 total  │              │           │   │14 STIFF- │ │16 BRACKET     │
     │       │  form-  │   └────┬────────┘              │           │   │ ENERS    │ │  PLATES       │
     │       │  work   │        │                       │           │   │  polar   │ │  wing lengths │
     │       │  BOM    │        v                       │           │   │  coords  │ │  bracket qty  │
     │       └─────────┘   ┌──────────────────┐         │           │   └────┬─────┘ │  base & tri   │
     │                     │ 8 STABILITY      │         │           │        │       └────┬──────────┘
     │                     │  FOS wind        │         │           │        │            │
     │                     │  FOS HD-bolt     │         │           │        │            │
     │                     │  FOS bracket     │         │           │        │            │
     │                     └─────────┬────────┘         │           │        │            │
     │                               │                  │           │        │            │
     │                               │      ┌───────────┘           │        │            │
     │                               │      │                       │        │            │
     │                               v      v                       v        v            v
     │                              ┌────────────────────────────────────────────────────────┐
     └─────────────────────────────▶│ 9 BOM   panel counts, bracket parts, fasteners,         │
                                    │         sealants, slab concrete & mesh, totals (I87)   │
                                    └────────────────────────────────────────────────────────┘
                                                          │
                                                          │ (feedback)
                                                          v
                              `9 BOM!I87` → `3 SHELL!L27` (mass for compression check)
                                          → `8 STABILITY!B22` (mass for righting moment)

(Side-only reference sheets: 17 BACKING PLATE, 18 FLOOR BRACKET, 19 COEFFS,
 13 BRACKET POSITIONS, 21 ASPECT RATIO, 22 PROTECTION.)
```

**Key cyclical paths to watch for during port.**

1. **Shell ↔ Bolted-joints**: `3 SHELL!D4..D13` (calculated required thickness) reads `4 BOLTED JOINTS!S5..S14` (allowable tensile stress), while `4 BOLTED JOINTS!D5..D14` (selected thickness) reads `3 SHELL!E4..E13` (selected thickness). Because Excel resolves this by iteration on cached values, the port must either:
   - Compute `S` first (it only depends on Fy and Fu, not on `t`), then solve for `t` directly, **or**
   - Run a fixed-point iteration.

   Inspection shows `S5..S14` is independent of `t` (it's `MIN(P,Q,R) = MIN(0.6·Fy(...), 0.6·Fy, 0.4·Fu)`). So the apparent cycle is actually a *false* cycle — pick `t` after computing `S`.

2. **BOM → Shell/Stability**: `9 BOM!I87` (total mass) feeds back into `3 SHELL!L27` and `8 STABILITY!B22`. The web app must compute BOM **after** the shell/stiffener decisions, then **re-evaluate** the compression and overturning checks. Excel does this in one pass by storing the cached value.

---

## 5. CONSTANTS & MAGIC NUMBERS

Catalogue of every hardcoded constant in formulas, with cell of origin:

| Constant | Cell(s) | Meaning |
|---|---|---|
| `9.81` | `3 SHELL!D4, I4; 4 BOLTED JOINTS!M5; 8 STABILITY!B23, B26; 18 FLOOR BRACKET!AA7; 9 BOM!I90` | Gravity m/s² |
| `7850` | `3 SHELL!I4` | Steel density (kg/m³) used in SHELL compression calc |
| `7860` | `9 BOM!I4..I36, I51..I53, D62, I67..I74; 6 SHUTTERS!B29` | Steel density (kg/m³) used in BOM masses — **inconsistent with 7850 in SHELL** |
| `2400` | `9 BOM!I90` | Concrete density (kg/m³) |
| `103.4` | `3 SHELL!G4..G13` | Reference compressive stress = `15000 × 0.00689475728` MPa (i.e. 15 ksi → MPa). This is the AWWA Eqn 5-2 ceiling. |
| `15000 × 0.00689475728` | `3 SHELL!H4..H13` | Same as above, hardcoded again as 15 ksi → 103.4214 MPa |
| `0.00689475728` | `3 SHELL!H4..H13` | psi → MPa conversion |
| `224.8` | `4 BOLTED JOINTS!G5..G14` | N → lbf conversion (1 kN = 224.8 lbf) |
| `145` | `4 BOLTED JOINTS!G5..G14` | MPa → psi conversion (1 MPa = 145 psi) |
| `0.0394` | `4 BOLTED JOINTS!G5..G14` | mm → inch conversion (1 mm = 0.03937 in) |
| `25.41` | `4 BOLTED JOINTS!G5..G14` | inch → mm (1 in = 25.4 mm), with a typo? — see Open Questions §6.10 |
| `25.4` | `4 BOLTED JOINTS!T5..T14` | mm → inch |
| `0.75` | `4 BOLTED JOINTS!U5..U14; 8 STABILITY!AC10, AC17` | Stress-area factor for bolt threaded portion (= 0.75 of nominal Ø² area) |
| `0.6` | `4 BOLTED JOINTS!P, Q, Y5..Y14; G5..G14` | AWWA: `0.6·Fy` allowable, and `0.6·0.9/2.2` bolt factors |
| `0.9` | `4 BOLTED JOINTS!P5..P14, Y5..Y14` | AWWA Eqn 5-4 factor |
| `0.4` | `4 BOLTED JOINTS!R5..R14` | AWWA Eqn 5-5: `0.4·Fu` |
| `2.2` | `4 BOLTED JOINTS!Y5..Y14` | Safety factor on `0.6·0.9·Fu_bolt` |
| `0.25` | `4 BOLTED JOINTS!Z5..Z14` | Bolt allowable shear = `0.25·Fu_bolt` |
| `1.35` | `4 BOLTED JOINTS!AD5..AD14` | Bearing-stress warning threshold = `1.35·Fy` |
| `85` | `4 BOLTED JOINTS!AB5..AB14` | %plate warning threshold (%) |
| `0.4244` | `8 STABILITY!B16, B17` | Dome force lever-arm coefficient (≈ 4/(3π)·2 = centroid of hemisphere, or similar) |
| `1.3` | `8 STABILITY!B2; 20 WIND!C43` | Wind LF (overturning) per SANS |
| `0.9` | `8 STABILITY!B24` | Mass reduction LF in wind |
| `0.14` | `8 STABILITY!AC6, AC23` | "14% of bolts resist uplift" — author's assumption for upwind sector |
| `400` | `8 STABILITY!AC8` | Allowable HD-bolt tensile stress (MPa) |
| `200` | `8 STABILITY!AC25` | Allowable bolt shear stress (MPa) |
| `12.7` | `8 STABILITY!AC26; 9 BOM!I67..I74` | Imperial 1/2" bolt diameter (mm) — used in mass calcs |
| `23` | `8 STABILITY!B31` | Unit weight of concrete (kN/m³) |
| `1.4` | `7 SANS 10160!C9` | 3-second-gust conversion factor |
| `1.36` | `7 SANS 10160!C16` | Terrain roughness coefficient (SANS) |
| `0.98` | `7 SANS 10160!C7` | 50-year reference probability for cprob |
| `15e-6` | `7 SANS 10160!C23` | Kinematic viscosity of air (m²/s) |
| `0.5` | `7 SANS 10160!C22; 20 WIND!C8` | Half-rho-v² and triangular reduction |
| `2.595 mm`, formula | `18 FLOOR BRACKET!AA7` | Radial bulge formula — `D²·q·g·H / (200 GPa / 1e9 / 2 / t_max)` (E=200 000 MPa baked in as `200000000000`) |
| `6` | `18 FLOOR BRACKET!F35` | Slot allows 6× the calculated bulge to expand |
| `1.1` | `9 BOM!I76, I78, I80, I82` | 10% safety / wastage on sealants & epoxy |
| `12.7^2*40` | `9 BOM!I67..I74` | **Hardcoded** bolt dimensions for bolt-mass calc (see Open Questions §6.7) |
| `5 mm` | `3 SHELL!Z17..AI17` | Minimum stiffener thickness |
| `27` | `16 BRACKET PLATES!T5` | Bracket length multiplier on stiffener thickness (geometry from drawing) |
| `22` | `11 PANEL!Y39, Y40` | Number of bolt-rows per panel column |
| `4`, `0` | `11 PANEL!Y39, Y40` | Extra corner-bracket holes vs none |
| `48` | `11 PANEL!AB39, AB40` | Number of bracket bolt-holes per panel (constant) |
| `0.85` | `4 BOLTED JOINTS!AB5..AB14` | %plate threshold |
| `1.5` | `8 STABILITY!D36` | FOS threshold for "safe against overturning" |

---

## 6. OPEN QUESTIONS — items to clarify before porting

### 6.1 Broken reference `'16 BRACKET PLATES'!G30 = '2 LITRES'!#REF!`

This single dangling reference propagates `#REF!` through 72 downstream cells, including the most important outputs:

- `3 SHELL!L27..L30, O29` — vertical compression check unusable
- `8 STABILITY!B22..B36, D36` — overturning FOS verdict missing
- `9 BOM!B35, I35, B36, I36, I87` — total mass missing
- `16 BRACKET PLATES!E7..I25, I27, N57, N81, X81` — wing-plate lengths missing

`'16 BRACKET PLATES'!G30` is labelled "THICKNESS OF SILICONE" in cell `A30` of the same sheet. The intended source cell on `2 LITRES` has been deleted. The user needs to either:
- Re-create that cell on `2 LITRES` (probably a new input like `F39 = silicone thickness mm`), or
- Replace `G30` with a hardcoded value (e.g. 3 mm).

**Action for port:** add an input `silicone_thickness_mm` (default ~3 mm) to the input schema.

### 6.2 SANS 10160 `C12` (cut-off height zc) is empty

Cell `C12` on `7 SANS 10160` is supposed to hold the SANS cut-off height (1/2/5/10 m for terrain A/B/C/D). It's blank in REV 10. Downstream `C14 = IF(C13>C12, C13, C12)` still works because `C13 = 8.05 m` is always larger than any of the four valid options — so the missing value happens not to break anything. **But for a 1.5 m squat tank it would.** The port must require a value here.

### 6.3 Dome inputs all zero

`8 STABILITY!B14, B15, B21` (dome forces W1, W2 and dome mass) are all zero. `3 SHELL!L26` (dome mass) is also zero. The comments mention "input from coefficients page in dome program" — implying there is a separate companion dome workbook. **The current tank evidently has no dome.** Confirm whether the web app needs to:
- Support a dome from day 1, or
- Assume open-top tank initially.

### 6.4 Stray formula `2 LITRES!AF5 = (F32*1000)^2 * 100089.818`

A leftover formula in the capacity table area, value = `7.89e12`. Doesn't feed anything. Confirm it can be deleted.

### 6.5 Stiffener-ring placement logic on `16 BRACKET PLATES!D8..D26`

The `D` column lookups (`D10 = IF(D5<D11,0,1)`, `D12 = IF(D5=D15,1,IF(D5>=D19,1))`, etc.) encode which panel-rings get brackets, but the logic is highly conditional on the tank height equalling specific multiples. The relationship to `15 RINGS&STIFFS!W6` (the canonical stiffener-ring lookup) is unclear — they could disagree.

For the current 7-panel-ring tank (`F26 = 8.05 m`):
- `15 RINGS&STIFFS!W6` says **4 stiffener-rings**
- `16 BRACKET PLATES!D8+D10+D12+D14+...+D26` summed = **3 active** (rings 1, 2, 3, 4 = 1+1+1+1+0+0+0+0+0+0 = 4)

So they agree for the current case. But the formulas are fragile. **Port should re-derive bracket positions from a single source-of-truth.**

### 6.6 Inconsistent steel density (7850 vs 7860)

`3 SHELL!I4..I13` uses `7850 kg/m³`. `9 BOM!I4..I36, I51..I53, D62, I67..I74` and `6 SHUTTERS!B29` use `7860 kg/m³`. Difference is 0.13% — pick one for the port. (SABS / ISO standard is 7850.)

### 6.7 Inconsistent bolt-mass formulas in `9 BOM`

`9 BOM!D67 = PI()/4 * C67^2 * B67 / 1e9 * 7860` uses the formula's own variables (`C67 = 12 mm`, `B67 = 27 mm`).
But `9 BOM!I67 = PI()/4 * 12.7^2 * 40 / 1e9 * 7860 * E67` **ignores** D67 and uses **hardcoded `12.7 × 40 mm`**.

Same pattern in I68, I69, I72, I73, I74. The "12.7 × 40" is a wrong-sized bolt mass (12 mm × 27 mm should give a different mass). The total panel-bolt mass is therefore over-estimated by a factor of `(12.7² × 40) / (12² × 27) = 6452 / 3888 ≈ 1.66×`.

**Port should use the actual `D67`-style formula consistently.**

### 6.8 `12 ASSEMBLY` near-empty

`12 ASSEMBLY!M20` is empty so `BU10 = 23*M20 = 0`. The sheet seems half-broken or vestigial. Confirm whether anything in it is needed.

### 6.9 `22 PROTECTION` empty

Probably future placeholder. Confirm.

### 6.10 Unit-conversion `25.41` vs `25.4`

`4 BOLTED JOINTS!G5..G14` uses `25.41` (one extra hundredth) while `T5..T14` uses `25.4`. Likely a typo — inch-to-mm should be exactly `25.4`. Port should use `25.4`.

### 6.11 What the four "bracket columns" actually are

The legend on `13 BRACKET POSITIONS` shows Columns 1..4 = (Long/Short) × (HighSlot/LowSlot). The naming is critical for matching the per-row formulas on `16 BRACKET PLATES`. For the web app's BOM output, choose human-friendly names ("upper-outer", "upper-inner", "lower-outer", "lower-inner" or similar) and document the mapping.

### 6.12 References to other drawings / files

- `3 SHELL!D26` mentions "dome program" (separate workbook).
- `8 STABILITY!B22` comment mentions "BOM" but in fact reads `'9 BOM'!I87` which is the in-workbook BOM.
- `9 BOM!K71..K90` are all "SEE PAGE 'XXX' FOR MORE DETAILS" — they reference *internal* sheets (not external files). OK.
- The "Aquadam poster" on `9 BOM!A86` is a deliverable (printed sign for the tank's exterior), not a calculation input.

### 6.13 Bolted-joint per-ring inputs are repeated

`4 BOLTED JOINTS!E5..E14, F5..F14, K5..K14` (hole, bolt, spacing) are entered separately for each of 10 rings but in REV 10 are *identical* (`14, 12, 50`). The form likely allows engineers to override per ring (e.g. larger bolts on the bottom ring), but the web UI could collapse this to a single set of defaults + per-ring overrides.

### 6.14 No defined names / named ranges

The workbook has **zero** named ranges. Every reference is by `'Sheet'!Cell`. This makes the port simpler (no name resolution needed) but means there is no canonical "panels_per_ring" identifier — the port must define its own.

### 6.15 The `START` sheet content

`1 START` has no cells but column `A` has explicit row-/column-dimension entries (`A48` row, `A` column), suggesting it once had content. Probably contains shape buttons for "Print BOM", "Open SHELL sheet", etc. (Excel macro/shape navigation). **Not portable** — replace with the web app's navigation UI.

---

## 7. RECOMMENDED PORT STRATEGY

Given the analysis above, a clean web-app implementation could:

1. **Inputs page** mirroring §1 (24 primary fields + per-ring overrides + wind/site fields). Validate ranges as the spreadsheet does (e.g. min thickness ≥ 1.6 mm, panels-per-ring ∈ {4, 6, 8, …, 32}, height ∈ multiples of vertical-module).
2. **Stage 1 — geometry**: derive F21, F24, F28, F30, F32, F33.
3. **Stage 2 — shell**: for each active ring, compute allowable tensile S (independent of t), then minimum t from hydrostatic head, snap up to standard thickness from `{1.6, 2, 2.5, 3, 4, 5, 6, 8, 10, 12}`, check vertical compression vs AWWA Eqn 5-2. No iteration needed.
4. **Stage 3 — bolted joints**: per-ring P_shear, f_hole, f_shear with all 8 AWWA warnings.
5. **Stage 4 — stiffeners**: ring count from `15 RINGS&STIFFS` lookup, plate count + thickness from `3 SHELL`, parent-plate sizing from `14 STIFFENERS`.
6. **Stage 5 — brackets**: wing-plate lengths from `16 BRACKET PLATES` (using a non-broken silicone-thickness input).
7. **Stage 6 — slab**: lookup from `5 SLAB`.
8. **Stage 7 — wind**: implement `7 SANS 10160` curve fits exactly (or upgrade to log-log interpolation of `19 COEFFS`).
9. **Stage 8 — BOM**: assemble all components, computing mass with **consistent steel density 7850** and **consistent bolt formulas**.
10. **Stage 9 — stability**: feed BOM mass back into overturning + HD-bolt checks (single back-pass, no iteration).
11. **Outputs page** showing the §2 deliverables.

Sheets that can be **dropped** from the port: `1 START`, `12 ASSEMBLY` (drawing-only), `13 BRACKET POSITIONS` (legend), `17 BACKING PLATE` (drawing dimensions can become constants), `21 ASPECT RATIO` (informational reference), `22 PROTECTION` (empty).

Sheets that should become **lookup tables / constants** in code: `5 SLAB!C21:Q29` (slab table), `15 RINGS&STIFFS!C3:U8` (stiffener-ring count), `19 COEFFS` (SANS Table 19), `21 ASPECT RATIO` (if user reference is needed).

Sheets that become **calculation modules** in code: `2 LITRES` (inputs+geometry), `3 SHELL`, `4 BOLTED JOINTS`, `6 SHUTTERS`, `7 SANS 10160`, `8 STABILITY`, `9 BOM`, `11 PANEL`, `14 STIFFENERS`, `16 BRACKET PLATES`, `18 FLOOR BRACKET`, `20 WIND`.

---

*End of report.*
