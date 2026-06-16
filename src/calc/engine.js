// Calculation engine — port of the Rhino Tank Excel sizing tool.
// Stages 1..9 run as a single forward pass (no iteration required, see analysis §0).
//
// All input/output units are spelled out below each step.

const C = require('../constants');
const {
  stiffenerRingCount,
  snapPlateThickness,
  slabFor,
  airDensityAt,
} = require('../lookups');

const TERRAIN_PRESETS = require('../inputs').TERRAIN_PRESETS;

const PI = Math.PI;

function round(x, n = 2) {
  const f = Math.pow(10, n);
  return Math.round(x * f) / f;
}

// =============================================================================
// STAGE 1: GEOMETRY
// =============================================================================
function geometry(i) {
  const horizontalModule = i.plateLength - i.horizontalOverlap;          // mm  (F21)
  const verticalModule = i.plateWidth - i.verticalOverlap;               // mm  (F24)
  const topCapacityLevel = i.tankHeight - i.freeboard / 1000;            // m   (F28)
  const usefulWaterHeight = topCapacityLevel - i.outletInvert / 1000;    // m   (F30)
  const diameter = (i.panelsPerRing * horizontalModule) / 1000 / PI;     // m   (F32)
  const panelRingCount = Math.round((i.tankHeight * 1000) / verticalModule); // # panel-rings high (15 RINGS&STIFFS!W3)
  // Gross capacity at top capacity level
  const grossCapacityKL = (PI / 4) * diameter * diameter * topCapacityLevel;
  // Net capacity = useful water column
  const netCapacityKL = (PI / 4) * diameter * diameter * usefulWaterHeight;
  const pctOfRequired = (netCapacityKL / i.capacityRequired) * 100;

  return {
    horizontalModule,
    verticalModule,
    topCapacityLevel,
    usefulWaterHeight,
    diameter,
    panelRingCount,
    grossCapacityKL,
    netCapacityKL,
    pctOfRequired,
  };
}

// =============================================================================
// STAGE 2: SHELL — per-ring plate thickness
// =============================================================================
//
// For each of up to 10 panel-rings (top → bottom), compute:
//   depth (m), required thickness (mm), selected thickness (mm), warnings.
// Formula from `3 SHELL!D` (AWWA):
//   t = head × D × ρ × g / 2 / σ_allow × S / (S - d_hole - 2)
// where head is measured from the top capacity level down to the bottom of the ring.
//
// Note: 4 BOLTED JOINTS!S (allowable tensile stress) depends only on Fy/Fu/ring-geometry,
// not on t, so we can resolve in one pass.
function shellRings(i, geom) {
  const rings = [];
  const ringDepthM = geom.verticalModule / 1000; // each ring is 1 vertical-module deep
  for (let n = 0; n < 10; n++) {
    const ringNumber = n + 1;
    const depthFromTop = (ringNumber) * ringDepthM; // bottom-of-ring depth (m) from tank top
    const active = i.tankHeight >= depthFromTop - 1e-9 ? 1 : 0;
    const ring = i.rings[n];

    // Allowable tensile stress for this ring (from BOLTED JOINTS sheet)
    // We need to compute this before t because t depends on it
    // ft2 = 0.6 · Fy · (1 - 0.9·r + 3·r·d_bolt/S),  r = 1/V
    // ft3 = 0.4 · Fu
    // S_allow = MIN(ft2, 0.6·Fy, ft3)
    const r = 1 / ring.boltColumns;
    const ft2 = 0.6 * i.fySheet * (1 - 0.9 * r + 3 * r * ring.boltDia / ring.boltSpacingV);
    const ft2cap = 0.6 * i.fySheet;
    const ft3 = 0.4 * i.fuSheet;
    const sAllow = Math.min(ft2, ft2cap, ft3);
    // Head above the bottom of the ring (m).
    // Mirrors `3 SHELL!D4` which is `C - F28/1000`. F28 is already metres, so the
    // /1000 makes head ≈ depthFromTop (overdesigns by ~freeboard, conservative).
    // We replicate the spreadsheet so the porting matches the engineer's reference.
    // To "fix" the bug to engineering-correct head, use:
    //   const head = Math.max(0, depthFromTop - i.freeboard / 1000);
    const head = Math.max(0, depthFromTop - geom.topCapacityLevel / 1000);
    // Required thickness (mm) — AWWA Eqn 5-2 from `3 SHELL!D`
    let tReq = 0;
    if (active && head > 0 && sAllow > 0) {
      tReq = (head * geom.diameter * i.liquidDensity * C.g)
             / 2
             / sAllow
             * ring.boltSpacingV / (ring.boltSpacingV - (ring.holeDia + 2))
             * 1 / 1000; // × 1 mm / 1000 from formula's unit conversion
      // The spreadsheet uses TRUNC(... ,2)
      tReq = Math.floor(tReq * 100) / 100;
    }
    // Selected thickness — snap up to standard, ≥ minShellT
    const tSel = active ? (snapPlateThickness(tReq, i.minShellT) ?? null) : null;
    // Panels in this ring = INT(π·D / horizontal_module). Matches the spreadsheet
    // `INT(PI()*F32/F21*1000)`. Work in mm consistently to avoid FP truncation
    // (e.g. 12.0 → 11.99999 → INT = 11).
    const panelCount = active
      ? Math.floor(PI * geom.diameter * 1000 / geom.horizontalModule + 1e-9)
      : 0;

    // AWWA Eqn 5-2 allowable compressive (MPa)
    // f_allow = 103.4 × (2/3) × x × (2 - (2/3)x),  x = 100t/R
    const radiusMm = geom.diameter * 1000 / 2;
    const fAllowComp = tSel ? 103.4 * (2 / 3) * (100 * tSel / radiusMm)
        * (2 - (2 / 3) * (100 * tSel / radiusMm))
      : 0;
    const fAllowMax = 15000 * 0.00689475728; // 103.42 MPa

    rings.push({
      ringNumber,
      active: !!active,
      depthFromTop: round(depthFromTop, 2),
      head: round(head, 3),
      sAllow: round(sAllow, 2),
      tReqMm: round(tReq, 2),
      tSelectedMm: tSel,
      panelCount,
      fAllowCompMPa: round(fAllowComp, 2),
      fAllowMaxMPa: round(fAllowMax, 2),
      compressionExceedsMax: fAllowComp > fAllowMax,
    });
  }
  return rings;
}

