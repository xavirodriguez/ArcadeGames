export interface LegacyManualSpriteFrame {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface LegacyManualSpriteAnimation {
  readonly name: string;
  readonly frames: readonly LegacyManualSpriteFrame[];
  readonly frameDuration: number;
  readonly loop: boolean;
}

export interface LegacyManualSpriteSheet {
  readonly id: string;
  readonly assetPath: string;
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly sourceMode?: "frames" | "full-image";
  readonly anchor?: { readonly x: number; readonly y: number };
  readonly animations: Readonly<Record<string, LegacyManualSpriteAnimation>>;
}

/** Snapshot of the 18 pre-migration SpriteRegistry definitions, before runtime defaults. */
export const LEGACY_MANUAL_SPRITE_CATALOG = [
  {
    "id": "oni_red",
    "assetPath": "assets/sprites/enemies/enemy2.png",
    "frameWidth": 56,
    "frameHeight": 90,
    "animations": {
      "idle": {
        "name": "idle",
        "frames": [
          {
            "x": 128,
            "y": 19,
            "w": 54,
            "h": 82
          },
          {
            "x": 224,
            "y": 19,
            "w": 54,
            "h": 82
          },
          {
            "x": 320,
            "y": 19,
            "w": 54,
            "h": 82
          },
          {
            "x": 416,
            "y": 19,
            "w": 54,
            "h": 82
          },
          {
            "x": 512,
            "y": 19,
            "w": 54,
            "h": 82
          },
          {
            "x": 608,
            "y": 19,
            "w": 54,
            "h": 82
          },
          {
            "x": 704,
            "y": 19,
            "w": 54,
            "h": 82
          },
          {
            "x": 800,
            "y": 19,
            "w": 54,
            "h": 82
          }
        ],
        "frameDuration": 0.12,
        "loop": true
      },
      "walk": {
        "name": "walk",
        "frames": [
          {
            "x": 128,
            "y": 124,
            "w": 54,
            "h": 86
          },
          {
            "x": 224,
            "y": 124,
            "w": 54,
            "h": 86
          },
          {
            "x": 320,
            "y": 124,
            "w": 54,
            "h": 86
          },
          {
            "x": 416,
            "y": 124,
            "w": 54,
            "h": 86
          },
          {
            "x": 512,
            "y": 124,
            "w": 54,
            "h": 86
          },
          {
            "x": 608,
            "y": 124,
            "w": 54,
            "h": 86
          },
          {
            "x": 704,
            "y": 124,
            "w": 54,
            "h": 86
          },
          {
            "x": 800,
            "y": 124,
            "w": 54,
            "h": 86
          }
        ],
        "frameDuration": 0.09,
        "loop": true
      },
      "attack": {
        "name": "attack",
        "frames": [
          {
            "x": 128,
            "y": 236,
            "w": 54,
            "h": 91
          },
          {
            "x": 224,
            "y": 236,
            "w": 54,
            "h": 91
          },
          {
            "x": 320,
            "y": 236,
            "w": 54,
            "h": 91
          },
          {
            "x": 416,
            "y": 236,
            "w": 54,
            "h": 91
          },
          {
            "x": 512,
            "y": 236,
            "w": 54,
            "h": 91
          },
          {
            "x": 608,
            "y": 236,
            "w": 54,
            "h": 91
          },
          {
            "x": 704,
            "y": 236,
            "w": 54,
            "h": 91
          },
          {
            "x": 800,
            "y": 236,
            "w": 54,
            "h": 91
          }
        ],
        "frameDuration": 0.07,
        "loop": false
      },
      "hurt": {
        "name": "hurt",
        "frames": [
          {
            "x": 128,
            "y": 352,
            "w": 54,
            "h": 83
          },
          {
            "x": 224,
            "y": 352,
            "w": 54,
            "h": 83
          },
          {
            "x": 320,
            "y": 352,
            "w": 54,
            "h": 83
          },
          {
            "x": 416,
            "y": 352,
            "w": 54,
            "h": 83
          },
          {
            "x": 512,
            "y": 352,
            "w": 54,
            "h": 83
          },
          {
            "x": 608,
            "y": 352,
            "w": 54,
            "h": 83
          }
        ],
        "frameDuration": 0.1,
        "loop": false
      },
      "death": {
        "name": "death",
        "frames": [
          {
            "x": 128,
            "y": 467,
            "w": 54,
            "h": 63
          },
          {
            "x": 224,
            "y": 467,
            "w": 54,
            "h": 63
          },
          {
            "x": 320,
            "y": 467,
            "w": 54,
            "h": 63
          },
          {
            "x": 416,
            "y": 467,
            "w": 54,
            "h": 63
          },
          {
            "x": 512,
            "y": 467,
            "w": 54,
            "h": 63
          },
          {
            "x": 608,
            "y": 467,
            "w": 54,
            "h": 63
          },
          {
            "x": 704,
            "y": 467,
            "w": 54,
            "h": 63
          },
          {
            "x": 800,
            "y": 467,
            "w": 54,
            "h": 63
          }
        ],
        "frameDuration": 0.12,
        "loop": false
      }
    }
  },
  {
    "id": "sea_dragon",
    "assetPath": "assets/sprites/enemies/sea_dragon.png",
    "frameWidth": 40,
    "frameHeight": 32,
    "animations": {
      "fly": {
        "name": "fly",
        "frames": [
          {
            "x": 0,
            "y": 0,
            "w": 40,
            "h": 32
          },
          {
            "x": 40,
            "y": 0,
            "w": 40,
            "h": 32
          },
          {
            "x": 80,
            "y": 0,
            "w": 40,
            "h": 32
          },
          {
            "x": 120,
            "y": 0,
            "w": 40,
            "h": 32
          },
          {
            "x": 160,
            "y": 0,
            "w": 40,
            "h": 32
          },
          {
            "x": 200,
            "y": 0,
            "w": 40,
            "h": 32
          }
        ],
        "frameDuration": 0.16,
        "loop": true
      },
      "hit": {
        "name": "hit",
        "frames": [
          {
            "x": 0,
            "y": 32,
            "w": 40,
            "h": 32
          },
          {
            "x": 40,
            "y": 32,
            "w": 40,
            "h": 32
          },
          {
            "x": 80,
            "y": 32,
            "w": 40,
            "h": 32
          }
        ],
        "frameDuration": 0.09,
        "loop": false
      },
      "death": {
        "name": "death",
        "frames": [
          {
            "x": 0,
            "y": 64,
            "w": 40,
            "h": 32
          },
          {
            "x": 40,
            "y": 64,
            "w": 40,
            "h": 32
          },
          {
            "x": 80,
            "y": 64,
            "w": 40,
            "h": 32
          },
          {
            "x": 120,
            "y": 64,
            "w": 40,
            "h": 32
          },
          {
            "x": 160,
            "y": 64,
            "w": 40,
            "h": 32
          },
          {
            "x": 200,
            "y": 64,
            "w": 40,
            "h": 32
          }
        ],
        "frameDuration": 0.12,
        "loop": false
      }
    }
  },
  {
    "id": "ghost_galleon",
    "assetPath": "assets/sprites/enemies/ghost_galleon.png",
    "frameWidth": 40,
    "frameHeight": 32,
    "animations": {
      "sail": {
        "name": "sail",
        "frames": [
          {
            "x": 0,
            "y": 0,
            "w": 40,
            "h": 32
          },
          {
            "x": 40,
            "y": 0,
            "w": 40,
            "h": 32
          },
          {
            "x": 80,
            "y": 0,
            "w": 40,
            "h": 32
          },
          {
            "x": 120,
            "y": 0,
            "w": 40,
            "h": 32
          },
          {
            "x": 160,
            "y": 0,
            "w": 40,
            "h": 32
          },
          {
            "x": 200,
            "y": 0,
            "w": 40,
            "h": 32
          },
          {
            "x": 240,
            "y": 0,
            "w": 40,
            "h": 32
          },
          {
            "x": 280,
            "y": 0,
            "w": 40,
            "h": 32
          }
        ],
        "frameDuration": 0.18,
        "loop": true
      },
      "hit": {
        "name": "hit",
        "frames": [
          {
            "x": 0,
            "y": 32,
            "w": 40,
            "h": 32
          },
          {
            "x": 40,
            "y": 32,
            "w": 40,
            "h": 32
          },
          {
            "x": 80,
            "y": 32,
            "w": 40,
            "h": 32
          }
        ],
        "frameDuration": 0.09,
        "loop": false
      },
      "death": {
        "name": "death",
        "frames": [
          {
            "x": 0,
            "y": 64,
            "w": 40,
            "h": 32
          },
          {
            "x": 40,
            "y": 64,
            "w": 40,
            "h": 32
          },
          {
            "x": 80,
            "y": 64,
            "w": 40,
            "h": 32
          },
          {
            "x": 120,
            "y": 64,
            "w": 40,
            "h": 32
          },
          {
            "x": 160,
            "y": 64,
            "w": 40,
            "h": 32
          },
          {
            "x": 200,
            "y": 64,
            "w": 40,
            "h": 32
          }
        ],
        "frameDuration": 0.12,
        "loop": false
      }
    }
  },
  {
    "id": "lancero",
    "assetPath": "assets/sprites/enemies/lancero.png",
    "frameWidth": 48,
    "frameHeight": 64,
    "anchor": {
      "x": 0.5,
      "y": 1
    },
    "animations": {
      "idle": {
        "name": "idle",
        "frames": [
          {
            "x": 0,
            "y": 0,
            "w": 172,
            "h": 192
          },
          {
            "x": 172,
            "y": 0,
            "w": 172,
            "h": 192
          },
          {
            "x": 344,
            "y": 0,
            "w": 172,
            "h": 192
          },
          {
            "x": 516,
            "y": 0,
            "w": 172,
            "h": 192
          },
          {
            "x": 688,
            "y": 0,
            "w": 172,
            "h": 192
          },
          {
            "x": 860,
            "y": 0,
            "w": 172,
            "h": 192
          },
          {
            "x": 1032,
            "y": 0,
            "w": 172,
            "h": 192
          },
          {
            "x": 1204,
            "y": 0,
            "w": 172,
            "h": 192
          }
        ],
        "frameDuration": 0.12,
        "loop": true
      },
      "walk": {
        "name": "walk",
        "frames": [
          {
            "x": 0,
            "y": 192,
            "w": 172,
            "h": 192
          },
          {
            "x": 172,
            "y": 192,
            "w": 172,
            "h": 192
          },
          {
            "x": 344,
            "y": 192,
            "w": 172,
            "h": 192
          },
          {
            "x": 516,
            "y": 192,
            "w": 172,
            "h": 192
          },
          {
            "x": 688,
            "y": 192,
            "w": 172,
            "h": 192
          },
          {
            "x": 860,
            "y": 192,
            "w": 172,
            "h": 192
          },
          {
            "x": 1032,
            "y": 192,
            "w": 172,
            "h": 192
          },
          {
            "x": 1204,
            "y": 192,
            "w": 172,
            "h": 192
          }
        ],
        "frameDuration": 0.09,
        "loop": true
      },
      "attack": {
        "name": "attack",
        "frames": [
          {
            "x": 0,
            "y": 384,
            "w": 172,
            "h": 192
          },
          {
            "x": 172,
            "y": 384,
            "w": 172,
            "h": 192
          },
          {
            "x": 344,
            "y": 384,
            "w": 172,
            "h": 192
          },
          {
            "x": 516,
            "y": 384,
            "w": 172,
            "h": 192
          },
          {
            "x": 688,
            "y": 384,
            "w": 172,
            "h": 192
          },
          {
            "x": 860,
            "y": 384,
            "w": 172,
            "h": 192
          },
          {
            "x": 1032,
            "y": 384,
            "w": 172,
            "h": 192
          },
          {
            "x": 1204,
            "y": 384,
            "w": 172,
            "h": 192
          }
        ],
        "frameDuration": 0.07,
        "loop": false
      },
      "hurt": {
        "name": "hurt",
        "frames": [
          {
            "x": 0,
            "y": 576,
            "w": 172,
            "h": 192
          },
          {
            "x": 172,
            "y": 576,
            "w": 172,
            "h": 192
          },
          {
            "x": 344,
            "y": 576,
            "w": 172,
            "h": 192
          },
          {
            "x": 516,
            "y": 576,
            "w": 172,
            "h": 192
          },
          {
            "x": 688,
            "y": 576,
            "w": 172,
            "h": 192
          },
          {
            "x": 860,
            "y": 576,
            "w": 172,
            "h": 192
          }
        ],
        "frameDuration": 0.1,
        "loop": false
      }
    }
  },
  {
    "id": "echorunner_kuchisake_onna",
    "assetPath": "assets/sprites/enemies/kichisake-onna.png",
    "frameWidth": 160,
    "frameHeight": 143,
    "anchor": {
      "x": 0.5,
      "y": 1
    },
    "animations": {
      "idle": {
        "name": "idle",
        "frames": [
          {
            "x": 360,
            "y": 55,
            "w": 145,
            "h": 143
          }
        ],
        "frameDuration": 1,
        "loop": true
      },
      "walk": {
        "name": "walk",
        "frames": [
          {
            "x": 695,
            "y": 60,
            "w": 160,
            "h": 138
          }
        ],
        "frameDuration": 0.12,
        "loop": true
      },
      "attack": {
        "name": "attack",
        "frames": [
          {
            "x": 680,
            "y": 438,
            "w": 180,
            "h": 127
          }
        ],
        "frameDuration": 0.12,
        "loop": false
      },
      "hurt": {
        "name": "hurt",
        "frames": [
          {
            "x": 850,
            "y": 250,
            "w": 165,
            "h": 125
          }
        ],
        "frameDuration": 0.1,
        "loop": false
      },
      "death": {
        "name": "death",
        "frames": [
          {
            "x": 325,
            "y": 645,
            "w": 185,
            "h": 90
          }
        ],
        "frameDuration": 0.12,
        "loop": false
      }
    }
  },
  {
    "id": "urban_big_house",
    "assetPath": "assets/sprites/background/urban/big_house.png",
    "frameWidth": 260,
    "frameHeight": 230,
    "sourceMode": "full-image",
    "anchor": {
      "x": 0.5,
      "y": 1
    },
    "animations": {
      "idle": {
        "name": "idle",
        "frames": [],
        "frameDuration": 1,
        "loop": true
      }
    }
  },
  {
    "id": "urban_house_01",
    "assetPath": "assets/sprites/background/urban/casa1.png",
    "frameWidth": 260,
    "frameHeight": 230,
    "sourceMode": "full-image",
    "anchor": {
      "x": 0.5,
      "y": 1
    },
    "animations": {
      "idle": {
        "name": "idle",
        "frames": [],
        "frameDuration": 1,
        "loop": true
      }
    }
  },
  {
    "id": "urban_house_03",
    "assetPath": "assets/sprites/background/urban/casa3.png",
    "frameWidth": 260,
    "frameHeight": 230,
    "sourceMode": "full-image",
    "anchor": {
      "x": 0.5,
      "y": 1
    },
    "animations": {
      "idle": {
        "name": "idle",
        "frames": [],
        "frameDuration": 1,
        "loop": true
      }
    }
  },
  {
    "id": "urban_house_04",
    "assetPath": "assets/sprites/background/urban/casa4.png",
    "frameWidth": 260,
    "frameHeight": 230,
    "sourceMode": "full-image",
    "anchor": {
      "x": 0.5,
      "y": 1
    },
    "animations": {
      "idle": {
        "name": "idle",
        "frames": [],
        "frameDuration": 1,
        "loop": true
      }
    }
  },
  {
    "id": "urban_large_house",
    "assetPath": "assets/sprites/background/urban/casa_grande.png",
    "frameWidth": 260,
    "frameHeight": 230,
    "sourceMode": "full-image",
    "anchor": {
      "x": 0.5,
      "y": 1
    },
    "animations": {
      "idle": {
        "name": "idle",
        "frames": [],
        "frameDuration": 1,
        "loop": true
      }
    }
  },
  {
    "id": "urban_small_houses",
    "assetPath": "assets/sprites/background/urban/small_houses.png",
    "frameWidth": 260,
    "frameHeight": 230,
    "sourceMode": "full-image",
    "anchor": {
      "x": 0.5,
      "y": 1
    },
    "animations": {
      "idle": {
        "name": "idle",
        "frames": [],
        "frameDuration": 1,
        "loop": true
      }
    }
  },
  {
    "id": "urban_casita_01",
    "assetPath": "assets/sprites/background/urban/casita1.png",
    "frameWidth": 260,
    "frameHeight": 230,
    "sourceMode": "full-image",
    "anchor": {
      "x": 0.5,
      "y": 1
    },
    "animations": {
      "idle": {
        "name": "idle",
        "frames": [],
        "frameDuration": 1,
        "loop": true
      }
    }
  },
  {
    "id": "urban_casita_02",
    "assetPath": "assets/sprites/background/urban/casita2.png",
    "frameWidth": 260,
    "frameHeight": 230,
    "sourceMode": "full-image",
    "anchor": {
      "x": 0.5,
      "y": 1
    },
    "animations": {
      "idle": {
        "name": "idle",
        "frames": [],
        "frameDuration": 1,
        "loop": true
      }
    }
  },
  {
    "id": "urban_casita_04",
    "assetPath": "assets/sprites/background/urban/casita4.png",
    "frameWidth": 260,
    "frameHeight": 230,
    "sourceMode": "full-image",
    "anchor": {
      "x": 0.5,
      "y": 1
    },
    "animations": {
      "idle": {
        "name": "idle",
        "frames": [],
        "frameDuration": 1,
        "loop": true
      }
    }
  },
  {
    "id": "urban_casita_05",
    "assetPath": "assets/sprites/background/urban/casita5.png",
    "frameWidth": 260,
    "frameHeight": 230,
    "sourceMode": "full-image",
    "anchor": {
      "x": 0.5,
      "y": 1
    },
    "animations": {
      "idle": {
        "name": "idle",
        "frames": [],
        "frameDuration": 1,
        "loop": true
      }
    }
  },
  {
    "id": "urban_casita_07",
    "assetPath": "assets/sprites/background/urban/casita7.png",
    "frameWidth": 260,
    "frameHeight": 230,
    "sourceMode": "full-image",
    "anchor": {
      "x": 0.5,
      "y": 1
    },
    "animations": {
      "idle": {
        "name": "idle",
        "frames": [],
        "frameDuration": 1,
        "loop": true
      }
    }
  },
  {
    "id": "tower_basic_art",
    "assetPath": "assets/sprites/towers/tower1.png",
    "frameWidth": 34,
    "frameHeight": 34,
    "sourceMode": "full-image",
    "anchor": {
      "x": 0.5,
      "y": 0.5
    },
    "animations": {
      "idle": {
        "name": "idle",
        "frames": [],
        "frameDuration": 1,
        "loop": true
      }
    }
  },
  {
    "id": "tower_sniper_art",
    "assetPath": "assets/sprites/towers/tower2.png",
    "frameWidth": 34,
    "frameHeight": 34,
    "sourceMode": "full-image",
    "anchor": {
      "x": 0.5,
      "y": 0.5
    },
    "animations": {
      "idle": {
        "name": "idle",
        "frames": [],
        "frameDuration": 1,
        "loop": true
      }
    }
  }
] as const satisfies readonly LegacyManualSpriteSheet[];
