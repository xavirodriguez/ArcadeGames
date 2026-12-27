/** @type {import('ts-jest').JestConfigWithTsJest} **/
module.exports = {
  setupFilesAfterEnv: ['../../jest.setup.js'],
  preset: 'ts-jest',
  testEnvironment: 'node',
  moduleNameMapper: {
    '^expo-asset$': '<rootDir>/tests/__mocks__/expoAssetMock.js',
    '\\.(png)$': '<rootDir>/tests/__mocks__/jest.pngStub.cjs',
    '^@arcadekernel/core$': '<rootDir>/src/index.ts',
    '^@arcadekernel/core/(.*)$': '<rootDir>/src/$1',
    '^@arcadekernel/gameplay-kit$': '<rootDir>/../gameplay-kit/src/index.ts',
    '^@arcadekernel/gameplay-kit/(.*)$': '<rootDir>/../gameplay-kit/src/$1',
    '^@/(.*)$': '<rootDir>/../../$1',
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      useESM: true,
    }],
  },
  extensionsToTreatAsEsm: ['.ts'],
  // @shopify/react-native-skia publica ESM (`lib/module/index.js` usa `import`).
  // Jest no transforma node_modules por defecto; con pnpm el paquete vive bajo
  // `node_modules/.pnpm/<store>/node_modules/@shopify/react-native-skia/`, por lo
  // que la excepción debe atravesar ese segmento o de lo contrario se ignora y
  // arroja "SyntaxError: Cannot use import statement outside a module".
  transformIgnorePatterns: [
    'node_modules/(?!(?:\\.pnpm/[^/]+/node_modules/)?(react-native|@react-native|expo-audio|@shopify/react-native-skia)/)'
  ],
  collectCoverageFrom: [
    'src/**/*.ts'
  ],
  coverageThreshold: {
    global: {
      branches: 40,
      functions: 40,
      lines: 40
    }
  }
};
