const fs = require("fs");
const path = require("path");
const { writePng, rect, circle, line } = require("./make-png.js");

const ROOT = "/Users/javierrodriguez/React-Projects/asteroides";
const SRC = path.join(ROOT, "assets/sprites/sources/shmup");

// Palette (sumi-e art bible)
const INK = [0x15, 0x15, 0x15, 0xFF];
const PLAYER = [0x4D, 0xA3, 0xFF, 0xFF];   // spirit-blue
const CORE = [0x9C, 0xD0, 0xFF, 0xFF];      // canopy
const THREAT = [0xB3, 0x26, 0x1E, 0xFF];    // crimson
const THREAT_GLOW = [0xFF, 0x3B, 0x30, 0xFF];
const GOLD = [0xE3, 0xA9, 0x2F, 0xFF];      // gold
const PAPER = [0xE7, 0xDF, 0xCB, 0xFF];
const MOUNTAIN = [0x8F, 0xA3, 0xB3, 0xFF];
const MIST = [0xC9, 0xD1, 0xD2, 0xFF];
const TRANSPARENT = [0, 0, 0, 0];

function sheetDir(id) {
  const d = path.join(SRC, id);
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function writeJson(file, obj) {
  fs.writeFileSync(file, JSON.stringify(obj, null, 2) + "\n");
}

function config(id, fw, fh, anchor = { x: 0.5, y: 0.5 }, sourceMode = "frames", animations = {}) {
  return {
    id, frameWidth: fw, frameHeight: fh, sourceMode, anchor,
    ...(Object.keys(animations).length ? { animations } : {})
  };
}

const assets = [];

// ---------- ASSET-026: player ships (128x96, 32x32 cells, 4x3 grid) ----------
{
  const id = "shmup_player_ships";
  const d = sheetDir(id);
  const w = 128, h = 96, cw = 32, ch = 32;
  const rgba = new Uint8Array(w * h * 4);
  // fill transparent
  for (let i = 0; i < rgba.length; i += 4) { rgba[i+3] = 0; }
  // Row 0: Type-A bank-left/center/right/thruster (4 frames)
  // Row 1: Type-B
  // Row 2: Type-C + options
  const frames = [
    { gx: 0, gy: 0, label: "typeA_center" },
    { gx: 1, gy: 0, label: "typeA_bankL" },
    { gx: 2, gy: 0, label: "typeA_bankR" },
    { gx: 3, gy: 0, label: "typeA_thrust" },
    { gx: 0, gy: 1, label: "typeB" },
    { gx: 1, gy: 1, label: "typeB" },
    { gx: 2, gy: 1, label: "typeC" },
    { gx: 3, gy: 1, label: "typeC" },
    { gx: 0, gy: 2, label: "option" },
    { gx: 1, gy: 2, label: "option" },
  ];
  for (const f of frames) {
    const x = f.gx * cw, y = f.gy * ch;
    if (f.label.startsWith("typeA")) {
      // delta-wing fighter in spirit blue, ink outline
      rect(rgba, w, h, x+10, y+4, 12, 20, INK);          // outline hull
      rect(rgba, w, h, x+11, y+5, 10, 18, PLAYER);       // fuselage
      rect(rgba, w, h, x+14, y+7, 4, 10, CORE);          // canopy
      rect(rgba, w, h, x+6, y+20, 4, 8, PLAYER);         // left wing
      rect(rgba, w, h, x+22, y+20, 4, 8, PLAYER);        // right wing
      rect(rgba, w, h, x+14, y+24, 4, 6, [0x20,0x60,0x90,0xFF]); // thruster
      line(rgba, w, h, x+16, y+4, x+16, y+0, INK, 2);    // nose
    } else if (f.label === "option") {
      circle(rgba, w, h, x+16, y+16, 10, INK);
      circle(rgba, w, h, x+16, y+16, 6, PLAYER);
      circle(rgba, w, h, x+16, y+16, 3, CORE);
    } else {
      // typeB/typeC variants: simpler silhouette
      rect(rgba, w, h, x+12, y+6, 8, 16, INK);
      rect(rgba, w, h, x+13, y+7, 6, 14, PLAYER);
      rect(rgba, w, h, x+15, y+9, 2, 6, CORE);
      rect(rgba, w, h, x+9, y+19, 4, 6, PLAYER);
      rect(rgba, w, h, x+19, y+19, 4, 6, PLAYER);
    }
  }
  writePng(path.join(d, "sheet.png"), w, h, rgba);
  writeJson(path.join(d, "sheet.json"), {
    frames: Array.from({length: 12}, (_, i) => ({ frame: { x: (i%4)*32, y: Math.floor(i/4)*32, w: 32, h: 32 }, duration: 100 })),
    meta: { size: { w, h }, frameTags: [
      { name: "idle", from: 0, to: 3, direction: "forward" },
      { name: "type_b", from: 4, to: 5, direction: "forward" },
      { name: "type_c", from: 6, to: 7, direction: "forward" },
      { name: "option", from: 8, to: 9, direction: "forward" }
    ] }
  });
  writeJson(path.join(d, "config.json"), config(id, 32, 32, {x:0.5,y:0.5}, "frames", {
    idle: { loop: true }, type_b: { loop: true }, type_c: { loop: true }, option: { loop: true }
  }));
  assets.push(id);
}

// ---------- ASSET-027: common enemies (128x192, 32x32, 4x6 grid, 6 types) ----------
{
  const id = "shmup_enemies_common";
  const d = sheetDir(id);
  const w = 128, h = 192, cw = 32, ch = 32;
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < rgba.length; i += 4) { rgba[i+3] = 0; }
  const types = ["drone","interceptor","turret","carrier","diver","escort"];
  types.forEach((t, gi) => {
    const gx = gi % 4, gy = Math.floor(gi / 4);
    const x = gx * cw, y = gy * ch;
    // downward-pointing threat silhouette in crimson + ink
    rect(rgba, w, h, x+12, y+4, 8, 18, INK);        // body outline
    rect(rgba, w, h, x+13, y+5, 6, 16, THREAT);     // hull
    rect(rgba, w, h, x+6, y+13, 4, 8, THREAT);      // left wing
    rect(rgba, w, h, x+22, y+13, 4, 8, THREAT);     // right wing
    circle(rgba, w, h, x+16, y+10, 4, INK);         // core
    if (t === "carrier") {
      rect(rgba, w, h, x+14, y+24, 4, 6, GOLD);     // gold power marking
    }
    if (t === "escort") {
      rect(rgba, w, h, x+14, y+24, 4, 4, INK);      // shield rim
      circle(rgba, w, h, x+16, y+16, 10, [0xB3,0x26,0x1E,0x60]);
    }
  });
  writePng(path.join(d, "sheet.png"), w, h, rgba);
  writeJson(path.join(d, "sheet.json"), {
    frames: Array.from({length: 24}, (_, i) => ({ frame: { x: (i%4)*32, y: Math.floor(i/4)*32, w: 32, h: 32 }, duration: 120 })),
    meta: { size: { w, h }, frameTags: types.map((t,i) => ({ name: t, from: i*4, to: i*4+3, direction: "forward" })) }
  });
  writeJson(path.join(d, "config.json"), config(id, 32, 32, {x:0.5,y:0.5}));
  assets.push(id);
}

