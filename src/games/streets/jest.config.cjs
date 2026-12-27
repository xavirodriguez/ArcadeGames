/** @type {import('jest').Config} */
module.exports = {
  setupFilesAfterEnv: ['../../../jest.setup.js'],
  displayName: 'streets',
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>"],
  testMatch: ["**/__tests__/**/*.test.ts"],
  moduleNameMapper: {
    "^@arcadekernel/core$": "<rootDir>/../../../packages/core/src/index.ts",
    "^@arcadekernel/gameplay-kit$": "<rootDir>/../../../packages/gameplay-kit/src/index.ts",
    "^@arcadekernel/renderer-canvas$": "<rootDir>/../../../packages/renderer-canvas/src/index.ts"
  },
  transform: {
    "^.+\\.tsx?$": [
      "ts-jest",
      {
        tsconfig: "<rootDir>/../../../tsconfig.json"
      }
    ]
  },
  moduleFileExtensions: ["ts", "tsx", "js", "json"]
};