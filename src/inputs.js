// Input schema for the Rhino Tank design tool.
// Mirrors the user-entered cells from the spreadsheet (REV 10).
// Engineering constants that are never edited day-to-day live in src/constants.js.

const HEIGHT_OPTIONS = [1.15, 2.30, 3.45, 4.60, 5.75, 6.90, 8.05, 9.20, 10.35, 11.50];
const PANEL_OPTIONS = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32];
const TERRAIN_CATEGORIES = ['A', 'B', 'C', 'D'];
const BOLT_GRADES = ['8.8', '10.9'];

// Terrain category presets (SANS 10160 Table 19)
const TERRAIN_PRESETS = {
  A: { z0: 0, zg: 250, zc: 1,  alpha: 0.07,  crMin: 0.92 },
  B: { z0: 0, zg: 300, zc: 2,  alpha: 0.095, crMin: 0.85 },
  C: { z0: 3, zg: 350, zc: 5,  alpha: 0.12,  crMin: 0.73 },
  D: { z0: 5, zg: 400, zc: 10, alpha: 0.15,  crMin: 0.71 },
};

const SECTIONS = [
  {
    id: 'geometry',
    title: 'Tank Geometry',
    fields: [
      { key: 'plateLength',      label: 'Length of plate as supplied',         unit: 'mm', type: 'number', default: 2450, min: 1000, max: 4000 },
      { key: 'horizontalOverlap',label: 'Overlap with adjacent plates',         unit: 'mm', type: 'number', default: 125,  min: 50,   max: 300 },
      { key: 'plateWidth',       label: 'Width of plate as supplied',           unit: 'mm', type: 'number', default: 1200, min: 600,  max: 2000 },
      { key: 'verticalOverlap',  label: 'Overlap with plate above',             unit: 'mm', type: 'number', default: 50,   min: 25,   max: 200 },
      { key: 'capacityRequired', label: 'Net capacity required by client',      unit: 'kL', type: 'number', default: 500,  min: 10 },
      { key: 'tankHeight',       label: 'Selected tank height (H)',             unit: 'm',  type: 'select', default: 8.05, options: HEIGHT_OPTIONS },
      { key: 'freeboard',        label: 'Free board (top to overflow)',         unit: 'mm', type: 'number', default: 100,  min: 0,    max: 500 },
      { key: 'outletInvert',     label: 'Outlet invert level (IL = BCL)',       unit: 'mm', type: 'number', default: 400,  min: 0,    max: 1500 },
      { key: 'panelsPerRing',    label: 'Number of panels per ring',            unit: '',   type: 'select', default: 12,   options: PANEL_OPTIONS, hint: 'Must be even (4..32). Drives diameter.' },
    ],
  },
  {
    id: 'materials',
    title: 'Materials',
    fields: [
      { key: 'liquidDensity',   label: 'Density of stored liquid (q)',          unit: 'kg/m³', type: 'number', default: 1000, min: 500, max: 1500, hint: 'Water = 1000' },
      { key: 'fySheet',         label: 'Min yield strength of sheets (Fy)',     unit: 'MPa',   type: 'number', default: 355,  min: 200, max: 700 },
      { key: 'fuSheet',         label: 'Ultimate tensile of sheets (Fu)',      unit: 'MPa',   type: 'number', default: 470,  min: 300, max: 800 },
      { key: 'fuBolt',          label: 'Ultimate tensile of bolts (Fu_bolt)',  unit: 'MPa',   type: 'number', default: 800,  min: 600, max: 1200, hint: '800 = grade 8.8, 1000 = grade 10.9' },
      { key: 'minShellT',       label: 'Minimum shell thickness',               unit: 'mm',    type: 'number', default: 2.5,  min: 1.6, step: 0.1 },
    ],
  },
  {
    id: 'wind',
    title: 'Wind / SANS 10160',
    fields: [
      { key: 'basicWindSpeed',  label: 'Basic wind speed (Vb,0)',               unit: 'm/s', type: 'number', default: 28,    min: 20, max: 50, hint: '28 most of SA; 32 Karoo; 36 Beaufort-West→Cradock' },
      { key: 'designLife',      label: 'Design life',                            unit: 'yrs', type: 'number', default: 10,    min: 1,  max: 100 },
      { key: 'terrainCategory', label: 'Terrain category (SANS 10160)',         unit: '',     type: 'select', default: 'D',   options: TERRAIN_CATEGORIES, hint: 'A = sea/desert; B = open; C = suburban; D = urban/wooded' },
      { key: 'altitude',        label: 'Site altitude',                          unit: 'm',    type: 'number', default: 0,     min: 0,  max: 3000, hint: 'Used to look up air density' },
      { key: 'topographyFactor',label: 'Topography factor co(z)',                unit: '',     type: 'number', default: 1,     step: 0.05, min: 1, hint: '1 unless up-wind slope > 3°' },
      { key: 'shapeK',          label: 'Shape parameter K',                      unit: '',     type: 'number', default: 0.2,   step: 0.01 },
      { key: 'cp0',             label: 'Pressure coefficient cp0',               unit: '',     type: 'number', default: 1,     step: 0.1 },
    ],
  },
  {
    id: 'dome',
    title: 'Dome (optional — leave 0 for no dome)',
    fields: [
      { key: 'domeW1',          label: 'Dome force W1',                          unit: 'kN', type: 'number', default: 0, step: 0.1 },
      { key: 'domeW2',          label: 'Dome force W2',                          unit: 'kN', type: 'number', default: 0, step: 0.1 },
      { key: 'domeMass',        label: 'Dome mass',                              unit: 'kg', type: 'number', default: 0, step: 1 },
    ],
  },
];

