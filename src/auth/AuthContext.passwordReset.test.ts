/** @vitest-environment happy-dom */
import { createElement, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AUTH_PASSWORD_RESET_SENT_MESSAGE,
  AUTH_PASSWORD_TOO_SHORT_MESSAGE,
} from './authMessages'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const resetPasswordForEmail = vi.fn()
const updateUser = vi.fn()
const signOutApi = vi.fn()
const getSession = vi.fn()
let authChangeHandler:
  | ((event: string, session: { user: { id: string } } | null) => void)
  | null = null

const getSupabaseClient = vi.fn()

vi.mock('../supabase/client', () => ({
  getSupabaseClient: () => getSupabaseClient(),
}))

vi.mock('../supabase/env', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../supabase/env')>()
  return {
    ...actual,
    resolveDataBackendMode: () => 'supabase' as const,
  }
})

async function mountAuthProbe() {
  const { AuthProvider, useAuth } = await import('./AuthContext')

  const snapshot: {
    current: ReturnType<typeof useAuth> | null
  } = { current: null }

  function Probe() {
    const auth = useAuth()
    useEffect(() => {
      snapshot.current = auth
    })
    return createElement(
      'div',
      { 'data-recovery': auth.isPasswordRecovery ? '1' : '0' },
      auth.loading ? 'loading' : auth.isPasswordRecovery ? 'recovery' : auth.user ? 'user' : 'guest',
    )
  }

  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)

  await act(async () => {
    root.render(createElement(AuthProvider, null, createElement(Probe)))
  })
  await act(async () => {
    await Promise.resolve()
  })

  return {
    host,
    snapshot,
    recoveryFlag() {
      return host.querySelector('[data-recovery]')?.getAttribute('data-recovery')
    },
    async refresh() {
      await act(async () => {
        await Promise.resolve()
      })
    },
    unmount() {
      root.unmount()
      host.remove()
    },
  }
}

