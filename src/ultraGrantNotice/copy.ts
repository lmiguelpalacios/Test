import { escapeHtml } from '../feedback/rules'
import { formatBerlinDate } from './dates'

export const ULTRA_GRANT_MAIL_FROM = 'FibuFlow <noreply@fibuflow.cloud>'
export const ULTRA_GRANT_MAIL_SUBJECT = 'Ultra ist für dich freigeschaltet'
export const ULTRA_GRANT_APP_URL = 'https://fibuflow.cloud'

export function buildUltraGrantMailText(endsAtIso: string): string {
  const until = formatBerlinDate(endsAtIso) ?? endsAtIso
  return [
    'Hallo,',
    '',
    `Ultra ist für dich bis ${until} freigeschaltet.`,
    '',
    `Du kannst FibuFlow hier öffnen: ${ULTRA_GRANT_APP_URL}`,
    '',
    'Dafür ist keine Zahlung nötig. Die Freischaltung verlängert sich nicht automatisch.',
    '',
    'Viele Grüße',
    'FibuFlow',
  ].join('\n')
}

export function buildUltraGrantMailHtml(endsAtIso: string): string {
  const until = formatBerlinDate(endsAtIso) ?? endsAtIso
  const safeUntil = escapeHtml(until)
  const safeUrl = escapeHtml(ULTRA_GRANT_APP_URL)
  return [
    '<!DOCTYPE html><html><body>',
    '<p>Hallo,</p>',
    `<p>Ultra ist für dich bis ${safeUntil} freigeschaltet.</p>`,
    `<p>Du kannst FibuFlow hier öffnen: <a href="${safeUrl}">${safeUrl}</a></p>`,
    '<p>Dafür ist keine Zahlung nötig. Die Freischaltung verlängert sich nicht automatisch.</p>',
    '<p>Viele Grüße<br>FibuFlow</p>',
    '</body></html>',
  ].join('')
}

export function ultraGrantNoticeText(endsAtIso: string): string {
  const until = formatBerlinDate(endsAtIso) ?? endsAtIso
  return `Ultra ist für dich bis ${until} freigeschaltet`
}
