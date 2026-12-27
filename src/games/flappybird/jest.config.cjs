const path = require("path");

/** @type {import('ts-jest').JestConfigWithTsJest} **/
module.exports = {
  setupFilesAfterEnv: ['../../../jest.setup.js'],
  displayName: 'flappybird',
  preset: 'ts-jest',
  transformIgnorePatterns: ['node_modules/(?!(.*react-native-skia))'],
  testEnvironment: 'node',
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      useESM: true,
    }],
  },
  extensionsToTreatAsEsm: ['.ts'],
  moduleNameMapper: {
    '^@arcadekernel/renderer-canvas$': path.resolve(__dirname, "../../../packages/renderer-canvas/src/index.ts"),
    '^@arcadekernel/renderer-skia$': path.resolve(__dirname, "../../../packages/renderer-skia/src/index.ts"),
    '^@arcadekernel/gameplay-kit$': path.resolve(__dirname, "../../../packages/gameplay-kit/src/index.ts"),
    '^@arcadekernel/core$': path.resolve(__dirname, "../../../packages/core/src/index.ts"),
    '^@shopify/react-native-skia$': path.resolve(__dirname, "jest.skiaStub.cjs"),
    '\\.(png)$': path.resolve(__dirname, "../../../packages/core/tests/__mocks__/jest.pngStub.cjs"),
  }
};
