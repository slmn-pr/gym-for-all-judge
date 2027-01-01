module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  testMatch: ["**/*.test.ts"],
  clearMocks: true,
  moduleNameMapper: {
    "^@repo/database$": "<rootDir>/../../packages/database/src/index.ts",
    "^(.*)\\.js$": "$1",
  },
};
