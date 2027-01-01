function vibrate(pattern: number | number[]): boolean {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      return navigator.vibrate(pattern);
    }
  } catch {
    // ignore unsupported vibration API
  }
  return false;
}

export function isHapticsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function hapticSend(enabled: boolean): boolean {
  if (!enabled) return false;
  return vibrate(35);
}

export function hapticCapture(enabled: boolean): boolean {
  if (!enabled) return false;
  return vibrate([60, 50, 90]);
}

export function hapticMacro(enabled: boolean): boolean {
  if (!enabled) return false;
  return vibrate([30, 40, 30]);
}

export function hapticTest(): boolean {
  return vibrate([50, 40, 70]);
}
