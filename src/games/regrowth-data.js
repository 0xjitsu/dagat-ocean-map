// Verified open-data constants & Sanzo Wada colour pairings for Dagat Regrowth
// All sources verified 1 Jan 2027 (SGT).

export const WADA_PALETTES = {
  dark: {
    name: "Abyssal Reef (Sanzo Wada Dark)",
    bg: "#071426",
    bgDeep: "#040d1a",
    surface: "#0d2038",
    surfaceRaised: "#132a47",
    border: "rgba(245, 236, 215, 0.14)",
    borderStrong: "rgba(116, 211, 198, 0.34)",
    text: "#f5ecd7",
    textMuted: "#b7c6db",
    coral: "#e06d53",        // Sango-iro (Coral Red)
    coralBright: "#f28c6b",
    mangrove: "#4e8b63",     // Uguisu / Viridian Moss
    mangroveBright: "#6fb385",
    seagrass: "#7db88e",     // Seiji / Celadon
    mpa: "#74d3c6",          // Asagi / Pale Teal
    amber: "#e6a13c",        // Yamabuki / Amber (Alert Level 1)
    alert: "#d94e4e",        // Enji / Crimson (Alert Level 2)
    sand: "#cbb893",         // Warm reef sand
    bleached: "#efe9dc",     // Bleached skeleton
    waterShallow: "#0d2f4d",
    waterMid: "#09213c",
    waterDeep: "#061529",
  },
  light: {
    name: "Sunlit Shallows (Sanzo Wada Light)",
    bg: "#f6f1e5",
    bgDeep: "#ebe3d0",
    surface: "#fbf8f0",
    surfaceRaised: "#efe7d6",
    border: "rgba(18, 35, 56, 0.14)",
    borderStrong: "rgba(24, 114, 108, 0.38)",
    text: "#122338",
    textMuted: "#475c73",
    coral: "#c9533a",
    coralBright: "#df6d52",
    mangrove: "#2f6b46",
    mangroveBright: "#478a60",
    seagrass: "#4c8b64",
    mpa: "#18726c",
    amber: "#b87414",
    alert: "#b83232",
    sand: "#d8c7a3",
    bleached: "#f7f3ea",
    waterShallow: "#cde5e3",
    waterMid: "#a6cfd4",
    waterDeep: "#7fb2bf",
  },
};

export const COSTA_RICA_MIRROR = {
  headline: "Costa Rica grew its forest back. Now reverse it into the sea.",
  claimCheck: {
    viralClaim: "21% forest cover in 1987 to 59% today",
    verdict: "Real regrowth, mixed definitions",
    detail:
      "World Bank / FAO (trees >= 5m) puts Costa Rica at 54.0% in 1990 rising to 59.1% in 2024 (+5.1 pp). The famous 21% in 1987 (Sader & Joyce / FONAFIFO) measured dense primary canopy only. Comparing 1987 dense canopy directly to 2024 total tree cover overstates the raw percentage jump, but the policy turnaround is genuinely real: Forestry Law 7575 (1996) banned clearing mature forest, and a 3.5% fossil-fuel tax funded FONAFIFO's Payments for Environmental Services (PES), paying >18,000 families to keep trees standing.",
    sources: [
      { label: "World Bank / FAO Forest Area (Costa Rica 1990-2024)", url: "https://www.worldviewdata.com/countries/costa-rica/forest-area" },
      { label: "FONAFIFO Costa Rica PES Program", url: "https://www.fonafifo.go.cr/en/" },
    ],
  },
  levers: [
    {
      land: "Ban clearing mature forest (Law 7575)",
      sea: "No-take MPA sanctuary (Apo Island model, 1982)",
      effect: "Inside sanctuary tiles, adult fish biomass rebuilds 3x-7x; spillover into fished waters begins after a 5-9 year lag.",
    },
    {
      land: "3.5% fossil-fuel tax funding regrowth",
      sea: "Coastal damage levy (shipping, dredging, runoff)",
      effect: "Taxes what degrades the coast to fund local patrols and restoration — zero outside subsidy needed once balanced.",
    },
    {
      land: "Pay landowners to keep trees standing (PES)",
      sea: "Pay Bantay Dagat & fishers as ocean stewards",
      effect: "Sustains household income during the 5-year spillover lag and keeps sanctuary compliance above 90%.",
    },
    {
      land: "Natural regeneration + native species",
      sea: "Right mangrove species in the right tidal zone",
      effect: "Wrong-zone Rhizophora monocultures suffer 10-20% survival; Avicennia/Sonneratia seaward + hydrology hits 70-85%.",
    },
  ],
};

