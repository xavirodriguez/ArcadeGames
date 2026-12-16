const path = require("path");

/** @type {import('ts-jest').JestConfigWithTsJest} **/
module.exports = {
  setupFilesAfterEnv: ['../../../jest.setup.js'],
  preset: 'ts-jest',
  testEnvironment: 'node',
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      useESM: true,
      tsconfig: {
        jsx: 'react-jsx'
      }
    }],
  },
  transformIgnorePatterns: [
    'node_modules/(?!(?:\\.pnpm/[^/]+/node_modules/)?(react-native-safe-area-context|@shopify/react-native-skia)/)'
  ],
  extensionsToTreatAsEsm: ['.ts', '.tsx'],
  roots: [
    '<rootDir>',
    path.resolve(__dirname, '../../../src/ui'),
    path.resolve(__dirname, '../../../src/components'),
    path.resolve(__dirname, '../../../src/hooks'),
    path.resolve(__dirname, '../../../src/debug'),
    path.resolve(__dirname, '../../../src/app/arkanoid')
  ],
  moduleNameMapper: {
    '^react-native-safe-area-context$': path.resolve(__dirname, "jest-mocks/react-native-safe-area-context.cjs"),
    '^expo-screen-orientation$': path.resolve(__dirname, "jest-mocks/expo-screen-orientation.cjs"),
    '^@tiny-aster/core$': path.resolve(__dirname, "../../../packages/core/src/index.ts"),
    '^@tiny-aster/renderer-canvas$': path.resolve(__dirname, "../../../packages/renderer-canvas/src/index.ts"),
    '^@tiny-aster/renderer-skia$': path.resolve(__dirname, "../../../packages/renderer-skia/src/index.ts"),
    '^@shopify/react-native-skia$': path.resolve(__dirname, "../../../node_modules/@shopify/react-native-skia"),
    '^@tiny-aster/react-native$': path.resolve(__dirname, "../../../packages/react-native/src/index.ts"),
    '^@tiny-aster/gameplay-kit$': path.resolve(__dirname, "../../../packages/gameplay-kit/src/index.ts"),
    '^@tiny-aster/games$': path.resolve(__dirname, "../../../packages/games/src/index.ts"),
    '^@/src/(.*)$': path.resolve(__dirname, "../../../src/$1"),
    '^@/(.*)$': path.resolve(__dirname, "../../../src/$1"),
    '^react-native$': 'react-native-web',
    '\\.(png)$': path.resolve(__dirname, "../../../packages/core/tests/__mocks__/jest.pngStub.cjs"),
  }
};