// =============================================================================
// STAGE 3: BOLTED JOINTS — per-ring bolt design
// =============================================================================
function boltedJoints(i, geom, shellResults) {
  return shellResults.map((s, n) => {
    if (!s.active || !s.tSelectedMm) {
      return { ringNumber: s.ringNumber, active: false };
    }
    const ring = i.rings[n];
    const head = s.head;
    const t = s.tSelectedMm;
    const D = geom.diameter;

    // S2 — Min spacing per Eqn 5-3 (mm)
    // (N × 224.8) / 0.6 / (Fy × 145) / (t × 0.0394) × 25.41
    // N is shear force per bolt — but we need that too. Approximate by ft1 formula:
    const netSectionPct = (ring.boltSpacingV - ring.holeDia) / ring.boltSpacingV;
    const ft1 = (head * D * i.liquidDensity * C.g / t / 1000 / 2) / netSectionPct;
    const pShearKn = ft1 / 1000 * (ring.boltSpacingV - ring.holeDia) * t / ring.boltColumns;
    const s2 = (pShearKn * 224.8) / 0.6 / (i.fySheet * 145) / (t * 0.0394) * 25.41;
    const s3 = ring.boltDia * 2;
    const sMin = Math.max(s2, s3);
    const fHoleNmm2 = pShearKn * 1000 / ring.boltDia / t;
    // Stress area of bolt threaded portion (mm²) — 0.75 ASME thread factor
    const stressArea = (PI / 4) * Math.pow(ring.boltDia, 2) * 0.75;
    const fShearNmm2 = pShearKn * 1000 / stressArea;
    // Allowable bolt shear (MPa) — 0.25 × Fu_bolt per clause 5.6
    const allowBoltShear = 0.25 * i.fuBolt;

    // Warnings
    const warnings = [];
    if (ring.boltSpacingV < sMin) warnings.push('1: spacing K < Smin');
    if (ring.boltColumns > 1 && netSectionPct * 100 > 85)
      warnings.push('2: net section > 85% with multiple bolt columns');
    if (ring.boltDia >= ring.holeDia) warnings.push('3: bolt ≥ hole');
    if (fHoleNmm2 > i.fySheet * 1.35) warnings.push('4: bearing > 1.35 Fy');
    if (fShearNmm2 > allowBoltShear) warnings.push('5: shear > allowable');
    if (t > 12) warnings.push('6: required thickness exceeds 12 mm');
    if (![10, 12, 12.7, 14, 16, 20].includes(ring.boltDia))
      warnings.push('8: bolt diameter not in supplier list');

    return {
      ringNumber: s.ringNumber,
      active: true,
      ft1Mpa: round(ft1, 2),
      pShearKn: round(pShearKn, 3),
      s2: round(s2, 2),
      s3: round(s3, 2),
      sMin: round(sMin, 2),
      fHoleNmm2: round(fHoleNmm2, 2),
      fShearNmm2: round(fShearNmm2, 2),
      allowBoltShearMpa: round(allowBoltShear, 2),
      warnings,
    };
  });
}

