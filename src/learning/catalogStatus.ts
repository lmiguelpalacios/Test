import type { TaskValidationStatus } from '../types/unified-task'

export function statusLabel(status: TaskValidationStatus): string {
  if (status === 'key-ready') return 'Schlüsselreif'
  if (status === 'contradictory') return 'Quellenkonflikt'
  return 'Ohne Lösung'
}
