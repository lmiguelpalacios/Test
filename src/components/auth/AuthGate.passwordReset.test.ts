/** @vitest-environment happy-dom */
import { createElement, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AUTH_EMPTY_EMAIL_MESSAGE,
  AUTH_INVALID_EMAIL_MESSAGE,
  AUTH_PASSWORD_MISMATCH_MESSAGE,
  AUTH_PASSWORD_RESET_SENT_MESSAGE,
  AUTH_PASSWORD_TOO_SHORT_MESSAGE,
  AUTH_PASSWORD_UPDATED_MESSAGE,
} from '../../auth/authMessages'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const requestPasswordReset = vi.fn()
const updatePassword = vi.fn()
const signOut = vi.fn()
const signInWithPassword = vi.fn()
const signUpWithPassword = vi.fn()

let authState: {
  mode: 'local' | 'supabase'
  loading: boolean
  user: { id: string; email?: string } | null
  isPasswordRecovery: boolean
}

let orgState: {
  loading: boolean
  activeOrganizationId: string | null
}

vi.mock('../../auth/AuthContext', () => ({
  useAuth: () => ({
    ...authState,
    session: authState.user ? { user: authState.user } : null,
    signInWithPassword,
    signUpWithPassword,
    requestPasswordReset,
    updatePassword,
    clearPasswordRecovery: vi.fn(),
    signOut,
  }),
}))

vi.mock('../../auth/OrgContext', () => ({
  useOrg: () => ({
    ...orgState,
    memberships: [],
    activeMembership: null,
    setActiveOrganizationId: vi.fn(),
    createOrganization: vi.fn(),
    setVatEnabled: vi.fn(),
    refresh: vi.fn(),
  }),
}))

function setNativeValue(element: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(element, value)
  element.dispatchEvent(new Event('input', { bubbles: true }))
  element.dispatchEvent(new Event('change', { bubbles: true }))
}

async function mountAuthGate(children: ReactNode = createElement('div', null, 'App-Inhalt')) {
  const { AuthGate } = await import('./AuthGate')
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => {
    root.render(createElement(AuthGate, null, children))
  })
  return {
    host,
    async click(selector: string) {
      const element = host.querySelector(selector)
      if (!(element instanceof HTMLElement)) throw new Error(`Element fehlt: ${selector}`)
      await act(async () => {
        element.click()
      })
    },
    async setValue(selector: string, value: string) {
      const element = host.querySelector(selector)
      if (!(element instanceof HTMLInputElement)) throw new Error(`Feld fehlt: ${selector}`)
      await act(async () => {
        setNativeValue(element, value)
      })
    },
    async submit(selector = 'form') {
      const form = host.querySelector(selector)
      if (!(form instanceof HTMLFormElement)) throw new Error('Form fehlt')
      await act(async () => {
        // dispatchEvent avoids HTML5 constraint validation (unlike requestSubmit),
        // so client-side validators under test actually run.
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
      })
    },
    unmount() {
      root.unmount()
      host.remove()
    },
  }
}

