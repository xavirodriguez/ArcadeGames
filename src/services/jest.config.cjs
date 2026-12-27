const path = require("path");

/** @type {import('ts-jest').JestConfigWithTsJest} **/
module.exports = {
  setupFilesAfterEnv: ['../../jest.setup.js'],
  preset: 'ts-jest',
  testEnvironment: 'node',
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      useESM: true,
    }],
  },
  extensionsToTreatAsEsm: ['.ts'],
  moduleNameMapper: {
    '^@arcadekernel/core$': path.resolve(__dirname, "../../packages/core/src/index.ts"),
    '^@arcadekernel/network-colyseus$': path.resolve(__dirname, "../../packages/network-colyseus/src/index.ts"),
    '^@/(.*)$': path.resolve(__dirname, "../../src/$1"),
  }
};
