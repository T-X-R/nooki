export const iconNames: readonly string[]
export const maxIconBytes: number
export function validateSvgIcon(source: string): void
export function iconDataUrl(type: string, bytes: Uint8Array): string
export function resolveCapabilityIcon(override?: string, packaged?: string): string | undefined
export function iconFallback(id: string, name: string): { text: string; color: string }