describe('AuthContext Passwort-Reset / PASSWORD_RECOVERY', () => {
  beforeEach(() => {
    resetPasswordForEmail.mockReset()
    updateUser.mockReset()
    signOutApi.mockReset()
    getSession.mockReset()
    authChangeHandler = null
    window.history.replaceState(null, '', '/')

    getSession.mockResolvedValue({ data: { session: null } })
    getSupabaseClient.mockReturnValue({
      auth: {
        getSession,
        onAuthStateChange: (
          handler: (event: string, session: { user: { id: string } } | null) => void,
        ) => {
          authChangeHandler = handler
          return { data: { subscription: { unsubscribe: vi.fn() } } }
        },
        resetPasswordForEmail,
        updateUser,
        signOut: signOutApi,
        signInWithPassword: vi.fn(),
        signUp: vi.fn(),
      },
    })
  })

  afterEach(() => {
    document.body.innerHTML = ''
    window.history.replaceState(null, '', '/')
    vi.resetModules()
  })

  it('sendet resetPasswordForEmail mit redirectTo = origin', async () => {
    resetPasswordForEmail.mockResolvedValue({ data: {}, error: null })
    const view = await mountAuthProbe()
    const auth = view.snapshot.current!
    let result: Awaited<ReturnType<typeof auth.requestPasswordReset>> | undefined
    await act(async () => {
      result = await auth.requestPasswordReset('lena@example.de')
    })
    expect(result).toEqual({ ok: true })
    expect(resetPasswordForEmail).toHaveBeenCalledWith('lena@example.de', {
      redirectTo: window.location.origin,
    })
    view.unmount()
  })

  it('validiert E-Mail vor dem Netzwerkaufruf', async () => {
    const view = await mountAuthProbe()
    const auth = view.snapshot.current!
    let result: Awaited<ReturnType<typeof auth.requestPasswordReset>> | undefined
    await act(async () => {
      result = await auth.requestPasswordReset('')
    })
    expect(result?.ok).toBe(false)
    expect(resetPasswordForEmail).not.toHaveBeenCalled()
    view.unmount()
  })

  it('mappt Rate-Limit-Fehler und unterdrückt Enumerationsfehler', async () => {
    const view = await mountAuthProbe()
    const auth = view.snapshot.current!

    resetPasswordForEmail.mockResolvedValueOnce({
      data: {},
      error: { message: 'Email rate limit exceeded' },
    })
    let rateLimited: Awaited<ReturnType<typeof auth.requestPasswordReset>> | undefined
    await act(async () => {
      rateLimited = await auth.requestPasswordReset('lena@example.de')
    })
    expect(rateLimited).toEqual({
      ok: false,
      message: 'Zu viele Versuche. Bitte kurz warten und erneut versuchen.',
    })

    resetPasswordForEmail.mockResolvedValueOnce({
      data: {},
      error: { message: 'User not found' },
    })
    let hidden: Awaited<ReturnType<typeof auth.requestPasswordReset>> | undefined
    await act(async () => {
      hidden = await auth.requestPasswordReset('lena@example.de')
    })
    expect(hidden).toEqual({ ok: true })
    expect(AUTH_PASSWORD_RESET_SENT_MESSAGE).toMatch(/Falls ein Konto/i)
    view.unmount()
  })

  it('setzt isPasswordRecovery bei PASSWORD_RECOVERY und hält den Latch', async () => {
    const view = await mountAuthProbe()
    expect(view.host.textContent).toBe('guest')

    await act(async () => {
      authChangeHandler?.('PASSWORD_RECOVERY', { user: { id: 'u1' } })
    })
    expect(view.recoveryFlag()).toBe('1')
    expect(view.host.textContent).toBe('recovery')

    await act(async () => {
      authChangeHandler?.('SIGNED_IN', { user: { id: 'u1' } })
    })
    expect(view.recoveryFlag()).toBe('1')
    expect(view.snapshot.current?.isPasswordRecovery).toBe(true)
    view.unmount()
  })

  it('erkennt Recovery-Hash vor dem Subscribe und hält isPasswordRecovery', async () => {
    window.history.replaceState(
      null,
      '',
      '/#access_token=tok&type=recovery&refresh_token=r',
    )
    getSession.mockResolvedValue({
      data: { session: { user: { id: 'u1' } } },
    })

    const view = await mountAuthProbe()
    expect(view.snapshot.current?.isPasswordRecovery).toBe(true)
    expect(view.recoveryFlag()).toBe('1')
    view.unmount()
  })

  it('cleart Recovery nach erfolgreichem updatePassword und bereinigt die URL', async () => {
    window.history.replaceState(
      null,
      '',
      '/#access_token=tok&type=recovery&refresh_token=r',
    )
    updateUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null })

    const view = await mountAuthProbe()
    await act(async () => {
      authChangeHandler?.('PASSWORD_RECOVERY', { user: { id: 'u1' } })
    })
    expect(view.snapshot.current?.isPasswordRecovery).toBe(true)

    let result: Awaited<ReturnType<NonNullable<typeof view.snapshot.current>['updatePassword']>>
      | undefined
    await act(async () => {
      result = await view.snapshot.current!.updatePassword('geheimnis1', 'geheimnis1')
    })
    expect(result).toEqual({ ok: true })
    expect(updateUser).toHaveBeenCalledWith({ password: 'geheimnis1' })
    expect(view.snapshot.current?.isPasswordRecovery).toBe(false)
    expect(window.location.hash).toBe('')
    view.unmount()
  })

  it('lässt Recovery bei updatePassword-Fehler aktiv', async () => {
    updateUser.mockResolvedValue({
      data: { user: null },
      error: { message: 'Password should be at least 8 characters' },
    })
    const view = await mountAuthProbe()
    await act(async () => {
      authChangeHandler?.('PASSWORD_RECOVERY', { user: { id: 'u1' } })
    })

    let result: Awaited<ReturnType<NonNullable<typeof view.snapshot.current>['updatePassword']>>
      | undefined
    await act(async () => {
      result = await view.snapshot.current!.updatePassword('geheimnis1', 'geheimnis1')
    })
    expect(result?.ok).toBe(false)
    if (result && !result.ok) {
      expect(result.message).toMatch(/schwach|länger/i)
    }
    expect(view.snapshot.current?.isPasswordRecovery).toBe(true)
    view.unmount()
  })

  it('validiert neues Passwort clientseitig in updatePassword', async () => {
    const view = await mountAuthProbe()
    let result: Awaited<ReturnType<NonNullable<typeof view.snapshot.current>['updatePassword']>>
      | undefined
    await act(async () => {
      result = await view.snapshot.current!.updatePassword('kurz', 'kurz')
    })
    expect(result).toEqual({ ok: false, message: AUTH_PASSWORD_TOO_SHORT_MESSAGE })
    expect(updateUser).not.toHaveBeenCalled()
    view.unmount()
  })

  it('beendet Recovery sauber über signOut', async () => {
    signOutApi.mockResolvedValue({ error: null })
    const view = await mountAuthProbe()
    await act(async () => {
      authChangeHandler?.('PASSWORD_RECOVERY', { user: { id: 'u1' } })
    })
    expect(view.snapshot.current?.isPasswordRecovery).toBe(true)

    let result: Awaited<ReturnType<NonNullable<typeof view.snapshot.current>['signOut']>> | undefined
    await act(async () => {
      result = await view.snapshot.current!.signOut()
    })
    expect(signOutApi).toHaveBeenCalled()
    expect(result).toEqual({ ok: true })
    expect(view.snapshot.current?.isPasswordRecovery).toBe(false)
    view.unmount()
  })

  it('mappt rejected resetPasswordForEmail auf deutsche Fehlermeldung', async () => {
    resetPasswordForEmail.mockRejectedValue(new Error('Network error'))
    const view = await mountAuthProbe()
    let result: Awaited<ReturnType<NonNullable<typeof view.snapshot.current>['requestPasswordReset']>>
      | undefined
    await act(async () => {
      result = await view.snapshot.current!.requestPasswordReset('lena@example.de')
    })
    expect(result).toEqual({
      ok: false,
      message: 'Netzwerkfehler. Bitte Verbindung prüfen und erneut versuchen.',
    })
    view.unmount()
  })

  it('mappt rejected updateUser auf deutsche Fehlermeldung und hält Recovery', async () => {
    updateUser.mockRejectedValue(new Error('Network error'))
    const view = await mountAuthProbe()
    await act(async () => {
      authChangeHandler?.('PASSWORD_RECOVERY', { user: { id: 'u1' } })
    })

    let result: Awaited<ReturnType<NonNullable<typeof view.snapshot.current>['updatePassword']>>
      | undefined
    await act(async () => {
      result = await view.snapshot.current!.updatePassword('geheimnis1', 'geheimnis1')
    })
    expect(result).toEqual({
      ok: false,
      message: 'Netzwerkfehler. Bitte Verbindung prüfen und erneut versuchen.',
    })
    expect(view.snapshot.current?.isPasswordRecovery).toBe(true)
    view.unmount()
  })

  it('hält Recovery bei signOut-{ error } und liefert deutsche Fehlermeldung', async () => {
    window.history.replaceState(
      null,
      '',
      '/#access_token=tok&type=recovery&refresh_token=r',
    )
    signOutApi.mockResolvedValue({ error: { message: 'Session missing' } })
    const view = await mountAuthProbe()
    await act(async () => {
      authChangeHandler?.('PASSWORD_RECOVERY', { user: { id: 'u1' } })
    })
    expect(view.snapshot.current?.isPasswordRecovery).toBe(true)

    let result: Awaited<ReturnType<NonNullable<typeof view.snapshot.current>['signOut']>> | undefined
    await act(async () => {
      result = await view.snapshot.current!.signOut()
    })
    expect(result?.ok).toBe(false)
    if (result && !result.ok) {
      expect(result.message).toMatch(/Sitzung|fehl|erneut/i)
    }
    expect(view.snapshot.current?.isPasswordRecovery).toBe(true)
    expect(window.location.hash).toContain('type=recovery')
    view.unmount()
  })

  it('hält Recovery bei rejected signOut und liefert deutsche Fehlermeldung', async () => {
    window.history.replaceState(
      null,
      '',
      '/#access_token=tok&type=recovery&refresh_token=r',
    )
    signOutApi.mockRejectedValue(new Error('Network error'))
    const view = await mountAuthProbe()
    await act(async () => {
      authChangeHandler?.('PASSWORD_RECOVERY', { user: { id: 'u1' } })
    })

    let result: Awaited<ReturnType<NonNullable<typeof view.snapshot.current>['signOut']>> | undefined
    await act(async () => {
      result = await view.snapshot.current!.signOut()
    })
    expect(result).toEqual({
      ok: false,
      message: 'Netzwerkfehler. Bitte Verbindung prüfen und erneut versuchen.',
    })
    expect(view.snapshot.current?.isPasswordRecovery).toBe(true)
    expect(window.location.hash).toContain('type=recovery')
    view.unmount()
  })
})
