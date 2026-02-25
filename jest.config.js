module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
  maxWorkers: 1,
  testPathIgnorePatterns: [
    '/node_modules/',
    ...(process.env.JEST_INCLUDE_PRIVACY ? [] : ['privacyShield\\.test\\.ts$']),
  ],
};
