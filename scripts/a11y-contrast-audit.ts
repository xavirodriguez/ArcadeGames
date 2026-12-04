#!/usr/bin/env tsx
/**
 * Accessibility Contrast Audit Script
 * Scans HUD components for color contrast compliance (WCAG 2.1 AA)
 * Target: 4.5:1 for normal text, 3:1 for large text (≥18pt or ≥14pt bold)
 */

import { readFileSync, readdirSync } from "fs";
import { join, extname } from "path";

interface ColorToken {
  name: string;
  value: string;
  file: string;
  line: number;
}

interface ContrastResult {
  token: ColorToken;
  bgColor: string;
  ratio: number;
  passes: { normal: boolean; large: boolean };
  severity: "pass" | "fail" | "warn";
}

// sRGB to linear RGB
function srgbToLinear(c: number): number {
  c = c / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

// Hex to RGB
function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace("#", "");
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  if (clean.length === 6) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  if (clean.length === 8) {
    // With alpha - ignore alpha for contrast
    return hexToRgb("#" + clean.slice(0, 6));
  }
  return null;
}

// RGBA string to RGB
function rgbaToRgb(rgba: string): { r: number; g: number; b: number } | null {
  const match = rgba.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*[\d.]+)?\)/);
  if (match) {
    return { r: parseInt(match[1]), g: parseInt(match[2]), b: parseInt(match[3]) };
  }
  return hexToRgb(rgba);
}

// Parse any color string
function parseColor(color: string): { r: number; g: number; b: number } | null {
  if (color.startsWith("#")) return hexToRgb(color);
  if (color.startsWith("rgb")) return rgbaToRgb(color);
  return null;
}

// Relative luminance
function relativeLuminance(r: number, g: number, b: number): number {
  const rl = srgbToLinear(r);
  const gl = srgbToLinear(g);
  const bl = srgbToLinear(b);
  return 0.2126 * rl + 0.7152 * gl + 0.0722 * bl;
}

// Contrast ratio
function contrastRatio(color1: string, color2: string): number {
  const c1 = parseColor(color1);
  const c2 = parseColor(color2);
  if (!c1 || !c2) return 0;
  
  const l1 = relativeLuminance(c1.r, c1.g, c1.b);
  const l2 = relativeLuminance(c2.r, c2.g, c2.b);
  
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  
  return (lighter + 0.05) / (darker + 0.05);
}

