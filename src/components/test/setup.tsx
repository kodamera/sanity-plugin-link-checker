// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'

import {studioTheme, ThemeProvider} from '@sanity/ui'
import {cleanup, render} from '@testing-library/react'
import type {JSX, ReactNode} from 'react'
import {afterEach} from 'vitest'

import type {ScanFinding} from '../../lib/types'
import type {FindingGroup} from '../ResultRow'

// @testing-library/react auto-registers this itself when it finds a global `afterEach` -
// this repo's vitest.config.ts doesn't set `test.globals: true`, so `afterEach` isn't a
// global here and that auto-registration silently no-ops. Without it, every render() in a
// file accumulates in document.body instead of being unmounted between tests, corrupting
// later assertions in the same file (queries start matching duplicate elements).
afterEach(() => {
  cleanup()
})

/**
 * Mocks every export the components use from 'sanity', 'sanity/i18n' and Sanity's private
 * '/lazy' entry. Call from vi.mock factories for each of those modules.
 */
export function sanityMock() {
  return {
    useTranslation: () => ({
      t: (key: string, values?: Record<string, unknown>) =>
        values && 'count' in values ? `${key}:${values.count}` : key,
    }),
    useSchema: () => ({get: () => undefined}),
    useValuePreview: () => ({isLoading: false, value: undefined, error: undefined}),
    SanityDefaultPreview: ({title, subtitle}: {title?: ReactNode; subtitle?: ReactNode}) => (
      <div data-testid="mock-preview">
        {title}
        {subtitle}
      </div>
    ),
    DocumentVersionsStatus: () => <div data-testid="mock-doc-status" />,
    DocumentVersionsStatusIndicator: () => <div data-testid="mock-doc-status-indicator" />,
    getPublishedId: (id: string) => id.replace(/^drafts\./, ''),
    getDraftId: (id: string) => (id.startsWith('drafts.') ? id : `drafts.${id}`),
    useCurrentLocale: () => ({id: 'en-US'}),
    Translate: ({i18nKey}: {i18nKey: string}) => <span>{i18nKey}</span>,
    // Called at module-eval time by src/i18n/index.ts (`linkCheckerLocaleBundles`), which
    // every component transitively imports for `linkCheckerLocaleNamespace` - must be a
    // real (if inert) function, not left out, or that import throws before any test runs.
    defineLocaleResourceBundle: (bundle: unknown) => bundle,
  }
}

export function renderUi(node: JSX.Element) {
  return render(<ThemeProvider theme={studioTheme}>{node}</ThemeProvider>)
}

export function linkFinding(over: Partial<Extract<ScanFinding, {kind: 'link'}>> = {}) {
  return {
    kind: 'link' as const,
    fromId: 'doc1',
    fromType: 'article',
    fieldPath: 'body[0]',
    href: 'https://example.com/broken',
    result: {status: 'broken' as const, httpStatus: 404, reason: 'http-error' as const},
    ...over,
  }
}

export function group(finding: ScanFinding, keys?: string[]): FindingGroup {
  return {finding, keys: keys ?? ['k1']}
}

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: () => ({matches: true, addEventListener: () => {}, removeEventListener: () => {}}),
})
