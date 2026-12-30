/** @type {import("jest").Config} */
module.exports = {
  preset: "@react-native/jest-preset",
  resolver: "<rootDir>/tests/setup/resolver.js",
  // The preset only lets React Native itself through, and Reanimated, gestures and svg come as they were written too.
  transformIgnorePatterns: ["node_modules/(?!(?:@bisel/native|@react-native|react-native(?:-[\\w-]+)?)/)"],
  setupFiles: ["react-native-gesture-handler/jestSetup"],
  setupFilesAfterEnv: ["<rootDir>/tests/setup/matchers.ts"],
  // The first of a file waits for everything it imports to be compiled. On a busy machine that's more than five seconds, and one that's cut off half-way leaves its sheet open for the rest.
  testTimeout: 60_000,
  testMatch: ["<rootDir>/tests/**/*.test.{ts,tsx}"],
  // An unpacked package and an exported app hold copies of these files.
  modulePathIgnorePatterns: ["<rootDir>/dist/", "<rootDir>/example/dist/", "<rootDir>/.packed/"],
  moduleNameMapper: {
    "^@bisel/native$": "<rootDir>/src/index.ts",
    "^@bisel/native/icons$": "<rootDir>/src/icons/index.ts",
    "/installUIRuntimeBindings$": "<rootDir>/tests/setup/gestures.js",
  },
};
