/**
 * Color palettes and neon sign specs for all 10 Furia Urbana (Streets) stages.
 * Allowlisted in `scripts/color-literals-ratchet.mjs`.
 */
import type { StagePalette, StageSignSpec } from "../streetsStages";

export const STREET_STAGE_PALETTES: StagePalette[] = [
  {
    "skyTop": "#0D1020",
    "skyMid": "#1E1B3A",
    "skyBottom": "#4C1D3D",
    "horizonGlow": "rgba(245, 158, 11, 0.24)",
    "horizonSecondary": "rgba(244, 63, 94, 0.1)",
    "skylineTint": "#121724",
    "wallBg": "#1B1F29",
    "wallAlt": "#231C26",
    "wallAccent": "#1A232D",
    "cornice": "#2D3546",
    "sidewalk": "#272E3B",
    "curbTop": "#3B4559",
    "curbSide": "#141820",
    "roadTop": "#222836",
    "roadMid": "#191E29",
    "roadBottom": "#121620",
    "laneStripe": "rgba(245, 158, 11, 0.34)",
    "lampPole": "#334155",
    "lampBulb": "#FEF3C7",
    "lampPool": "rgba(251, 191, 36, 0.16)",
    "bottomCurb": "#252C3B",
    "bottomBg": "#0D1017",
    "bossAccent": "#F43F5E",
    "accent": "#F59E0B"
  },
  {
    "skyTop": "#08121E",
    "skyMid": "#0F2538",
    "skyBottom": "#1B3A4B",
    "horizonGlow": "rgba(56, 189, 248, 0.22)",
    "horizonSecondary": "rgba(251, 191, 36, 0.1)",
    "skylineTint": "#0C1B2A",
    "wallBg": "#162230",
    "wallAlt": "#1E2D3D",
    "wallAccent": "#13202B",
    "cornice": "#33485E",
    "sidewalk": "#293545",
    "curbTop": "#475B73",
    "curbSide": "#111923",
    "roadTop": "#1F2836",
    "roadMid": "#171E29",
    "roadBottom": "#101620",
    "laneStripe": "rgba(56, 189, 248, 0.36)",
    "lampPole": "#475569",
    "lampBulb": "#E0F2FE",
    "lampPool": "rgba(56, 189, 248, 0.15)",
    "bottomCurb": "#2E3D4F",
    "bottomBg": "#090F17",
    "bossAccent": "#38BDF8",
    "accent": "#38BDF8"
  },
  {
    "skyTop": "#160818",
    "skyMid": "#2D0F2E",
    "skyBottom": "#59163B",
    "horizonGlow": "rgba(236, 72, 153, 0.28)",
    "horizonSecondary": "rgba(168, 85, 247, 0.16)",
    "skylineTint": "#1D0C21",
    "wallBg": "#261426",
    "wallAlt": "#32182D",
    "wallAccent": "#1E1124",
    "cornice": "#502646",
    "sidewalk": "#2E1F2D",
    "curbTop": "#4D3248",
    "curbSide": "#170E18",
    "roadTop": "#241926",
    "roadMid": "#1C141E",
    "roadBottom": "#140E16",
    "laneStripe": "rgba(244, 114, 182, 0.4)",
    "lampPole": "#4B2C49",
    "lampBulb": "#FBCFE8",
    "lampPool": "rgba(236, 72, 153, 0.18)",
    "bottomCurb": "#3A2337",
    "bottomBg": "#100912",
    "bossAccent": "#F472B6",
    "accent": "#EC4899"
  },
  {
    "skyTop": "#070A12",
    "skyMid": "#111827",
    "skyBottom": "#1F2937",
    "horizonGlow": "rgba(129, 140, 248, 0.2)",
    "horizonSecondary": "rgba(45, 212, 191, 0.1)",
    "skylineTint": "#0C111C",
    "wallBg": "#171C24",
    "wallAlt": "#1D222B",
    "wallAccent": "#13171F",
    "cornice": "#2F3847",
    "sidewalk": "#202631",
    "curbTop": "#333E4F",
    "curbSide": "#0F131A",
    "roadTop": "#1A202C",
    "roadMid": "#131822",
    "roadBottom": "#0C1017",
    "laneStripe": "rgba(129, 140, 248, 0.3)",
    "lampPole": "#334155",
    "lampBulb": "#E0E7FF",
    "lampPool": "rgba(129, 140, 248, 0.16)",
    "bottomCurb": "#222A38",
    "bottomBg": "#080B10",
    "bossAccent": "#818CF8",
    "accent": "#818CF8"
  },
  {
    "skyTop": "#080D1F",
    "skyMid": "#121E42",
    "skyBottom": "#1F1B4B",
    "horizonGlow": "rgba(34, 211, 238, 0.28)",
    "horizonSecondary": "rgba(168, 85, 247, 0.2)",
    "skylineTint": "#0D142E",
    "wallBg": "#141B34",
    "wallAlt": "#1D2246",
    "wallAccent": "#111A30",
    "cornice": "#2F3D73",
    "sidewalk": "#212947",
    "curbTop": "#36457A",
    "curbSide": "#0F1528",
    "roadTop": "#1B223C",
    "roadMid": "#141930",
    "roadBottom": "#0E1224",
    "laneStripe": "rgba(34, 211, 238, 0.42)",
    "lampPole": "#38467A",
    "lampBulb": "#A5F3FC",
    "lampPool": "rgba(34, 211, 238, 0.18)",
    "bottomCurb": "#28345C",
    "bottomBg": "#090D1A",
    "bossAccent": "#22D3EE",
    "accent": "#22D3EE"
  },
  {
    "skyTop": "#081517",
    "skyMid": "#0F292B",
    "skyBottom": "#1B4040",
    "horizonGlow": "rgba(16, 185, 129, 0.24)",
    "horizonSecondary": "rgba(245, 158, 11, 0.12)",
    "skylineTint": "#0C2021",
    "wallBg": "#162829",
    "wallAlt": "#26211B",
    "wallAccent": "#1B232B",
    "cornice": "#2F4D4E",
    "sidewalk": "#253133",
    "curbTop": "#3C4F52",
    "curbSide": "#111819",
    "roadTop": "#1E2729",
    "roadMid": "#161D1F",
    "roadBottom": "#0F1517",
    "laneStripe": "rgba(52, 211, 153, 0.34)",
    "lampPole": "#334E4F",
    "lampBulb": "#D1FAE5",
    "lampPool": "rgba(52, 211, 153, 0.15)",
    "bottomCurb": "#28383A",
    "bottomBg": "#090F10",
    "bossAccent": "#10B981",
    "accent": "#10B981"
  },
  {
    "skyTop": "#160A08",
    "skyMid": "#30140C",
    "skyBottom": "#61210E",
    "horizonGlow": "rgba(249, 115, 22, 0.34)",
    "horizonSecondary": "rgba(239, 68, 68, 0.2)",
    "skylineTint": "#1F0F0B",
    "wallBg": "#261A16",
    "wallAlt": "#301F19",
    "wallAccent": "#1F1816",
    "cornice": "#523428",
    "sidewalk": "#2E2521",
    "curbTop": "#4F3E36",
    "curbSide": "#17110F",
    "roadTop": "#241E1C",
    "roadMid": "#1C1614",
    "roadBottom": "#14100E",
    "laneStripe": "rgba(251, 146, 60, 0.4)",
    "lampPole": "#4D382E",
    "lampBulb": "#FED7AA",
    "lampPool": "rgba(249, 115, 22, 0.19)",
    "bottomCurb": "#3A2C26",
    "bottomBg": "#100B09",
    "bossAccent": "#F97316",
    "accent": "#F97316"
  },
  {
    "skyTop": "#1A0A0D",
    "skyMid": "#36121A",
    "skyBottom": "#5E1A22",
    "horizonGlow": "rgba(244, 63, 94, 0.28)",
    "horizonSecondary": "rgba(251, 191, 36, 0.16)",
    "skylineTint": "#240E13",
    "wallBg": "#2C1816",
    "wallAlt": "#3D2620",
    "wallAccent": "#211412",
    "cornice": "#7F1D1D",
    "sidewalk": "#3B2820",
    "curbTop": "#5E3E30",
    "curbSide": "#1C120E",
    "roadTop": "#2E2019",
    "roadMid": "#241813",
    "roadBottom": "#1A110E",
    "laneStripe": "rgba(251, 191, 36, 0.3)",
    "lampPole": "#7F1D1D",
    "lampBulb": "#FEF08A",
    "lampPool": "rgba(245, 158, 11, 0.17)",
    "bottomCurb": "#4A2C22",
    "bottomBg": "#120C0A",
    "bossAccent": "#FB7185",
    "accent": "#F43F5E"
  },
  {
    "skyTop": "#040914",
    "skyMid": "#0A1930",
    "skyBottom": "#142C52",
    "horizonGlow": "rgba(96, 165, 250, 0.28)",
    "horizonSecondary": "rgba(226, 232, 240, 0.12)",
    "skylineTint": "#081326",
    "wallBg": "#121E33",
    "wallAlt": "#1A2840",
    "wallAccent": "#0E1729",
    "cornice": "#3B4F73",
    "sidewalk": "#233045",
    "curbTop": "#4A5E80",
    "curbSide": "#101724",
    "roadTop": "#1F2A3D",
    "roadMid": "#182130",
    "roadBottom": "#111824",
    "laneStripe": "rgba(96, 165, 250, 0.38)",
    "lampPole": "#475C80",
    "lampBulb": "#DBEAFE",
    "lampPool": "rgba(96, 165, 250, 0.17)",
    "bottomCurb": "#2E3F59",
    "bottomBg": "#0B101A",
    "bossAccent": "#60A5FA",
    "accent": "#60A5FA"
  },
  {
    "skyTop": "#0F070B",
    "skyMid": "#260E16",
    "skyBottom": "#4A181F",
    "horizonGlow": "rgba(251, 191, 36, 0.34)",
    "horizonSecondary": "rgba(244, 63, 94, 0.2)",
    "skylineTint": "#170B10",
    "wallBg": "#241418",
    "wallAlt": "#301A1D",
    "wallAccent": "#1C1114",
    "cornice": "#92400E",
    "sidewalk": "#382022",
    "curbTop": "#B45309",
    "curbSide": "#1C1012",
    "roadTop": "#2B161B",
    "roadMid": "#211115",
    "roadBottom": "#160B0E",
    "laneStripe": "rgba(251, 191, 36, 0.48)",
    "lampPole": "#B45309",
    "lampBulb": "#FEF08A",
    "lampPool": "rgba(251, 191, 36, 0.2)",
    "bottomCurb": "#78350F",
    "bottomBg": "#10080A",
    "bossAccent": "#FBBF24",
    "accent": "#FBBF24"
  }
];

