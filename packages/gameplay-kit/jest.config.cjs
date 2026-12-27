/** @type {import('ts-jest').JestConfigWithTsJest} **/
module.exports = {
  setupFilesAfterEnv: ['../../jest.setup.js'],
  preset: 'ts-jest',
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@arcadekernel/gameplay-kit$': '<rootDir>/src/index.ts',
    '^@arcadekernel/gameplay-kit/(.*)$': '<rootDir>/src/$1',
    '^@arcadekernel/core$': '<rootDir>/../core/src/index.ts',
    '^@arcadekernel/core/(.*)$': '<rootDir>/../core/src/$1',
    '^@/(.*)$': '<rootDir>/../../$1',
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      useESM: true,
    }],
  },
  extensionsToTreatAsEsm: ['.ts'],
  collectCoverageFrom: [
    'src/**/*.ts'
  ],
};
