/** @type {import('jest').Config} */
module.exports = {
  setupFilesAfterEnv: ['../../../jest.setup.js'],
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>"],
  testMatch: ["**/__tests__/**/*.test.ts"],
  moduleNameMapper: {
    "^@arcadekernel/core$": "<rootDir>/../../../packages/core/src/index.ts",
    "^@arcadekernel/gameplay-kit$": "<rootDir>/../../../packages/gameplay-kit/src/index.ts"
  },
  transform: {
    "^.+\\.tsx?$": [
      "ts-jest",
      {
        tsconfig: "<rootDir>/../../../tsconfig.json",
        diagnostics: false
      }
    ]
  },
  moduleFileExtensions: ["ts", "tsx", "js", "json"],
  // @shopify/react-native-skia publica ESM (`lib/module/index.js` usa `import`).
  // Jest no transforma node_modules por defecto; con pnpm el paquete vive bajo
  // `node_modules/.pnpm/<store>/node_modules/@shopify/react-native-skia/`, por lo
  // que la excepción debe atravesar ese segmento o de lo contrario se ignora y
  // arroja "SyntaxError: Cannot use import statement outside a module".
  transformIgnorePatterns: [
    'node_modules/(?!(?:\\.pnpm/[^/]+/node_modules/)?(react-native|@react-native|expo-audio|@shopify/react-native-skia)/)'
  ]
};
