// Lookup tables ported verbatim from the spreadsheet.
// Any deviation = a bug.

// 5 SLAB!C21:Q29 — by panels-per-ring
// Rows: diameter (m), slab thickness (mm), mesh REF
const SLAB_TABLE = {
  4:  { diameter: 2.96,  thickness: 150, meshRef: '515' },
  6:  { diameter: 4.44,  thickness: 150, meshRef: '515' },
  8:  { diameter: 5.92,  thickness: 150, meshRef: '515' },
  10: { diameter: 7.40,  thickness: 200, meshRef: '617' },
  12: { diameter: 8.88,  thickness: 200, meshRef: '617' },
  14: { diameter: 10.36, thickness: 200, meshRef: '617' },
  16: { diameter: 11.84, thickness: 200, meshRef: '617' },
  18: { diameter: 13.32, thickness: 200, meshRef: '617' },
  20: { diameter: 14.80, thickness: 200, meshRef: '617' },
  22: { diameter: 16.28, thickness: 250, meshRef: '888' },
  24: { diameter: 17.76, thickness: 250, meshRef: '888' },
  26: { diameter: 19.24, thickness: 250, meshRef: '888' },
  28: { diameter: 20.72, thickness: 250, meshRef: '888' },
  30: { diameter: 22.20, thickness: 250, meshRef: '888' },
  32: { diameter: 23.68, thickness: 300, meshRef: '888' },
};

// 15 RINGS&STIFFS — circumferential stiffener-ring count vs panel-ring count
// Panel-rings → Stiffener-rings
function stiffenerRingCount(panelRingCount) {
  if (panelRingCount < 3)  return 1;
  if (panelRingCount === 3) return 2;
  if (panelRingCount === 4) return 2;
  if (panelRingCount === 5) return 3;
  if (panelRingCount === 6) return 3;
  return 4; // 7 or more
}

// 19 COEFFS!I17:K24 — SANS 10160 Table 19 (Reynolds number → cp0,min, αmin, αA, cp0,h)
// Kept for documentation / future log-log interpolation alternative to curve fits.
const SANS_TABLE_19 = [
  // Re,         αmin (deg), cp0,min, αA (deg), cp0,h
  { Re: 1e5,     alphaMin: 85, cp0min: -2.20, alphaA: 135, cp0h: -1.20 },
  { Re: 2e5,    alphaMin: 80, cp0min: -1.90, alphaA: 120, cp0h: -1.20 },
  { Re: 5e5,    alphaMin: 75, cp0min: -1.40, alphaA: 105, cp0h: -0.80 },
  { Re: 1e6,    alphaMin: 75, cp0min: -1.20, alphaA: 95,  cp0h: -0.60 },
  { Re: 2e6,    alphaMin: 75, cp0min: -1.05, alphaA: 90,  cp0h: -0.50 },
  { Re: 5e6,    alphaMin: 75, cp0min: -0.95, alphaA: 85,  cp0h: -0.45 },
  { Re: 1e7,    alphaMin: 75, cp0min: -0.90, alphaA: 80,  cp0h: -0.40 },
];

// 2 LITRES — valid tank heights (m). Each = N × vertical module of 1.15 m.
// Used only when default plate width is 1200 mm and overlap 50 mm.
const HEIGHT_OPTIONS = [1.15, 2.30, 3.45, 4.60, 5.75, 6.90, 8.05, 9.20, 10.35, 11.50];

// Standard plate thickness ladder (mm)
const PLATE_THICKNESSES = [1.6, 2.0, 2.5, 3.0, 4.0, 5.0, 6.0, 8.0, 10.0, 12.0];

// Look up the next available standard plate thickness ≥ t (mm), or null if t > max.
function snapPlateThickness(t, minimum = 1.6) {
  const candidates = PLATE_THICKNESSES.filter(x => x >= Math.max(t, minimum));
  return candidates.length ? candidates[0] : null;
}

// Look up slab record by interpolated diameter (m).
// Original spreadsheet uses panels-per-ring as the key; we use diameter so the
// table works even if the engineer adjusts the panel module dimensions.
function slabFor(diameterM) {
  const rows = Object.values(SLAB_TABLE).sort((a, b) => a.diameter - b.diameter);
  for (const r of rows) {
    if (diameterM <= r.diameter) return r;
  }
  return rows[rows.length - 1]; // bigger than table — fall back to largest
}

// Air density (kg/m³) at given altitude (m), linear-interp between SANS tabulated rows.
function airDensityAt(altM, table) {
  if (altM <= table[0].altitude) return table[0].density;
  for (let i = 1; i < table.length; i++) {
    if (altM <= table[i].altitude) {
      const a = table[i - 1];
      const b = table[i];
      const frac = (altM - a.altitude) / (b.altitude - a.altitude);
      return a.density + frac * (b.density - a.density);
    }
  }
  return table[table.length - 1].density;
}

module.exports = {
  SLAB_TABLE,
  SANS_TABLE_19,
  HEIGHT_OPTIONS,
  PLATE_THICKNESSES,
  stiffenerRingCount,
  snapPlateThickness,
  slabFor,
  airDensityAt,
};