// Per-ring overrides table (up to 10 rings)
const RING_FIELDS = [
  { key: 'holeDia',  label: 'Hole dia (mm)',      default: 14 },
  { key: 'boltDia',  label: 'Bolt dia (mm)',      default: 12 },
  { key: 'boltSpacingV', label: 'Vert spacing S1 (mm)', default: 50 },
  { key: 'boltColumns', label: 'Bolt columns',    default: 2, options: [2, 3] },
  { key: 'boltGrade', label: 'Bolt grade',        default: '8.8', options: BOLT_GRADES },
];

const DEFAULT_RING_VALUES = [
  // rings 1..10 — defaults match REV 10 spreadsheet (cols change at ring 4 & 5)
  { holeDia: 14, boltDia: 12, boltSpacingV: 50, boltColumns: 2, boltGrade: '8.8' },
  { holeDia: 14, boltDia: 12, boltSpacingV: 50, boltColumns: 2, boltGrade: '8.8' },
  { holeDia: 14, boltDia: 12, boltSpacingV: 50, boltColumns: 2, boltGrade: '8.8' },
  { holeDia: 14, boltDia: 12, boltSpacingV: 50, boltColumns: 3, boltGrade: '8.8' },
  { holeDia: 14, boltDia: 12, boltSpacingV: 50, boltColumns: 3, boltGrade: '10.9' },
  { holeDia: 14, boltDia: 12, boltSpacingV: 50, boltColumns: 3, boltGrade: '10.9' },
  { holeDia: 14, boltDia: 12, boltSpacingV: 50, boltColumns: 3, boltGrade: '10.9' },
  { holeDia: 14, boltDia: 12, boltSpacingV: 50, boltColumns: 3, boltGrade: '10.9' },
  { holeDia: 14, boltDia: 12, boltSpacingV: 50, boltColumns: 3, boltGrade: '10.9' },
  { holeDia: 14, boltDia: 12, boltSpacingV: 50, boltColumns: 3, boltGrade: '10.9' },
];

function getDefaults() {
  const out = {};
  for (const section of SECTIONS) {
    for (const f of section.fields) out[f.key] = f.default;
  }
  out.rings = DEFAULT_RING_VALUES.map(r => ({ ...r }));
  return out;
}

function parseFormBody(body) {
  const out = {};
  for (const section of SECTIONS) {
    for (const f of section.fields) {
      const raw = body[f.key];
      if (raw === undefined || raw === '') {
        out[f.key] = f.default;
      } else if (f.type === 'number') {
        out[f.key] = Number(raw);
      } else {
        // select: numeric options should be coerced
        if (Array.isArray(f.options) && typeof f.options[0] === 'number') {
          out[f.key] = Number(raw);
        } else {
          out[f.key] = raw;
        }
      }
    }
  }
  out.rings = [];
  for (let i = 0; i < 10; i++) {
    const ring = {};
    for (const rf of RING_FIELDS) {
      const raw = body[`ring${i}_${rf.key}`];
      if (raw === undefined || raw === '') {
        ring[rf.key] = DEFAULT_RING_VALUES[i][rf.key];
      } else if (typeof rf.default === 'number') {
        ring[rf.key] = Number(raw);
      } else {
        ring[rf.key] = raw;
      }
    }
    out.rings.push(ring);
  }
  return out;
}

module.exports = {
  SECTIONS,
  RING_FIELDS,
  HEIGHT_OPTIONS,
  PANEL_OPTIONS,
  TERRAIN_CATEGORIES,
  TERRAIN_PRESETS,
  BOLT_GRADES,
  DEFAULT_RING_VALUES,
  getDefaults,
  parseFormBody,
};
