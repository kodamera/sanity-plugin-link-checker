import {Badge, Text} from '@sanity/ui'
import {Tooltip} from '@sanity/ui/tooltip'
import type {JSX} from 'react'
import {getDraftId, getPublishedId, type VersionInfoDocumentStub} from 'sanity'
import {
  DocumentVersionsStatus,
  DocumentVersionsStatusIndicator,
} from 'sanity/_dangerously_use_private_internals_that_do_not_follow_semver/lazy'
import {type TFunction, useTranslation} from 'sanity/i18n'

import {linkCheckerLocaleNamespace} from '../i18n'
import type {DocumentState, DocumentStateUpdatedAt, UrlCheckResult} from '../lib/types'

// Plain Text as tooltip content, no extra padding/box - Tooltip already supplies its own
// compact chrome (dark pill, tight padding), same as Sanity's own status tooltips.
function StatusTooltip({
  description,
  children,
}: {
  description: string
  children: JSX.Element
}): JSX.Element {
  return (
    <Tooltip content={<Text size={1}>{description}</Text>} placement="top" portal>
      {children}
    </Tooltip>
  )
}

export function ReferenceStatusBadge(): JSX.Element {
  const {t} = useTranslation(linkCheckerLocaleNamespace)

  return (
    <StatusTooltip description={t('status.points-to-deleted-document')}>
      <Badge tone="critical" fontSize={1} radius={2} padding={2}>
        {t('badge.dangling-reference')}
      </Badge>
    </StatusTooltip>
  )
}

/**
 * The version stubs `DocumentVersionsStatusIndicator` draws its dots from. Since Studio
 * 6.28 the indicator decides draft vs published by `_system.bundleId` (`'drafts'` for a
 * draft, absent for the published document), not by the `_id` prefix, and it reads
 * `_system` without a guard: a stub without it crashes the whole tool with "Cannot read
 * properties of undefined (reading 'bundleId')". (Its prop type wants a full version stub,
 * hence the cast.)
 */
export function versionStubsFor(
  documentId: string,
  state: DocumentState,
  updatedAt?: DocumentStateUpdatedAt,
): VersionInfoDocumentStub[] {
  const publishedId = getPublishedId(documentId)
  const stubs: VersionInfoDocumentStub[] = []
  if (state !== 'published') {
    stubs.push(stubOf(getDraftId(publishedId), updatedAt?.draft, {bundleId: 'drafts'}))
  }
  if (state !== 'draft') stubs.push(stubOf(publishedId, updatedAt?.published, {}))
  return stubs
}

function stubOf(
  id: string,
  updatedAt: string | undefined,
  system: {bundleId?: string},
): VersionInfoDocumentStub {
  return {
    _id: id,
    _updatedAt: updatedAt ?? '',
    _system: system,
  } as unknown as VersionInfoDocumentStub
}

/**
 * Sanity's own document-status lockup: the overlapping green/amber dots from the Studio's
 * document lists (`DocumentVersionsStatusIndicator`) with the native "Published - Edited
 * Dec 6 / Draft - Edited 3 hr. ago" tooltip (`DocumentVersionsStatus`, which loads the
 * document's versions itself and brings relative times and Studio i18n) - rather than
 * hand-drawn dots that only imitate them.
 */
export function DocStateDot({
  documentId,
  state,
  updatedAt,
}: {
  documentId: string
  state?: DocumentState
  updatedAt?: DocumentStateUpdatedAt
}): JSX.Element | null {
  if (!state) return null
  const publishedId = getPublishedId(documentId)
  const versions = versionStubsFor(documentId, state, updatedAt)

  return (
    <Tooltip
      content={<DocumentVersionsStatus documentGroupId={publishedId} />}
      placement="top"
      portal
    >
      {/* The wrapper is the actual hover/focus target - larger than the dots themselves,
          so hitting "near" them still triggers the tooltip instead of requiring pixel
          precision. */}
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          minWidth: 16,
          height: 16,
        }}
      >
        <DocumentVersionsStatusIndicator documentVersions={versions} />
      </span>
    </Tooltip>
  )
}

const HTTP_STATUS_DESCRIPTION_KEYS: Record<number, string> = {
  400: 'status.bad-request',
  401: 'status.requires-login',
  403: 'status.forbidden',
  404: 'status.not-found',
  410: 'status.intentionally-removed',
  429: 'status.rate-limited',
  500: 'status.internal-server-error',
  502: 'status.bad-gateway',
  503: 'status.service-unavailable',
  504: 'status.gateway-timeout',
  520: 'status.unknown-server-error',
}

