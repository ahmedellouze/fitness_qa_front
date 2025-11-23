import nextJest from 'next/jest.js'

const createJestConfig = nextJest({
  // Chemin vers ton app Next.js
  dir: './',
})

/** @type {import('jest').Config} */
const config = {
  // Environnement de test
  testEnvironment: 'jest-environment-jsdom',

  // Configuration des tests
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],

  // Extensions de fichiers à traiter
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],

  // Transformation des fichiers
  transform: {
    '^.+\\.(js|jsx|ts|tsx)$': ['babel-jest', {
      presets: [
        ['@babel/preset-env', { targets: { node: 'current' } }],
        ['@babel/preset-react', { runtime: 'automatic' }],
        '@babel/preset-typescript',
      ],
    }],
  },

  // Modules à mapper
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
    '^@/components/(.*)$': '<rootDir>/components/$1',
    '^@/lib/(.*)$': '<rootDir>/lib/$1',
    '^@/app/(.*)$': '<rootDir>/app/$1',
  },

  // Fichiers de test
  testMatch: [
    '<rootDir>/__tests__/**/*.(ts|tsx|js)',
    '<rootDir>/**/*.test.(ts|tsx|js)',
  ],

  // Couverture de code
  collectCoverageFrom: [
    'components/**/*.(ts|tsx)',
    'lib/**/*.(ts|tsx)',
    'app/**/*.(ts|tsx)',
    '!**/*.d.ts',
    '!**/node_modules/**',
    '!**/*.config.(ts|js)',
  ],

  // Seuils de couverture
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 80,
      lines: 80,
      statements: 80,
    },
    './lib/hooks/*.ts': {
      branches: 90,
      functions: 90,
      lines: 90,
    },
  },

  // Options supplémentaires
  testTimeout: 10000,
  clearMocks: true,
  restoreMocks: true,
}

export default createJestConfig(config)