// ---------- ASSET-028: midbosses (512x256, 128x128, 4x2 grid) ----------
{
  const id = "shmup_midbosses";
  const d = sheetDir(id);
  const w = 512, h = 256, cw = 128, ch = 128;
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < rgba.length; i += 4) { rgba[i+3] = 0; }
  // twin-rotor fortress + sky catamaran
  const bosses = [
    { gx:0,gy:0, name:"twin_rotor" },
    { gx:1,gy:0, name:"catamaran" },
    { gx:2,gy:0, name:"twin_rotor_hit" },
    { gx:3,gy:0, name:"catamaran_hit" },
    { gx:0,gy:1, name:"twin_rotor_death" },
    { gx:1,gy:1, name:"catamaran_death" },
    { gx:2,gy:1, name:"idle" },
    { gx:3,gy:1, name:"idle" },
  ];
  bosses.forEach(b => {
    const x = b.gx * cw, y = b.gy * ch;
    rect(rgba, w, h, x+20, y+20, 88, 88, INK);       // armor outline
    rect(rgba, w, h, x+24, y+24, 80, 80, THREAT);    // armor plating
    circle(rgba, w, h, x+64, y+64, 16, THREAT_GLOW); // exposed core
    rect(rgba, w, h, x+12, y+60, 12, 16, INK);       // paneling left
    rect(rgba, w, h, x+104, y+60, 12, 16, INK);      // paneling right
    line(rgba, w, h, x+64, y+12, x+64, y+20, INK, 3); // rotor mast
  });
  writePng(path.join(d, "sheet.png"), w, h, rgba);
  writeJson(path.join(d, "sheet.json"), {
    frames: Array.from({length: 8}, (_, i) => ({ frame: { x: (i%4)*128, y: Math.floor(i/4)*128, w: 128, h: 128 }, duration: 150 })),
    meta: { size: { w, h }, frameTags: [
      { name: "idle", from: 0, to: 1, direction: "forward" },
      { name: "hit", from: 2, to: 3, direction: "forward" },
      { name: "death", from: 4, to: 5, direction: "forward" },
      { name: "idle_b", from: 6, to: 7, direction: "forward" }
    ] }
  });
  writeJson(path.join(d, "config.json"), config(id, 128, 128, {x:0.5,y:0.5}));
  assets.push(id);
}

