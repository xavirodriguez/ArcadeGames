/** @type {import('ts-jest').JestConfigWithTsJest} **/
module.exports = {
  setupFilesAfterEnv: ['../../jest.setup.js'],
  preset: 'ts-jest',
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@arcadekernel/core$': '<rootDir>/../core/src/index.ts',
    '^@arcadekernel/core/(.*)$': '<rootDir>/../core/src/$1',
    '^@arcadekernel/renderer-2d$': '<rootDir>/../renderer-2d/src/index.ts',
    '^@arcadekernel/renderer-canvas$': '<rootDir>/../renderer-canvas/src/index.ts',
    '^@arcadekernel/renderer-skia$': '<rootDir>/src/index.ts',
    '^@/(.*)$': '<rootDir>/../../$1',
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      useESM: true,
    }],
  },
  extensionsToTreatAsEsm: ['.ts'],
};