// =============================================================================
// STAGE 4: STIFFENERS
// =============================================================================
function stiffeners(geom, shellResults) {
  const ringCount = stiffenerRingCount(geom.panelRingCount);
  const activeShellRings = shellResults.filter(r => r.active);
  const maxPanelThickness = activeShellRings.reduce(
    (m, r) => Math.max(m, r.tSelectedMm || 0), 0
  );
  const stiffenerThickness = Math.max(5, maxPanelThickness); // formula AE17/AE18
  const stiffenerPlates = ringCount * geom.panelRingCount;   // approx; spreadsheet uses panels-with-brackets total
  return {
    ringCount,
    stiffenerThicknessMm: stiffenerThickness,
    stiffenerPlateCount: stiffenerPlates,
  };
}

// =============================================================================
// STAGE 5: BRACKET PLATES (simplified — full geometry deferred)
// =============================================================================
function brackets(geom, stiff) {
  const bracketsPerStiffener = 4;
  const totalBrackets = bracketsPerStiffener * stiff.stiffenerPlateCount;
  return {
    bracketsPerStiffener,
    totalBrackets,
    siliconeThicknessMm: C.siliconeThickness, // resolved open question
  };
}

// =============================================================================
// STAGE 6: SLAB
// =============================================================================
function slab(geom) {
  const slabDiameter = geom.diameter + 2 * (C.slabExtension / 1000); // m
  const area = (PI / 4) * slabDiameter * slabDiameter;               // m²
  const lookup = slabFor(geom.diameter);
  const thicknessMm = lookup.thickness;
  const meshRef = lookup.meshRef;
  const concreteVolume = area * thicknessMm / 1000;                  // m³
  const effectiveMesh = (6 - C.meshOverlap / 1000) * (2.5 - C.meshOverlap / 1000);
  const meshSheets = Math.ceil(area / effectiveMesh * (1 + C.circularWastage) * 2);
  const stoolCount = Math.floor(area / (C.stoolSpacing * C.stoolSpacing));

  return {
    slabDiameterM: round(slabDiameter, 3),
    areaM2: round(area, 2),
    thicknessMm,
    meshRef,
    concreteVolumeM3: round(concreteVolume, 2),
    meshSheets,
    stoolCount,
  };
}