export const REAL_DATA_BENCHMARKS = [
  {
    id: "aca",
    metric: "24,219 km² reef ecosystem (6,320 km² coral/algae habitat)",
    scope: "Philippines (#2 globally in shallow coral extent)",
    source: "Allen Coral Atlas / Lyons et al. (2024), Cell Reports Sustainability",
    url: "https://reefresilience.org/article-summaries/new-global-area-estimates-for-coral-reefs-from-high-resolution-mapping/",
    kind: "real",
  },
  {
    id: "licuanan",
    metric: "22.8% mean hard coral cover",
    scope: "Nationwide Philippine reef baseline (game starting coral cover)",
    source: "Licuanan et al. (2019), Marine Pollution Bulletin",
    url: "https://www.sciencedirect.com/science/article/pii/S0025326X19302747",
    kind: "real",
  },
  {
    id: "apo",
    metric: "3x-7x predatory fish biomass inside; 5-9 yr spillover lag outside",
    scope: "Apo Island no-take reserve (est. 1982, ~0.45 km² / 10% of reef)",
    source: "Russ & Alcala (1996, 2003, 2004), Ecological Applications & Coral Reefs",
    url: "https://researchonline.jcu.edu.au/1464/",
    kind: "real",
  },
  {
    id: "primavera",
    metric: "450,000 ha -> 120,000 ha loss; 10-20% wrong-zone planting survival",
    scope: "Philippine mangrove decline & planting failure vs community hydrology",
    source: "Primavera & Esteban (2008), Wetlands Ecology and Management; Global Mangrove Watch v3.0",
    url: "https://link.springer.com/article/10.1007/s11273-008-9101-y",
    kind: "real",
  },
  {
    id: "noaa",
    metric: "DHW >= 4 °C-wks (Alert 1: bleaching), >= 8 °C-wks (Alert 2: mortality)",
    scope: "NOAA Coral Reef Watch 5km Satellite Bleaching Alert System (Eastern PH & Visayas)",
    source: "NOAA Coral Reef Watch v3.1 / Thermal History v3.7 (1985-2025)",
    url: "https://coralreefwatch.noaa.gov/product/thermal_history/annual_max_dhw.php",
    kind: "real",
  },
  {
    id: "seagrass",
    metric: "2-4 m depth sprigs/plugs survive best in low-to-medium wave energy",
    scope: "228 Southeast Asian seagrass restoration trials",
    source: "Thorhaug et al. (2025), Frontiers in Marine Science",
    url: "https://www.frontiersin.org/journals/marine-science/articles/10.3389/fmars.2025.1505222/full",
    kind: "real",
  },
];

// Realistic 30-year NOAA CRW-style DHW (Degree Heating Weeks) sequence for Visayas / Eastern Philippines
// Captures El Nino / marine heatwave cadence (1998, 2010, 2016, 2024-class events)
export const REALISTIC_DHW_SCHEDULE = [
  0.8, 1.2, 4.8, 1.5, 0.9, 1.4, 2.2, 1.1, 0.7, 5.6,
  1.8, 1.0, 2.1, 8.9, 2.4, 1.3, 1.9, 3.1, 1.6, 6.2,
  2.0, 1.4, 9.8, 3.2, 1.7, 2.5, 4.4, 2.1, 10.6, 2.8,
];

export const CITIZEN_SCIENCE_PLATFORMS = [
  {
    name: "iNaturalist (Philippines)",
    what: "Log a real photo of a mangrove species (Avicennia, Sonneratia, Rhizophora), seagrass blade, or reef fish.",
    how: [
      "Take a clear photo with phone GPS turned on (even from a pier, beach, or snorkel).",
      "Open iNaturalist -> Upload Observation -> drop the photo.",
      "Let Computer Vision suggest the species; local Filipino biologists verify it to Research Grade.",
    ],
    url: "https://www.inaturalist.org/observations/upload",
    tag: "Beginner · Phone camera",
  },
  {
    name: "Reef Check Philippines",
    what: "Join standardized volunteer diver/snorkeler transects counting hard coral cover, parrotfish, and bleaching.",
    how: [
      "Find an accredited Reef Check EcoDiver course or local chapter in Batangas, Cebu, Dumaguete, or Palawan.",
      "Complete 100m point-intercept transects — the exact data that powers global reef health reports.",
    ],
    url: "https://www.reefcheck.org/",
    tag: "Divers & snorkelers",
  },
  {
    name: "Allen Coral Atlas",
    what: "Inspect 5-meter satellite benthic maps and quarterly bleaching layers for any Philippine reef.",
    how: [
      "Zoom to your coastal municipality (e.g. Apo Island, Baler, Verde Island Passage).",
      "Compare Coral/Algae vs Rubble/Sand zones to see where no-take sanctuaries help most.",
    ],
    url: "https://allencoralatlas.org/",
    tag: "Satellite map · Free",
  },
  {
    name: "NOAA Coral Reef Watch",
    what: "Check today's 5km Degree Heating Week (DHW) bleaching alert for Philippine waters.",
    how: [
      "Open the 5km Regional Virtual Stations -> Coral Triangle -> Eastern/Western Philippines.",
      "When DHW crosses 4 °C-weeks, alert local Bantay Dagat to reduce extra reef stress.",
    ],
    url: "https://coralreefwatch.noaa.gov/product/5km/",
    tag: "Live heat stress · Free",
  },
];
