// Engineering constants — values confirmed by the engineer that don't change per-tank.
// Edit centrally; affects all calculation modules.

module.exports = {
  // Resolved open questions (2026-06-16)
  siliconeThickness: 5,           // mm — was #REF! in REV 10, engineer set to 5 mm
  steelDensity: 7860,             // kg/m³ — unified across the workbook (was 7850 in SHELL, 7860 elsewhere)
  boltDiameter: 12,               // mm  — actual bolt diameter for BOM mass calc
  boltLength: 30,                 // mm  — actual bolt length for BOM mass calc
  defaultZc: 10,                  // m   — default cut-off height (Terrain D)

  // Stability factors
  windOverturningLoadFactor: 1.3, // 8 STABILITY!B2
  massReductionLoadFactor: 0.9,   // 8 STABILITY!B24
  concreteUnitWeight: 23,         // kN/m³ — 8 STABILITY!B31
  hdBoltAllowableTensile: 400,    // MPa — 8 STABILITY!AC8
  boltsInUprightPlate: 10,        // 8 STABILITY!AC22
  allowableShearPerBolt: 200,     // MPa — 8 STABILITY!AC25
  bracketToShellBoltDia: 12.7,    // mm — 8 STABILITY!AC26

  // Slab / formwork
  slabExtension: 400,             // mm beyond tank diameter — 5 SLAB!B4
  meshOverlap: 400,               // mm — 5 SLAB!B10
  circularWastage: 0.1,           // 10% wastage on circular cut — 5 SLAB!B12
  stoolSpacing: 1.2,              // m — 5 SLAB!B15
  shutterplyWidth: 2400,          // mm — 6 SHUTTERS!B6
  shutterplyHeight: 1200,         // mm — 6 SHUTTERS!B7
  connectorLength: 300,           // mm — 6 SHUTTERS!B13
  pegDiameter: 12,                // mm — 6 SHUTTERS!B23
  pegSpacing: 600,                // mm — 6 SHUTTERS!B24
  pegDepth: 200,                  // mm — 6 SHUTTERS!B27

  // Floor bracket
  hdAnchorSize: 'M24',            // 18 FLOOR BRACKET!AD14/AD16
  floorBracketDims: { plateA: 100, plateB: 200, plateC: 125 }, // mm — 18 FLOOR BRACKET!E7,C17,A23

  // Wind 20 WIND constants
  frontZoneHalfAngle: 30,         // degrees — 20 WIND!C5
  triangularReductionFactor: 0.5, // 20 WIND!C8
  f4ZoneBoundaryAngle: 98,        // degrees — 20 WIND!C12

  // Air density by altitude (kg/m³)
  airDensityByAltitude: [
    { altitude: 0,    density: 1.20 },
    { altitude: 500,  density: 1.12 },
    { altitude: 1000, density: 1.06 },
    { altitude: 1500, density: 1.00 },
    { altitude: 2000, density: 0.94 },
  ],

  // Standard plate thicknesses available from suppliers (mm)
  standardPlateThicknesses: [1.6, 2.0, 2.5, 3.0, 4.0, 5.0, 6.0, 8.0, 10.0, 12.0],

  // Gravity
  g: 9.81,
};