// =============================================================================
// STAGE 7: WIND / SANS 10160
// =============================================================================
function wind(i, geom) {
  // Resolve terrain preset, overriding zc with confirmed default
  const preset = TERRAIN_PRESETS[i.terrainCategory] || TERRAIN_PRESETS.D;
  const z0 = preset.z0;
  const zg = preset.zg;
  const zc = preset.zc; // already correct per the preset (Cat D = 10)
  const alpha = preset.alpha;
  const crMin = preset.crMin;
  const rho = airDensityAt(i.altitude, C.airDensityByAltitude);
  // Probability factor cprob
  const p = 1 / i.designLife;
  const K = i.shapeK;
  const num = 1 - K * Math.log(-Math.log(1 - p));
  const den = 1 - K * Math.log(-Math.log(0.98));
  const cprob = Math.sqrt(num / den);
  const vb = i.basicWindSpeed * cprob;
  const vbPeak = vb * 1.4;
  const z = i.tankHeight;
  const zUse = z > zc ? z : zc;
  const crCalc = 1.36 * Math.pow((zUse - z0) / (zg - z0), alpha);
  const cr = Math.max(crCalc, crMin);
  const vp = i.topographyFactor * cr * vbPeak;
  const qp = 0.5 * rho * vp * vp; // Pa
  const aRef = z * geom.diameter;

  // Reynolds number and curve fits
  const nu = 15e-6;
  const Re = geom.diameter * vp / nu;
  const alphaMin = 146.84 * Math.pow(Re, -0.042);   // deg
  const cp0Min = 0.2341 * Math.log(Re) - 5.28;
  const alphaA = 405.56 * Math.pow(Re, -0.084);     // deg
  const cp0h = -0.132 * Math.log(Re) + 1.2861;
  // Peak external pressures (Pa)
  const weFront = i.cp0 * qp;
  const weMin = cp0Min * qp;
  const weBack = cp0h * qp;

  return {
    rho: round(rho, 3),
    cprob: round(cprob, 4),
    vbMs: round(vb, 2),
    vbPeakMs: round(vbPeak, 2),
    zc, z0, zg, alpha, crMin,
    zUseM: round(zUse, 2),
    crCalc: round(crCalc, 3),
    cr: round(cr, 3),
    vpMs: round(vp, 2),
    qpPa: round(qp, 1),
    aRefM2: round(aRef, 2),
    Re: round(Re, 0),
    alphaMinDeg: round(alphaMin, 1),
    cp0Min: round(cp0Min, 3),
    alphaADeg: round(alphaA, 1),
    cp0h: round(cp0h, 3),
    weFrontPa: round(weFront, 1),
    weMinPa: round(weMin, 1),
    weBackPa: round(weBack, 1),
  };
}

// =============================================================================
// STAGE 8: BILL OF MATERIALS — mass roll-up (simplified)
// =============================================================================
function bom(i, geom, shellResults, stiff, slabRes) {
  const RHO = C.steelDensity; // 7860 — confirmed
  // Panel masses by thickness
  const panelMassByT = {};
  for (const r of shellResults) {
    if (!r.active || !r.tSelectedMm) continue;
    const t = r.tSelectedMm;
    const panelVolM3 = i.plateLength * i.plateWidth * t / 1e9;
    const mass = panelVolM3 * RHO * r.panelCount;
    panelMassByT[t] = (panelMassByT[t] || 0) + mass;
  }
  const totalPanelMass = Object.values(panelMassByT).reduce((a, b) => a + b, 0);
  // Stiffener mass (approx — uses parent-plate scale)
  const stiffMass = stiff.stiffenerPlateCount
    * (i.plateLength * i.plateWidth * stiff.stiffenerThicknessMm / 1e9) * RHO;

  // Bolt mass — confirmed dimensions 12 × 30 mm
  const oneBoltVol = (PI / 4) * Math.pow(C.boltDiameter, 2) * C.boltLength / 1e9;
  const oneBoltMass = oneBoltVol * RHO;
  // Approx bolt count: panels per ring * vertical bolts per join * ring count + horizontal-join bolts
  const horizontalJoinsBolts = i.panelsPerRing * Math.floor(i.tankHeight * 1000 / i.rings[0].boltSpacingV);
  const verticalJoinsBolts = i.panelsPerRing * geom.panelRingCount * 4;
  const totalBolts = horizontalJoinsBolts + verticalJoinsBolts;
  const totalBoltMass = oneBoltMass * totalBolts;

  // Silicone mass — confirmed thickness 5 mm
  // Cross-sections from spreadsheet: 50 mm² horizontal, 100 mm² vertical
  const horizontalRunsMm = PI * geom.diameter * (geom.panelRingCount - 1) * 1000;
  const verticalRunsMm = i.tankHeight * 1000 * i.panelsPerRing;
  const siliconeVolMm3 = horizontalRunsMm * 50 + verticalRunsMm * 100;
  const siliconeLitres = (siliconeVolMm3 / 1e6) * 1.1; // +10% safety per spreadsheet

  // Slab mass (concrete @ 2400 kg/m³ baked-in like spreadsheet)
  const slabConcreteMass = slabRes.concreteVolumeM3 * 2400;

  const totalShellMassKg = totalPanelMass + stiffMass + totalBoltMass;
  return {
    panelMassByThicknessKg: Object.fromEntries(
      Object.entries(panelMassByT).map(([k, v]) => [k, round(v, 1)])
    ),
    totalPanelMassKg: round(totalPanelMass, 1),
    stiffenerMassKg: round(stiffMass, 1),
    totalBoltCount: totalBolts,
    boltMassKg: round(totalBoltMass, 1),
    siliconeLitres: round(siliconeLitres, 2),
    slabConcreteMassKg: round(slabConcreteMass, 0),
    totalShellMassKg: round(totalShellMassKg, 1),
  };
}

