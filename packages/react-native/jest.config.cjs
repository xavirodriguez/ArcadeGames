/** @type {import('ts-jest').JestConfigWithTsJest} **/
module.exports = {
  setupFilesAfterEnv: ['../../jest.setup.js'],
  preset: 'ts-jest',
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@arcadekernel/core$': '<rootDir>/../core/src/index.ts',
    '^@arcadekernel/core/(.*)$': '<rootDir>/../core/src/$1',
    '^@arcadekernel/react-native$': '<rootDir>/src/index.ts',
    '^@arcadekernel/react-native/(.*)$': '<rootDir>/src/$1',
    '^@/(.*)$': '<rootDir>/../../$1',
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      useESM: true,
    }],
  },
  transformIgnorePatterns: [
    'node_modules/(?!(?:\\.pnpm/[^/]+/node_modules/)?(react-native|@react-native|expo-audio|@shopify/react-native-skia)/)'
  ],
  extensionsToTreatAsEsm: ['.ts', '.tsx'],
};
