// Consumed by message-input.vue to keep it INTENT-only.

/** Which action the trailing button in the compose bar represents. */
export type ComposerMorphMode = 'mic' | 'send'

export function deriveComposerMorphMode(text: string): ComposerMorphMode {
  return text.trim() ? 'send' : 'mic'
}

export function isComposerTextSendable(text: string): boolean {
  return text.trim().length > 0
}

export function shouldSendOnKeydown(key: string, shiftKey: boolean): boolean {
  return key === 'Enter' && !shiftKey
}