// ---------- ASSET-029: Cloud Serpent boss (1024x512, 256x256, 4x2 grid) ----------
{
  const id = "shmup_boss_cloud_serpent";
  const d = sheetDir(id);
  const w = 1024, h = 512, cw = 256, ch = 256;
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < rgba.length; i += 4) { rgba[i+3] = 0; }
  const parts = ["head","wingL","wingR","body","head_hit","wing_hit","body_coil","idle"];
  parts.forEach((p, i) => {
    const gx = i % 4, gy = Math.floor(i / 4);
    const x = gx * cw, y = gy * ch;
    const cx = x + cw/2, cy = y + ch/2;
    // serpent body coil (sinuous)
    rect(rgba, w, h, x+40, y+60, 176, 136, INK);         // ink scales
    rect(rgba, w, h, x+48, y+68, 160, 120, [0x2A,0x2A,0x2A,0xFF]); // scale detail
    circle(rgba, w, h, cx, cy-40, 30, THREAT_GLOW);      // crimson mouth/core
    rect(rgba, w, h, x+60, y+100, 40, 40, MOUNTAIN);     // slate cloud crest L
    rect(rgba, w, h, x+156, y+100, 40, 40, MOUNTAIN);    // slate cloud crest R
    line(rgba, w, h, x+40, y+190, x+216, y+190, INK, 4); // underside
  });
  writePng(path.join(d, "sheet.png"), w, h, rgba);
  writeJson(path.join(d, "sheet.json"), {
    frames: Array.from({length: 8}, (_, i) => ({ frame: { x: (i%4)*256, y: Math.floor(i/4)*256, w: 256, h: 256 }, duration: 120 })),
    meta: { size: { w, h }, frameTags: [
      { name: "idle", from: 0, to: 1, direction: "forward" },
      { name: "wind_attack", from: 2, to: 4, direction: "forward" },
      { name: "phase_break", from: 5, to: 7, direction: "forward" }
    ] }
  });
  writeJson(path.join(d, "config.json"), config(id, 256, 256, {x:0.5,y:0.5}));
  assets.push(id);
}