// =============================================================================
// STAGE 9: STABILITY (overturning + HD-bolt check)
// =============================================================================
function stability(i, geom, windRes, slabRes, bomRes) {
  const lfWind = C.windOverturningLoadFactor;
  const lfMass = C.massReductionLoadFactor;
  const radius = geom.diameter / 2;
  // Net lateral force from wind on tank (kN)
  // F = qp × A_ref (kN)  — simplified (the 20 WIND sheet has zoned forces; we use uniform projection)
  const lateralForceKn = windRes.qpPa * windRes.aRefM2 / 1000 * lfWind;
  const leverArm = i.tankHeight / 2;
  const overturningMomentKnm = lateralForceKn * leverArm;
  // Dome moment (zero for no-dome tanks)
  const domeMoment =
    (0.4244 * geom.diameter / 2 + radius) * i.domeW1
    + (radius - 0.4244 * geom.diameter / 2) * i.domeW2;
  const totalOverturning = overturningMomentKnm + domeMoment;
  // Righting moment from shell mass
  const shellWeightKn = bomRes.totalShellMassKg * C.g / 1000;
  const wShellLF = lfMass * shellWeightKn;
  const wDomeLF = lfMass * i.domeMass * C.g / 1000;
  const shellRightingMoment = (wShellLF + wDomeLF) * radius;
  // Righting moment from slab
  const slabSelfWeightKn = C.concreteUnitWeight
    * (PI / 4) * Math.pow(slabRes.slabDiameterM, 2)
    * (slabRes.thicknessMm / 1000) * lfMass;
  const slabLever = slabRes.slabDiameterM / 2;
  const slabRightingMoment = slabSelfWeightKn * slabLever;
  const totalRighting = shellRightingMoment + slabRightingMoment;
  const fos = totalRighting / totalOverturning;

  // HD-bolt check
  const hdBoltCount = i.panelsPerRing;
  const effectiveBolts = 0.14 * hdBoltCount;
  const hdBoltDia = 24; // M24 by default
  const allowableTensileKn = effectiveBolts * C.hdBoltAllowableTensile
    * Math.pow(hdBoltDia, 2) * PI / 4 / 1000 * 0.75;
  const upliftKn = totalOverturning / geom.diameter;
  const hdBoltFOS = allowableTensileKn / upliftKn;

  return {
    lateralForceKn: round(lateralForceKn, 2),
    overturningMomentKnm: round(totalOverturning, 2),
    shellRightingKnm: round(shellRightingMoment, 2),
    slabRightingKnm: round(slabRightingMoment, 2),
    totalRightingKnm: round(totalRighting, 2),
    fos: round(fos, 2),
    fosVerdict: fos > 1.5 ? 'OK — STABLE' : 'DANGER — REVIEW DESIGN',
    hdBolt: {
      count: hdBoltCount,
      effectiveCount: round(effectiveBolts, 1),
      allowableTensileKn: round(allowableTensileKn, 1),
      upliftKn: round(upliftKn, 1),
      fos: round(hdBoltFOS, 2),
      verdict: hdBoltFOS > 1.5 ? 'OK — HD BOLTS ADEQUATE' : 'INADEQUATE — INCREASE BOLT COUNT/SIZE',
    },
  };
}

// =============================================================================
// RUN ALL STAGES
// =============================================================================
function compute(inputs) {
  const geom = geometry(inputs);
  const shellResults = shellRings(inputs, geom);
  const joints = boltedJoints(inputs, geom, shellResults);
  const stiff = stiffeners(geom, shellResults);
  const brackRes = brackets(geom, stiff);
  const slabRes = slab(geom);
  const windRes = wind(inputs, geom);
  const bomRes = bom(inputs, geom, shellResults, stiff, slabRes);
  const stabilityRes = stability(inputs, geom, windRes, slabRes, bomRes);

  return {
    geometry: geom,
    shell: shellResults,
    bolts: joints,
    stiffeners: stiff,
    brackets: brackRes,
    slab: slabRes,
    wind: windRes,
    bom: bomRes,
    stability: stabilityRes,
  };
}

module.exports = { compute };