// Extract color tokens from theme files
function extractColorTokens(dir: string): ColorToken[] {
  const tokens: ColorToken[] = [];
  
  function scan(filePath: string) {
    const stat = require("fs").statSync(filePath);
    if (stat.isDirectory()) {
      readdirSync(filePath).forEach(f => scan(join(filePath, f)));
      return;
    }
    
    if (!filePath.endsWith(".ts") && !filePath.endsWith(".tsx")) return;
    if (filePath.includes("node_modules") || filePath.includes(".d.ts")) return;
    
    const content = readFileSync(filePath, "utf-8");
    const lines = content.split("\n");
    
    lines.forEach((line: string, i: number) => {
      // Match hex colors
      const hexMatches = line.match(/#[0-9a-fA-F]{3,8}/g);
      if (hexMatches) {
        hexMatches.forEach(h => {
          tokens.push({ name: "inline", value: h, file: filePath, line: i + 1 });
        });
      }
      
      // Match rgba/rgb colors
      const rgbaMatches = line.match(/rgba?\([\d\s,.]+\)/g);
      if (rgbaMatches) {
        rgbaMatches.forEach(r => {
          tokens.push({ name: "inline", value: r, file: filePath, line: i + 1 });
        });
      }
    });
  }
  
  scan(dir);
  return tokens;
}

// Known background colors from theme
const BACKGROUND_COLORS = [
  "rgba(10, 14, 39, 0.85)",  // hudBackground
  "rgba(0, 0, 0, 0.75)",     // overlayBackground
  "rgba(10, 14, 39, 0.92)",  // notification card
  "rgba(1, 12, 12, 0.8)",    // ready frame
  "rgba(10, 14, 39, 0.95)",  // panel
  "#0A0E27",                 // background
  "#0F172A",                 // backgroundSlate
  "rgba(3, 16, 15, 0.76)",   // panel
];

// Main audit
function runAudit() {
  console.log("🔍 Starting Accessibility Contrast Audit...\n");
  
  const hudDir = join(__dirname, "../src/components/ui/hud");
  const overlayDir = join(__dirname, "../src/components/ui/overlays");
  const themeDir = join(__dirname, "../src/theme");
  const froggerDir = join(__dirname, "../src/games/frogger/presentation");
  const arkanoidDir = join(__dirname, "../src/games/arkanoid/presentation");
  const hitrunDir = join(__dirname, "../src/games/hitandrun/presentation");
  const siDir = join(__dirname, "../src/games/space-invaders/presentation");
  const tdDir = join(__dirname, "../src/games/tower-defense/presentation");
  
  const allTokens: ColorToken[] = [];
  [hudDir, overlayDir, themeDir, froggerDir, arkanoidDir, hitrunDir, siDir, tdDir].forEach(d => {
    allTokens.push(...extractColorTokens(d));
  });
  
  console.log(`Found ${allTokens.length} color tokens to audit\n`);
  
  const results: ContrastResult[] = [];
  const failures: ContrastResult[] = [];
  
  allTokens.forEach(token => {
    // Check against each background
    BACKGROUND_COLORS.forEach(bg => {
      const ratio = contrastRatio(token.value, bg);
      const passesNormal = ratio >= 4.5;
      const passesLarge = ratio >= 3.0;
      
      let severity: "pass" | "fail" | "warn" = "pass";
      if (!passesNormal && !passesLarge) severity = "fail";
      else if (!passesNormal) severity = "warn";
      
      const result: ContrastResult = {
        token,
        bgColor: bg,
        ratio: Math.round(ratio * 100) / 100,
        passes: { normal: passesNormal, large: passesLarge },
        severity,
      };
      
      results.push(result);
      
      if (severity !== "pass") {
        failures.push(result);
      }
    });
  });
  
  // Group by token
  const tokenGroups = new Map<string, ContrastResult[]>();
  results.forEach(r => {
    const key = `${r.token.file}:${r.token.line}:${r.token.value}`;
    if (!tokenGroups.has(key)) tokenGroups.set(key, []);
    tokenGroups.get(key)!.push(r);
  });
  
  // Report worst contrast per token
  console.log("📊 Contrast Report (worst background per token):\n");
  
  tokenGroups.forEach((group, key) => {
    const worst = group.reduce((a, b) => a.ratio < b.ratio ? a : b);
    const icon = worst.severity === "fail" ? "❌" : worst.severity === "warn" ? "⚠️" : "✅";
    const shortFile = worst.token.file.replace("/Users/javierrodriguez/React-Projects/asteroides/", "");
    console.log(`${icon} ${shortFile}:${worst.token.line} | ${worst.token.value} on ${worst.bgColor.substring(0, 30)}... | Ratio: ${worst.ratio}:1 (Normal: ${worst.passes.normal ? "✓" : "✗"}, Large: ${worst.passes.large ? "✓" : "✗"})`);
  });
  
  console.log(`\n📈 Summary:`);
  console.log(`   Total checks: ${results.length}`);
  console.log(`   Pass: ${results.filter(r => r.severity === "pass").length}`);
  console.log(`   Warn (large only): ${results.filter(r => r.severity === "warn").length}`);
  console.log(`   Fail: ${results.filter(r => r.severity === "fail").length}`);
  
  if (failures.length > 0) {
    console.log("\n🚨 Failures requiring attention:");
    failures.forEach(f => {
      const shortFile = f.token.file.replace("/Users/javierrodriguez/React-Projects/asteroides/", "");
      console.log(`   ${shortFile}:${f.token.line} - ${f.token.value} on ${f.bgColor} = ${f.ratio}:1`);
    });
    process.exit(1);
  } else {
    console.log("\n✅ All contrast checks passed!");
    process.exit(0);
  }
}

runAudit();