// ---------- ASSET-030: bullets/pickups/graze (256x128, 32x32, 8x4 grid) ----------
{
  const id = "shmup_bullets_pickups";
  const d = sheetDir(id);
  const w = 256, h = 128, cw = 32, ch = 32;
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < rgba.length; i += 4) { rgba[i+3] = 0; }
  // player shots (spirit blue), enemy orbs (crimson), pickups (gold), graze ring
  const cells = [
    {gx:0,gy:0,kind:"player_needle"}, {gx:1,gy:0,kind:"player_focus"},
    {gx:2,gy:0,kind:"enemy_orb"}, {gx:3,gy:0,kind:"enemy_needle"},
    {gx:4,gy:0,kind:"enemy_dart"}, {gx:5,gy:0,kind:"enemy_laser"},
    {gx:6,gy:0,kind:"enemy_rice"}, {gx:7,gy:0,kind:"graze_ring"},
    {gx:0,gy:1,kind:"pickup_small"}, {gx:1,gy:1,kind:"pickup_large"},
    {gx:2,gy:1,kind:"graze_pulse"}, {gx:3,gy:1,kind:"graze_pulse"},
    {gx:4,gy:1,kind:"idle"}, {gx:5,gy:1,kind:"idle"},
    {gx:6,gy:1,kind:"idle"}, {gx:7,gy:1,kind:"idle"},
  ];
  cells.forEach(c => {
    const x = c.gx*cw, y = c.gy*ch;
    if (c.kind === "player_needle") { rect(rgba,w,h,x+14,y+4,4,20,PLAYER); circle(rgba,w,h,x+16,y+4,4,CORE); }
    else if (c.kind === "player_focus") { rect(rgba,w,h,x+14,y+6,4,16,[0x70,0xB0,0xFF,0xFF]); circle(rgba,w,h,x+16,y+6,3,[0xD0,0xE8,0xFF,0xFF]); }
    else if (c.kind === "enemy_orb") { circle(rgba,w,h,x+16,y+16,10,THREAT); circle(rgba,w,h,x+16,y+16,5,[0xFF,0xFF,0xFF,0xFF]); }
    else if (c.kind === "enemy_needle") { rect(rgba,w,h,x+14,y+4,4,20,THREAT); circle(rgba,w,h,x+16,y+4,4,[0xFF,0xFF,0xFF,0xFF]); }
    else if (c.kind === "enemy_dart") { rect(rgba,w,h,x+12,y+8,8,16,THREAT); circle(rgba,w,h,x+16,y+8,4,[0xFF,0xFF,0xFF,0xFF]); }
    else if (c.kind === "enemy_laser") { rect(rgba,w,h,x+12,y+4,8,24,THREAT_GLOW); rect(rgba,w,h,x+14,y+4,4,24,[0xFF,0xFF,0xFF,0xFF]); }
    else if (c.kind === "enemy_rice") { rect(rgba,w,h,x+14,y+10,4,12,THREAT); circle(rgba,w,h,x+16,y+10,3,[0xFF,0xFF,0xFF,0xFF]); }
    else if (c.kind === "graze_ring") { rect(rgba,w,h,x+8,y+8,16,16,[0x4D,0xA3,0xFF,0x80]); circle(rgba,w,h,x+16,y+16,10,[0x4D,0xA3,0xFF,0xFF]); }
    else if (c.kind === "pickup_small") { rect(rgba,w,h,x+12,y+12,8,8,GOLD); rect(rgba,w,h,x+15,y+10,2,2,[0xD7,0x47,0x3F,0xFF]); }
    else if (c.kind === "pickup_large") { rect(rgba,w,h,x+10,y+10,12,12,GOLD); rect(rgba,w,h,x+14,y+8,4,4,[0xD7,0x47,0x3F,0xFF]); }
    else if (c.kind === "graze_pulse") { circle(rgba,w,h,x+16,y+16,10,[0xE3,0xA9,0x2F,0x60]); circle(rgba,w,h,x+16,y+16,6,[0xE3,0xA9,0x2F,0xFF]); }
  });
  writePng(path.join(d, "sheet.png"), w, h, rgba);
  writeJson(path.join(d, "sheet.json"), {
    frames: Array.from({length: 32}, (_, i) => ({ frame: { x: (i%8)*32, y: Math.floor(i/8)*32, w: 32, h: 32 }, duration: 100 })),
    meta: { size: { w, h }, frameTags: [
      { name: "player_shot", from: 0, to: 1, direction: "forward" },
      { name: "enemy_bullet", from: 2, to: 6, direction: "forward" },
      { name: "graze", from: 7, to: 11, direction: "forward" },
      { name: "pickup", from: 8, to: 9, direction: "forward" }
    ] }
  });
  writeJson(path.join(d, "config.json"), config(id, 32, 32, {x:0.5,y:0.5}));
  assets.push(id);
}

