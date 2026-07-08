// Global vitest setup. Safe to load for every test file (node or jsdom): it
// only registers an afterEach cleanup hook and DOM-only jest-dom matchers,
// neither of which affects the plain-Node unit tests that make up most of the
// suite.
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'

afterEach(() => {
  cleanup()
})
