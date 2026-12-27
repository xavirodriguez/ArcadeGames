/** @type {import('ts-jest').JestConfigWithTsJest} **/
module.exports = {
  setupFilesAfterEnv: ['../../jest.setup.js'],
  preset: 'ts-jest',
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@arcadekernel/games$': '<rootDir>/src/index.ts',
    '^@arcadekernel/games/(.*)$': '<rootDir>/src/$1',
    '^@arcadekernel/gameplay-kit$': '<rootDir>/../gameplay-kit/src/index.ts',
    '^@arcadekernel/gameplay-kit/(.*)$': '<rootDir>/../gameplay-kit/src/$1',
    '^@arcadekernel/core$': '<rootDir>/../core/src/index.ts',
    '^@arcadekernel/core/(.*)$': '<rootDir>/../core/src/$1',
    '^@/(.*)$': '<rootDir>/../../$1',
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      useESM: true,
      diagnostics: false
    }],
  },
  extensionsToTreatAsEsm: ['.ts'],
  collectCoverageFrom: [
    'src/**/*.ts'
  ],
};
