import { describe, expect, it } from 'vitest'
import {
  isDefiniteUltraRevokeWithoutLiveConfirm,
  isScheduledCancellationUltraRevoke,
  isUltraAccessGrantingAction,
  liveSubscriptionMatchesRequest,
  shouldAbortOnLiveLookupFailure,
} from './webhookUltraPolicy'

describe('webhookUltraPolicy', () => {
  it('treats ultra grant and renew on sub_* as access-granting', () => {
    expect(
      isUltraAccessGrantingAction({
        type: 'grant',
        planId: 'ultra',
        sourceRef: 'sub_1',
        endsAt: null,
        metadata: {},
      }),
    ).toBe(true)
    expect(
      isUltraAccessGrantingAction({
        type: 'renew',
        planId: 'ultra',
        sourceRef: 'sub_1',
        endsAt: new Date().toISOString(),
        metadata: {},
      }),
    ).toBe(true)
    expect(
      isUltraAccessGrantingAction({
        type: 'revoke',
        sourceRef: 'sub_1',
        planId: 'ultra',
        ultraOnly: true,
        reason: 'subscription_deleted',
      }),
    ).toBe(false)
  })

  it('requires abort on live lookup failure for ultra grant/renew', () => {
    expect(
      shouldAbortOnLiveLookupFailure('sub_1', {
        type: 'renew',
        planId: 'ultra',
        sourceRef: 'sub_1',
        endsAt: new Date().toISOString(),
        metadata: {},
      }),
    ).toBe(true)
    expect(
      shouldAbortOnLiveLookupFailure('sub_1', {
        type: 'ignore',
        reason: 'test',
      }),
    ).toBe(false)
  })

  it('aborts live lookup failure for scheduled cancellation revokes', () => {
    const scheduled = {
      type: 'revoke' as const,
      sourceRef: 'sub_1',
      planId: 'ultra' as const,
      ultraOnly: true,
      reason: 'subscription_canceled_scheduled',
    }
    expect(isScheduledCancellationUltraRevoke(scheduled)).toBe(true)
    expect(
      shouldAbortOnLiveLookupFailure(
        'sub_1',
        scheduled,
        'customer.subscription.updated',
      ),
    ).toBe(true)
  })

  it('does not abort live lookup failure for deleted or terminal revokes', () => {
    expect(
      shouldAbortOnLiveLookupFailure(
        'sub_1',
        {
          type: 'revoke',
          sourceRef: 'sub_1',
          planId: 'ultra',
          ultraOnly: true,
          reason: 'subscription_deleted',
        },
        'customer.subscription.deleted',
      ),
    ).toBe(false)
    expect(
      shouldAbortOnLiveLookupFailure('sub_1', {
        type: 'revoke',
        sourceRef: 'sub_1',
        planId: 'ultra',
        ultraOnly: true,
        reason: 'subscription_canceled',
      }),
    ).toBe(false)
    expect(
      isDefiniteUltraRevokeWithoutLiveConfirm(
        {
          type: 'revoke',
          sourceRef: 'sub_1',
          planId: 'ultra',
          ultraOnly: true,
          reason: 'subscription_unpaid',
        },
        'customer.subscription.updated',
      ),
    ).toBe(true)
  })

  it('rejects live subscription when id does not match request', () => {
    expect(
      liveSubscriptionMatchesRequest('sub_requested', { id: 'sub_other' }),
    ).toBe(false)
    expect(
      liveSubscriptionMatchesRequest('sub_requested', { id: 'sub_requested' }),
    ).toBe(true)
  })
})