function httpStatusDescription(httpStatus: number | undefined, t: TFunction): string {
  if (!httpStatus) return t('status.server-error')
  const key = HTTP_STATUS_DESCRIPTION_KEYS[httpStatus]
  if (key) return t(key)
  if (httpStatus >= 500) return t('status.server-error-with-code', {status: httpStatus})
  if (httpStatus >= 400) return t('status.client-error', {status: httpStatus})
  return t('status.unexpected-status', {status: httpStatus})
}

function describeLinkStatus(result: UrlCheckResult, t: TFunction): string {
  if (result.status === 'ok') return t('status.responded-successfully')

  if (result.status === 'unverifiable') {
    if (result.reason === 'unlinked-url') return t('status.unlinked-url')
    if (result.reason === 'cors') return t('status.blocked-by-cors')
    if (result.reason === 'blocked') return t('status.blocked-by-site')
    return t('status.status-unconfirmed')
  }

  if (result.reason === 'internal-host') return t('status.internal-host')
  if (result.reason === 'malformed-url') return t('status.malformed-url')
  if (result.reason === 'missing-protocol') return t('status.missing-protocol')
  if (result.reason === 'timeout') return t('status.server-did-not-respond')
  if (result.reason === 'network') return t('status.could-not-connect')
  return httpStatusDescription(result.httpStatus, t)
}

export function LinkStatusBadge({result}: {result: UrlCheckResult}): JSX.Element {
  const {t} = useTranslation(linkCheckerLocaleNamespace)
  const description = describeLinkStatus(result, t)

  if (result.status === 'ok') {
    return (
      <StatusTooltip description={description}>
        <Badge tone="positive" fontSize={1} radius={2} padding={2}>
          {result.httpStatus ?? t('badge.ok')}
        </Badge>
      </StatusTooltip>
    )
  }

  if (result.status === 'unverifiable') {
    // URL-shaped prose text with no link mark attached - the same "pay attention, but not
    // necessarily wrong" caution family as the bot-wall case below (it might be intentional
    // plain text), just without a status code to show.
    if (result.reason === 'unlinked-url') {
      return (
        <StatusTooltip description={description}>
          <Badge tone="caution" fontSize={1} radius={2} padding={2}>
            {t('badge.unlinked-url')}
          </Badge>
        </StatusTooltip>
      )
    }
    // Bot walls get a caution badge showing the actual status code (999, 429, ...) - the
    // code is the interesting part ("why does it say broken when it works?"), and caution
    // separates "a machine was turned away" from critical "confirmed dead".
    if (result.reason === 'blocked') {
      return (
        <StatusTooltip description={description}>
          <Badge tone="caution" fontSize={1} radius={2} padding={2}>
            {result.httpStatus ?? t('badge.blocked')}
          </Badge>
        </StatusTooltip>
      )
    }
    return (
      <StatusTooltip description={description}>
        <Badge tone="default" fontSize={1} radius={2} padding={2}>
          {t('badge.unverifiable')}
        </Badge>
      </StatusTooltip>
    )
  }

  if (result.reason === 'internal-host') {
    return (
      <StatusTooltip description={description}>
        <Badge tone="critical" fontSize={1} radius={2} padding={2}>
          {t('badge.internal-host')}
        </Badge>
      </StatusTooltip>
    )
  }

  if (result.reason === 'malformed-url') {
    return (
      <StatusTooltip description={description}>
        <Badge tone="critical" fontSize={1} radius={2} padding={2}>
          {t('badge.malformed-url')}
        </Badge>
      </StatusTooltip>
    )
  }

  if (result.reason === 'missing-protocol') {
    return (
      <StatusTooltip description={description}>
        <Badge tone="critical" fontSize={1} radius={2} padding={2}>
          {t('badge.missing-protocol')}
        </Badge>
      </StatusTooltip>
    )
  }

  if (result.reason === 'timeout') {
    return (
      <StatusTooltip description={description}>
        <Badge tone="critical" fontSize={1} radius={2} padding={2}>
          {t('badge.timeout')}
        </Badge>
      </StatusTooltip>
    )
  }

  return (
    <StatusTooltip description={description}>
      <Badge tone="critical" fontSize={1} radius={2} padding={2}>
        {result.httpStatus ?? t('badge.broken')}
      </Badge>
    </StatusTooltip>
  )
}