// ---------- ASSET-031: explosions/bomb flash (256x128, 64x64, 4x2 grid) ----------
{
  const id = "shmup_vfx_explosions";
  const d = sheetDir(id);
  const w = 256, h = 128, cw = 64, ch = 64;
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < rgba.length; i += 4) { rgba[i+3] = 0; }
  // enemy burst (4 frames row0) + bomb wave (4 frames row1)
  const vfx = [
    {gx:0,gy:0,kind:"burst1"},{gx:1,gy:0,kind:"burst2"},{gx:2,gy:0,kind:"burst3"},{gx:3,gy:0,kind:"burst4"},
    {gx:0,gy:1,kind:"bomb1"},{gx:1,gy:1,kind:"bomb2"},{gx:2,gy:1,kind:"bomb3"},{gx:3,gy:1,kind:"bomb4"},
  ];
  vfx.forEach(v => {
    const x = v.gx*cw, y = v.gy*ch;
    const r = 8 + (v.gx%4)*8;
    const color = v.gy === 0 ? THREAT_GLOW : PLAYER;
    circle(rgba,w,h,x+32,y+32,r,color);
    rect(rgba,w,h,x+32-r/2,y+32-r/2,r,r,[0x15,0x15,0x15,0x40]); // ink splatter hint
    if (v.kind.startsWith("bomb")) {
      circle(rgba,w,h,x+32,y+32,r/2,[0x9C,0xD0,0xFF,0xFF]);
    }
  });
  writePng(path.join(d, "sheet.png"), w, h, rgba);
  writeJson(path.join(d, "sheet.json"), {
    frames: Array.from({length: 8}, (_, i) => ({ frame: { x: (i%4)*64, y: Math.floor(i/4)*64, w: 64, h: 64 }, duration: 80 })),
    meta: { size: { w, h }, frameTags: [
      { name: "burst", from: 0, to: 3, direction: "forward" },
      { name: "bomb_flash", from: 4, to: 7, direction: "forward" }
    ] }
  });
  writeJson(path.join(d, "config.json"), config(id, 64, 64, {x:0.5,y:0.5}));
  assets.push(id);
}

// ---------- ASSET-032: parallax BG (512x256, two 256x256 tileable layers) ----------
{
  const id = "shmup_bg_stage1_parallax";
  const d = sheetDir(id);
  const w = 512, h = 256, cw = 256, ch = 256;
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < rgba.length; i += 4) { rgba[i+3] = 0; }
  // Layer 0: distant mountains (slate blue on paper)
  rect(rgba, w, h, 0, 0, cw, ch, PAPER);
  for (let i = 0; i < 5; i++) {
    const mx = (i * 53) % cw;
    rect(rgba, w, h, mx, ch-40, 40+i*8, 40, MOUNTAIN);
    rect(rgba, w, h, mx+10, ch-28, 20+i*6, 28, MIST);
  }
  // Layer 1: clouds (right half)
  rect(rgba, w, h, cw, 0, cw, ch, PAPER);
  circle(rgba, w, h, cw+80, 60, 45, MIST);
  circle(rgba, w, h, cw+160, 100, 55, [0xE1,0xDB,0xC8,0xFF]);
  circle(rgba, w, h, cw+200, 150, 40, MIST);
  writePng(path.join(d, "sheet.png"), w, h, rgba);
  writeJson(path.join(d, "sheet.json"), {
    frames: [
      { frame: { x: 0, y: 0, w: 256, h: 256 }, duration: 1000 },
      { frame: { x: 256, y: 0, w: 256, h: 256 }, duration: 1000 }
    ],
    meta: { size: { w, h }, frameTags: [
      { name: "mountains", from: 0, to: 0, direction: "forward" },
      { name: "clouds", from: 1, to: 1, direction: "forward" }
    ] }
  });
  writeJson(path.join(d, "config.json"), config(id, 256, 256, {x:0.5,y:0.5}));
  assets.push(id);
}

