let lastSpokenText = '';
let lastSpokenAt = 0;

export function speakText(text: string, enabled = true, cooldownMs = 3500): void {
  if (!enabled) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const clean = text.trim();
  if (!clean) return;

  const now = Date.now();
  if (clean === lastSpokenText && now - lastSpokenAt < cooldownMs) {
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = 'en-IN';
    utter.rate = 1.02;
    utter.pitch = 1.0;
    window.speechSynthesis.speak(utter);
    lastSpokenText = clean;
    lastSpokenAt = now;
  } catch {
    // Ignore speech synthesis errors on restricted browsers
  }
}

export function triggerVibration(pattern: number | number[], enabled = true): void {
  if (!enabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore vibration failures
    }
  }
}
