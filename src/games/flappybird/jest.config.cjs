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
    '^@tiny-aster/renderer-canvas$': path.resolve(__dirname, "../../../packages/renderer-canvas/src/index.ts"),
    '^@tiny-aster/renderer-skia$': path.resolve(__dirname, "../../../packages/renderer-skia/src/index.ts"),
    '^@tiny-aster/gameplay-kit$': path.resolve(__dirname, "../../../packages/gameplay-kit/src/index.ts"),
    '^@tiny-aster/core$': path.resolve(__dirname, "../../../packages/core/src/index.ts"),
    '^@shopify/react-native-skia$': path.resolve(__dirname, "jest.skiaStub.cjs"),
    '\\.(png)$': path.resolve(__dirname, "../../../packages/core/tests/__mocks__/jest.pngStub.cjs"),
  }
};
