function vibrate(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore unsupported vibration API
  }
}

export function hapticSend(enabled: boolean): void {
  if (!enabled) return;
  vibrate(18);
}

export function hapticCapture(enabled: boolean): void {
  if (!enabled) return;
  vibrate([45, 45, 70]);
}

export function hapticMacro(enabled: boolean): void {
  if (!enabled) return;
  vibrate([22, 35, 22]);
}
