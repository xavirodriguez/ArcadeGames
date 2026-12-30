import assert from "node:assert/strict";
import test from "node:test";
import {
  extractLocaleShape,
  findLocaleKeyParityViolations,
  findLocalizationImportViolations,
} from "./check-i18n-contract";

test("extracts nested locale key paths from explicit dictionary objects", () => {
  const source = `
    export const en = {
      menu: { title: "MENU" },
      exampleHud: { score: "Score", pause: "Pause" },
    };
  `;
  const result = extractLocaleShape(source, "en");
  assert.deepEqual(result.errors, []);
  assert.deepEqual([...result.keys].sort(), [
    "exampleHud.pause",
    "exampleHud.score",
    "menu.title",
  ]);
});

test("allows the documented legacy mission drift but rejects new key differences", () => {
  const en = new Set(["menu.example", "missions.doble_amenaza.title", "exampleHud.score"]);
  const es = new Set(["menu.example", "exampleHud.score"]);
  assert.deepEqual(findLocaleKeyParityViolations(en, es), []);

  en.add("exampleHud.newLabel");
  assert.deepEqual(findLocaleKeyParityViolations(en, es), ["en-only:exampleHud.newLabel"]);
});

test("flags static and dynamic localization imports from game-domain source", () => {
  const violations = findLocalizationImportViolations([
    {
      file: "packages/games/src/example/ExampleGame.ts",
      text: `
        import { useTranslation } from "../../../src/hooks/useTranslation";
        const dictionary = await import("@/locales/en");
      `,
    },
  ]);
  assert.deepEqual(
    violations.map((violation) => violation.specifier),
    ["../../../src/hooks/useTranslation", "@/locales/en"],
  );
});

test("does not flag ordinary domain imports", () => {
  const violations = findLocalizationImportViolations([
    {
      file: "packages/games/src/example/ExampleGame.ts",
      text: `
        import { World } from "@arcadekernel/core";
        import { GameState } from "./types/GameState";
      `,
    },
  ]);
  assert.deepEqual(violations, []);
});

test("reports syntax errors in locale dictionary files", () => {
  const result = extractLocaleShape(`export const en = { menu: { title: "OK", } ;`, "en");
  assert.ok(result.errors.some((error) => error.includes("Could not parse en.ts")));
});
