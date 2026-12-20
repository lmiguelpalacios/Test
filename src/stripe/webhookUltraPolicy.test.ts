import { describe, expect, it } from 'vitest'
import {
  isUltraAccessGrantingAction,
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
})