// ---------- ASSET-033: HUD (256x128, full-image or frames) ----------
{
  const id = "shmup_ui_hud";
  const d = sheetDir(id);
  const w = 256, h = 128, cw = 32, ch = 32;
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < rgba.length; i += 4) { rgba[i+3] = 0; }
  // life ship icon, bomb talisman, power pips, boss HP scroll frame, graze badge
  const cells = [
    {gx:0,gy:0,kind:"life"},{gx:1,gy:0,kind:"bomb"},{gx:2,gy:0,kind:"pip1"},{gx:3,gy:0,kind:"pip2"},
    {gx:4,gy:0,kind:"pip3"},{gx:5,gy:0,kind:"pip4"},{gx:6,gy:0,kind:"scroll"},{gx:7,gy:0,kind:"graze"},
    {gx:0,gy:1,kind:"idle"},{gx:1,gy:1,kind:"idle"},{gx:2,gy:1,kind:"idle"},{gx:3,gy:1,kind:"idle"},
    {gx:4,gy:1,kind:"idle"},{gx:5,gy:1,kind:"idle"},{gx:6,gy:1,kind:"idle"},{gx:7,gy:1,kind:"idle"},
  ];
  cells.forEach(c => {
    const x = c.gx*cw, y = c.gy*ch;
    if (c.kind === "life") { rect(rgba,w,h,x+10,y+6,12,20,INK); rect(rgba,w,h,x+11,y+7,10,18,PLAYER); }
    else if (c.kind === "bomb") { rect(rgba,w,h,x+10,y+8,12,16,[0xD7,0x47,0x3F,0xFF]); rect(rgba,w,h,x+13,y+10,6,6,[0xE3,0xA9,0x2F,0xFF]); }
    else if (c.kind.startsWith("pip")) { rect(rgba,w,h,x+12,y+14,8,8,GOLD); rect(rgba,w,h,x+14,y+16,4,4,[0x4D,0xA3,0xFF,0xFF]); }
    else if (c.kind === "scroll") { rect(rgba,w,h,x+4,y+8,24,16,[0xB9,0xA2,0x72,0xFF]); rect(rgba,w,h,x+8,y+12,16,8,[0xB3,0x26,0x1E,0xFF]); }
    else if (c.kind === "graze") { rect(rgba,w,h,x+8,y+8,16,16,[0x15,0x15,0x15,0xFF]); circle(rgba,w,h,x+16,y+16,6,[0xE3,0xA9,0x2F,0xFF]); }
  });
  writePng(path.join(d, "sheet.png"), w, h, rgba);
  writeJson(path.join(d, "sheet.json"), {
    frames: Array.from({length: 16}, (_, i) => ({ frame: { x: (i%8)*32, y: Math.floor(i/8)*32, w: 32, h: 32 }, duration: 1000 })),
    meta: { size: { w, h }, frameTags: [
      { name: "idle", from: 0, to: 7, direction: "forward" },
      { name: "hud_b", from: 8, to: 15, direction: "forward" }
    ] }
  });
  writeJson(path.join(d, "config.json"), config(id, 32, 32, {x:0.5,y:0.5}));
  assets.push(id);
}

console.log("Generated", assets.length, "sprite sources:", assets.join(", "));