describe('AuthGate Passwort-Reset', () => {
  beforeEach(() => {
    requestPasswordReset.mockReset()
    updatePassword.mockReset()
    signOut.mockReset()
    signInWithPassword.mockReset()
    signUpWithPassword.mockReset()
    authState = {
      mode: 'supabase',
      loading: false,
      user: null,
      isPasswordRecovery: false,
    }
    orgState = {
      loading: false,
      activeOrganizationId: null,
    }
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.resetModules()
  })

  it('öffnet „Passwort vergessen?“ und behält Logo + FiBuFlow-Lockup', async () => {
    const view = await mountAuthGate()
    expect(view.host.textContent).toContain('Anmelden')
    expect(view.host.textContent).toContain('Passwort vergessen?')
    expect(view.host.querySelector('svg')).not.toBeNull()
    expect(view.host.textContent).toContain('FiBuFlow')

    await view.setValue('input[type="email"]', 'lena@example.de')
    await view.click('button.auth-text-link')

    expect(view.host.textContent).toContain('Passwort zurücksetzen')
    expect(view.host.textContent).toContain('Zurück zur Anmeldung')
    expect(view.host.textContent).toContain('FiBuFlow')
    expect(view.host.querySelector('svg')).not.toBeNull()
    const email = view.host.querySelector('input[type="email"]')
    expect(email).toBeInstanceOf(HTMLInputElement)
    expect((email as HTMLInputElement).value).toBe('lena@example.de')
    view.unmount()
  })

  it('validiert leere/ungültige E-Mail clientseitig ohne Supabase-Aufruf', async () => {
    const view = await mountAuthGate()
    await view.click('button.auth-text-link')

    await view.setValue('input[type="email"]', '')
    await view.submit()
    expect(view.host.textContent).toContain(AUTH_EMPTY_EMAIL_MESSAGE)
    expect(requestPasswordReset).not.toHaveBeenCalled()

    await view.setValue('input[type="email"]', 'ohne-at')
    await view.submit()
    expect(view.host.textContent).toContain(AUTH_INVALID_EMAIL_MESSAGE)
    expect(requestPasswordReset).not.toHaveBeenCalled()
    view.unmount()
  })

  it('ruft resetPasswordForEmail-Pfad mit generischer Bestätigung auf', async () => {
    requestPasswordReset.mockResolvedValue({ ok: true })
    const view = await mountAuthGate()
    await view.click('button.auth-text-link')
    await view.setValue('input[type="email"]', 'lena@example.de')
    await view.submit()

    expect(requestPasswordReset).toHaveBeenCalledTimes(1)
    expect(requestPasswordReset).toHaveBeenCalledWith('lena@example.de')
    expect(view.host.textContent).toContain(AUTH_PASSWORD_RESET_SENT_MESSAGE)
    view.unmount()
  })

  it('zeigt deutsche Fehlermeldung bei Reset-Fehler und verhindert Doppel-Submit', async () => {
    let resolveReset: (value: { ok: false; message: string }) => void = () => undefined
    requestPasswordReset.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveReset = resolve
        }),
    )
    const view = await mountAuthGate()
    await view.click('button.auth-text-link')
    await view.setValue('input[type="email"]', 'lena@example.de')
    await view.submit()

    const submitBtn = view.host.querySelector('button[type="submit"]') as HTMLButtonElement
    expect(submitBtn.disabled).toBe(true)
    expect(requestPasswordReset).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolveReset({ ok: false, message: 'Zu viele Versuche. Bitte kurz warten und erneut versuchen.' })
      await Promise.resolve()
    })

    expect(view.host.textContent).toMatch(/Zu viele Versuche/i)
    expect(view.host.textContent).not.toContain(AUTH_PASSWORD_RESET_SENT_MESSAGE)
    view.unmount()
  })

  it('zeigt „Neues Passwort festlegen“ statt Dashboard bei isPasswordRecovery', async () => {
    authState = {
      mode: 'supabase',
      loading: false,
      user: { id: 'u1', email: 'lena@example.de' },
      isPasswordRecovery: true,
    }
    orgState = { loading: false, activeOrganizationId: 'org-1' }
    const view = await mountAuthGate(createElement('div', { 'data-testid': 'dash' }, 'Dashboard'))

    expect(view.host.textContent).toContain('Neues Passwort festlegen')
    expect(view.host.textContent).toContain('Neues Passwort')
    expect(view.host.textContent).toContain('Passwort bestätigen')
    expect(view.host.textContent).toContain('FiBuFlow')
    expect(view.host.textContent).not.toContain('Dashboard')
    const fields = [...view.host.querySelectorAll('input[type="password"]')]
    expect(fields).toHaveLength(2)
    for (const field of fields) {
      expect(field.getAttribute('autocomplete')).toBe('new-password')
    }
    view.unmount()
  })

  it('validiert neues Passwort clientseitig (leer, zu kurz, mismatch)', async () => {
    authState = {
      mode: 'supabase',
      loading: false,
      user: { id: 'u1' },
      isPasswordRecovery: true,
    }
    const view = await mountAuthGate()

    const preparePasswordInputs = () => {
      const inputs = [...view.host.querySelectorAll('input[type="password"]')] as HTMLInputElement[]
      for (const input of inputs) {
        input.required = false
        input.removeAttribute('minlength')
        input.minLength = 0
      }
      return inputs
    }

    preparePasswordInputs()
    await view.submit()
    expect(view.host.textContent).toContain('Bitte neues Passwort und Bestätigung eingeben.')
    expect(updatePassword).not.toHaveBeenCalled()

    let inputs = preparePasswordInputs()
    await act(async () => {
      setNativeValue(inputs[0]!, 'kurz')
      setNativeValue(inputs[1]!, 'kurz')
    })
    await view.submit()
    expect(view.host.textContent).toContain(AUTH_PASSWORD_TOO_SHORT_MESSAGE)
    expect(updatePassword).not.toHaveBeenCalled()

    inputs = preparePasswordInputs()
    await act(async () => {
      setNativeValue(inputs[0]!, 'geheimnis1')
      setNativeValue(inputs[1]!, 'anders1234')
    })
    await view.submit()
    expect(view.host.textContent).toContain(AUTH_PASSWORD_MISMATCH_MESSAGE)
    expect(updatePassword).not.toHaveBeenCalled()
    view.unmount()
  })

  it('schließt Recovery nach erfolgreichem updateUser und zeigt Bestätigung', async () => {
    authState = {
      mode: 'supabase',
      loading: false,
      user: { id: 'u1' },
      isPasswordRecovery: true,
    }
    updatePassword.mockImplementation(async () => {
      authState.isPasswordRecovery = false
      return { ok: true }
    })

    const view = await mountAuthGate()
    const inputs = [...view.host.querySelectorAll('input[type="password"]')] as HTMLInputElement[]
    await act(async () => {
      setNativeValue(inputs[0]!, 'geheimnis1')
      setNativeValue(inputs[1]!, 'geheimnis1')
    })
    await view.submit()

    expect(updatePassword).toHaveBeenCalledWith('geheimnis1', 'geheimnis1')
    expect(view.host.textContent).toContain(AUTH_PASSWORD_UPDATED_MESSAGE)
    expect(view.host.textContent).toContain('Weiter zur App')
    view.unmount()
  })

  it('hält Recovery offen bei updateUser-Fehler', async () => {
    authState = {
      mode: 'supabase',
      loading: false,
      user: { id: 'u1' },
      isPasswordRecovery: true,
    }
    updatePassword.mockResolvedValue({
      ok: false,
      message: 'Das Passwort ist zu schwach. Bitte ein längeres Passwort wählen.',
    })

    const view = await mountAuthGate()
    const inputs = [...view.host.querySelectorAll('input[type="password"]')] as HTMLInputElement[]
    await act(async () => {
      setNativeValue(inputs[0]!, 'geheimnis1')
      setNativeValue(inputs[1]!, 'geheimnis1')
    })
    await view.submit()

    expect(view.host.textContent).toContain('Neues Passwort festlegen')
    expect(view.host.textContent).toMatch(/zu schwach/i)
    expect(authState.isPasswordRecovery).toBe(true)
    view.unmount()
  })

  it('beendet Recovery per Abbrechen/Abmelden (signOut)', async () => {
    authState = {
      mode: 'supabase',
      loading: false,
      user: { id: 'u1' },
      isPasswordRecovery: true,
    }
    signOut.mockImplementation(async () => {
      authState.isPasswordRecovery = false
      authState.user = null
      return { ok: true }
    })

    const view = await mountAuthGate()
    await view.click('button.btn-secondary')
    expect(signOut).toHaveBeenCalledTimes(1)
    view.unmount()
  })

  it('zeigt deutsche Fehlermeldung und reaktiviert Submit bei rejected Reset', async () => {
    requestPasswordReset.mockRejectedValue(new Error('Network error'))
    const view = await mountAuthGate()
    await view.click('button.auth-text-link')
    await view.setValue('input[type="email"]', 'lena@example.de')
    await view.submit()

    expect(view.host.textContent).toMatch(/Netzwerkfehler|fehlgeschlagen|Verbindung/i)
    const submitBtn = view.host.querySelector('button[type="submit"]') as HTMLButtonElement
    expect(submitBtn.disabled).toBe(false)
    view.unmount()
  })

  it('zeigt deutsche Fehlermeldung und reaktiviert Submit bei rejected updatePassword', async () => {
    authState = {
      mode: 'supabase',
      loading: false,
      user: { id: 'u1' },
      isPasswordRecovery: true,
    }
    updatePassword.mockRejectedValue(new Error('Network error'))

    const view = await mountAuthGate()
    const inputs = [...view.host.querySelectorAll('input[type="password"]')] as HTMLInputElement[]
    await act(async () => {
      setNativeValue(inputs[0]!, 'geheimnis1')
      setNativeValue(inputs[1]!, 'geheimnis1')
    })
    await view.submit()

    expect(view.host.textContent).toContain('Neues Passwort festlegen')
    expect(view.host.textContent).toMatch(/Netzwerkfehler|fehlgeschlagen|Verbindung/i)
    const submitBtn = view.host.querySelector('button[type="submit"]') as HTMLButtonElement
    expect(submitBtn.disabled).toBe(false)
    expect(authState.isPasswordRecovery).toBe(true)
    view.unmount()
  })

  it('hält Recovery und zeigt Fehler wenn signOut { ok:false } liefert', async () => {
    authState = {
      mode: 'supabase',
      loading: false,
      user: { id: 'u1' },
      isPasswordRecovery: true,
    }
    orgState = { loading: false, activeOrganizationId: 'org-1' }
    signOut.mockResolvedValue({
      ok: false,
      message: 'Abmelden fehlgeschlagen. Bitte erneut versuchen.',
    })

    const view = await mountAuthGate(createElement('div', null, 'Dashboard'))
    await view.click('button.btn-secondary')

    expect(view.host.textContent).toContain('Neues Passwort festlegen')
    expect(view.host.textContent).toMatch(/Abmelden fehlgeschlagen|erneut versuchen/i)
    expect(view.host.textContent).not.toContain('Dashboard')
    expect(authState.isPasswordRecovery).toBe(true)
    const cancelBtn = view.host.querySelector('button.btn-secondary') as HTMLButtonElement
    expect(cancelBtn.disabled).toBe(false)
    view.unmount()
  })

  it('hält Recovery und zeigt Fehler wenn signOut rejected', async () => {
    authState = {
      mode: 'supabase',
      loading: false,
      user: { id: 'u1' },
      isPasswordRecovery: true,
    }
    orgState = { loading: false, activeOrganizationId: 'org-1' }
    signOut.mockRejectedValue(new Error('Network error'))

    const view = await mountAuthGate(createElement('div', null, 'Dashboard'))
    await view.click('button.btn-secondary')

    expect(view.host.textContent).toContain('Neues Passwort festlegen')
    expect(view.host.textContent).toMatch(/Netzwerkfehler|fehlgeschlagen|Verbindung/i)
    expect(view.host.textContent).not.toContain('Dashboard')
    expect(authState.isPasswordRecovery).toBe(true)
    view.unmount()
  })
})
