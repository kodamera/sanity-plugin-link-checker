// @vitest-environment jsdom
import {screen} from '@testing-library/react'
import {describe, expect, it, vi} from 'vitest'

import {LinkStatusBadge, ReferenceStatusBadge, versionStubsFor} from './StatusBadge'
import {renderUi} from './test/setup'

// Dynamic import inside the factory (rather than a static import of `sanityMock` used
// directly) so this is immune to import-sort reordering elsewhere in the file: vi.mock is
// hoisted above all imports, and if `sanityMock` were a plain imported binding, evaluation
// order between this import and any other local import that transitively imports 'sanity'
// (e.g. './StatusBadge') would decide whether the binding is initialized yet.
vi.mock('sanity', async () => {
  const {sanityMock} = await import('./test/setup')
  return sanityMock()
})
vi.mock('sanity/i18n', async () => {
  const {sanityMock} = await import('./test/setup')
  return sanityMock()
})
vi.mock('sanity/_dangerously_use_private_internals_that_do_not_follow_semver/lazy', async () => {
  const {sanityMock} = await import('./test/setup')
  return sanityMock()
})

describe('LinkStatusBadge', () => {
  it('shows the HTTP status code for a broken link', () => {
    renderUi(<LinkStatusBadge result={{status: 'broken', httpStatus: 404}} />)
    expect(screen.getByText('404')).toBeInTheDocument()
  })

  it('shows the timeout badge key when a broken link timed out', () => {
    renderUi(<LinkStatusBadge result={{status: 'broken', reason: 'timeout'}} />)
    expect(screen.getByText('badge.timeout')).toBeInTheDocument()
  })

  it('shows the status code for a bot-blocked (caution) link', () => {
    renderUi(
      <LinkStatusBadge result={{status: 'unverifiable', reason: 'blocked', httpStatus: 999}} />,
    )
    expect(screen.getByText('999')).toBeInTheDocument()
  })

  it('shows the unverifiable badge key for a CORS-blocked link', () => {
    renderUi(<LinkStatusBadge result={{status: 'unverifiable', reason: 'cors'}} />)
    expect(screen.getByText('badge.unverifiable')).toBeInTheDocument()
  })

  it('shows the HTTP status code for an ok link', () => {
    renderUi(<LinkStatusBadge result={{status: 'ok', httpStatus: 200}} />)
    expect(screen.getByText('200')).toBeInTheDocument()
  })

  it('shows a distinct badge for a syntactically malformed URL', () => {
    renderUi(<LinkStatusBadge result={{status: 'broken', reason: 'malformed-url'}} />)
    expect(screen.getByText('badge.malformed-url')).toBeInTheDocument()
  })

  it('shows a distinct badge for an internal-host link', () => {
    renderUi(<LinkStatusBadge result={{status: 'broken', reason: 'internal-host'}} />)
    expect(screen.getByText('badge.internal-host')).toBeInTheDocument()
  })

  it('shows a distinct badge for a missing-protocol value', () => {
    renderUi(<LinkStatusBadge result={{status: 'broken', reason: 'missing-protocol'}} />)
    expect(screen.getByText('badge.missing-protocol')).toBeInTheDocument()
  })

  it('shows a caution badge for an unlinked URL', () => {
    renderUi(<LinkStatusBadge result={{status: 'unverifiable', reason: 'unlinked-url'}} />)
    expect(screen.getByText('badge.unlinked-url')).toBeInTheDocument()
  })
})

describe('ReferenceStatusBadge', () => {
  it('shows the dangling-reference badge key', () => {
    renderUi(<ReferenceStatusBadge />)
    expect(screen.getByText('badge.dangling-reference')).toBeInTheDocument()
  })
})

describe('versionStubsFor', () => {
  // Mirrors how Sanity's indicator picks a version (getTargetDocument in 6.28 and 7): by
  // `_system.bundleId`, read without a guard. The indicator itself is mocked above, so this
  // is what stands between a stub shape change and a crashed tool.
  const find = (stubs: ReturnType<typeof versionStubsFor>, bundle: 'drafts' | 'published') =>
    stubs.find((version) => {
      const system = (version as unknown as {_system: {bundleId?: string}})._system
      return bundle === 'published' ? !system.bundleId : system.bundleId === bundle
    })

  it('gives every stub a _system, since the indicator reads it unguarded', () => {
    for (const state of ['draft', 'published', 'edited'] as const) {
      for (const stub of versionStubsFor('abc', state)) {
        expect((stub as unknown as {_system: unknown})._system).toBeTypeOf('object')
      }
    }
  })

  it('marks a draft-only document as a draft and not as published', () => {
    const stubs = versionStubsFor('abc', 'draft')
    expect(find(stubs, 'drafts')?._id).toBe('drafts.abc')
    expect(find(stubs, 'published')).toBeUndefined()
  })

  it('marks a published document with a draft as both', () => {
    const stubs = versionStubsFor('drafts.abc', 'edited')
    expect(find(stubs, 'drafts')?._id).toBe('drafts.abc')
    expect(find(stubs, 'published')?._id).toBe('abc')
  })

  it('marks a published-only document as published and not as a draft', () => {
    const stubs = versionStubsFor('abc', 'published')
    expect(find(stubs, 'published')?._id).toBe('abc')
    expect(find(stubs, 'drafts')).toBeUndefined()
  })
})