export const STREET_STAGE_SIGNS: StageSignSpec[][] = [
  [
    {
      "x": 110,
      "w": 118,
      "h": 30,
      "text": "BAR AZUL",
      "bg": "#1D283A",
      "fg": "#38BDF8",
      "glow": "rgba(56,189,248,0.22)"
    },
    {
      "x": 420,
      "w": 134,
      "h": 32,
      "text": "ARCADE 92",
      "bg": "#2C1420",
      "fg": "#F43F5E",
      "glow": "rgba(244,63,94,0.24)"
    },
    {
      "x": 770,
      "w": 128,
      "h": 30,
      "text": "GIMNASIO",
      "bg": "#2B2012",
      "fg": "#F59E0B",
      "glow": "rgba(245,158,11,0.22)"
    },
    {
      "x": 1130,
      "w": 146,
      "h": 32,
      "text": "CLUB NOCHE",
      "bg": "#2B1424",
      "fg": "#FB7185",
      "glow": "rgba(251,113,133,0.24)"
    },
    {
      "x": 1520,
      "w": 132,
      "h": 30,
      "text": "MUELLE 04",
      "bg": "#132422",
      "fg": "#10B981",
      "glow": "rgba(16,185,129,0.2)"
    },
    {
      "x": 1860,
      "w": 150,
      "h": 34,
      "text": "ALMACÉN SUR",
      "bg": "#2B1D10",
      "fg": "#FBBF24",
      "glow": "rgba(251,191,36,0.24)"
    }
  ],
  [
    {
      "x": 160,
      "w": 136,
      "h": 30,
      "text": "PUENTE SUR",
      "bg": "#0E2433",
      "fg": "#38BDF8",
      "glow": "rgba(56,189,248,0.2)"
    },
    {
      "x": 640,
      "w": 122,
      "h": 30,
      "text": "PEAJE 02",
      "bg": "#262010",
      "fg": "#FBBF24",
      "glow": "rgba(251,191,36,0.2)"
    },
    {
      "x": 1200,
      "w": 144,
      "h": 30,
      "text": "CARRIL B",
      "bg": "#0F2826",
      "fg": "#2DD4BF",
      "glow": "rgba(45,212,191,0.2)"
    },
    {
      "x": 1760,
      "w": 140,
      "h": 32,
      "text": "SALIDA ESTE",
      "bg": "#1E293B",
      "fg": "#F8FAFC",
      "glow": "rgba(248,250,252,0.16)"
    }
  ],
  [
    {
      "x": 140,
      "w": 138,
      "h": 32,
      "text": "CLUB NEÓN",
      "bg": "#311028",
      "fg": "#F472B6",
      "glow": "rgba(244,114,182,0.28)"
    },
    {
      "x": 520,
      "w": 126,
      "h": 30,
      "text": "VIP LOUNGE",
      "bg": "#261233",
      "fg": "#C084FC",
      "glow": "rgba(192,132,252,0.25)"
    },
    {
      "x": 1020,
      "w": 128,
      "h": 30,
      "text": "DISCO 88",
      "bg": "#36121F",
      "fg": "#FB7185",
      "glow": "rgba(251,113,133,0.26)"
    },
    {
      "x": 1580,
      "w": 142,
      "h": 32,
      "text": "PISTA CENTRAL",
      "bg": "#2E170F",
      "fg": "#FBBF24",
      "glow": "rgba(251,191,36,0.24)"
    }
  ],
  [
    {
      "x": 180,
      "w": 122,
      "h": 30,
      "text": "MOTEL 66",
      "bg": "#1E1B33",
      "fg": "#A5B4FC",
      "glow": "rgba(129,140,248,0.22)"
    },
    {
      "x": 690,
      "w": 130,
      "h": 30,
      "text": "DESGUACE",
      "bg": "#172524",
      "fg": "#5EEAD4",
      "glow": "rgba(94,234,212,0.2)"
    },
    {
      "x": 1290,
      "w": 128,
      "h": 30,
      "text": "TALLER 24H",
      "bg": "#2B1F12",
      "fg": "#FBBF24",
      "glow": "rgba(251,191,36,0.2)"
    },
    {
      "x": 1790,
      "w": 136,
      "h": 30,
      "text": "CALLEJÓN",
      "bg": "#1E2430",
      "fg": "#CBD5E1",
      "glow": "rgba(148,163,184,0.18)"
    }
  ],
  [
    {
      "x": 130,
      "w": 142,
      "h": 32,
      "text": "TURBO ZONE",
      "bg": "#0E2433",
      "fg": "#22D3EE",
      "glow": "rgba(34,211,238,0.28)"
    },
    {
      "x": 580,
      "w": 120,
      "h": 30,
      "text": "PINBALL",
      "bg": "#2A1438",
      "fg": "#E879F9",
      "glow": "rgba(232,121,249,0.26)"
    },
    {
      "x": 1120,
      "w": 136,
      "h": 32,
      "text": "HI-SCORE",
      "bg": "#2B2210",
      "fg": "#FDE047",
      "glow": "rgba(253,224,71,0.26)"
    },
    {
      "x": 1680,
      "w": 136,
      "h": 30,
      "text": "GAME OVER",
      "bg": "#301222",
      "fg": "#FB7185",
      "glow": "rgba(251,113,133,0.24)"
    }
  ],
  [
    {
      "x": 150,
      "w": 130,
      "h": 30,
      "text": "MUELLE 04",
      "bg": "#0E2622",
      "fg": "#34D399",
      "glow": "rgba(52,211,153,0.24)"
    },
    {
      "x": 640,
      "w": 126,
      "h": 30,
      "text": "ADUANA",
      "bg": "#2B2012",
      "fg": "#FBBF24",
      "glow": "rgba(251,191,36,0.2)"
    },
    {
      "x": 1220,
      "w": 146,
      "h": 30,
      "text": "CONTENEDOR B",
      "bg": "#1E242E",
      "fg": "#E2E8F0",
      "glow": "rgba(226,232,240,0.16)"
    },
    {
      "x": 1760,
      "w": 132,
      "h": 32,
      "text": "GRÚA 09",
      "bg": "#2C1814",
      "fg": "#FB923C",
      "glow": "rgba(251,146,60,0.24)"
    }
  ],
  [
    {
      "x": 150,
      "w": 126,
      "h": 30,
      "text": "FORJA 07",
      "bg": "#30170C",
      "fg": "#FB923C",
      "glow": "rgba(251,146,60,0.28)"
    },
    {
      "x": 640,
      "w": 132,
      "h": 30,
      "text": "CALDERAS",
      "bg": "#33120E",
      "fg": "#F87171",
      "glow": "rgba(248,113,113,0.26)"
    },
    {
      "x": 1200,
      "w": 140,
      "h": 30,
      "text": "PELIGRO 900°",
      "bg": "#30240C",
      "fg": "#FACC15",
      "glow": "rgba(250,204,21,0.24)"
    },
    {
      "x": 1750,
      "w": 132,
      "h": 32,
      "text": "TURBINA B",
      "bg": "#2B1810",
      "fg": "#FDBA74",
      "glow": "rgba(253,186,116,0.24)"
    }
  ],
  [
    {
      "x": 160,
      "w": 122,
      "h": 30,
      "text": "DOJO SUR",
      "bg": "#3B1117",
      "fg": "#FDE68A",
      "glow": "rgba(251,191,36,0.24)"
    },
    {
      "x": 700,
      "w": 118,
      "h": 30,
      "text": "HONOR",
      "bg": "#3B1117",
      "fg": "#FDA4AF",
      "glow": "rgba(244,63,94,0.24)"
    },
    {
      "x": 1280,
      "w": 124,
      "h": 30,
      "text": "MAESTRO",
      "bg": "#2B1F0F",
      "fg": "#FBBF24",
      "glow": "rgba(251,191,36,0.24)"
    },
    {
      "x": 1790,
      "w": 132,
      "h": 30,
      "text": "DRAGÓN",
      "bg": "#3B1117",
      "fg": "#FDE047",
      "glow": "rgba(253,224,71,0.26)"
    }
  ],
  [
    {
      "x": 160,
      "w": 120,
      "h": 30,
      "text": "PISO 42",
      "bg": "#10203A",
      "fg": "#93C5FD",
      "glow": "rgba(147,197,253,0.24)"
    },
    {
      "x": 680,
      "w": 132,
      "h": 30,
      "text": "ASCENSOR",
      "bg": "#13243B",
      "fg": "#E2E8F0",
      "glow": "rgba(226,232,240,0.2)"
    },
    {
      "x": 1240,
      "w": 126,
      "h": 30,
      "text": "PISO 68",
      "bg": "#10203A",
      "fg": "#60A5FA",
      "glow": "rgba(96,165,250,0.24)"
    },
    {
      "x": 1790,
      "w": 132,
      "h": 30,
      "text": "AZOTEA →",
      "bg": "#2B1F10",
      "fg": "#FBBF24",
      "glow": "rgba(251,191,36,0.26)"
    }
  ],
  [
    {
      "x": 160,
      "w": 138,
      "h": 32,
      "text": "SINDICATO",
      "bg": "#2B180B",
      "fg": "#FBBF24",
      "glow": "rgba(251,191,36,0.3)"
    },
    {
      "x": 700,
      "w": 128,
      "h": 32,
      "text": "SALÓN ORO",
      "bg": "#301218",
      "fg": "#FDE68A",
      "glow": "rgba(253,230,138,0.28)"
    },
    {
      "x": 1260,
      "w": 124,
      "h": 32,
      "text": "EL TRONO",
      "bg": "#381016",
      "fg": "#FB7185",
      "glow": "rgba(251,113,133,0.28)"
    },
    {
      "x": 1790,
      "w": 120,
      "h": 32,
      "text": "SR. X",
      "bg": "#2B1608",
      "fg": "#FDE047",
      "glow": "rgba(253,224,71,0.32)"
    }
  ]
];
