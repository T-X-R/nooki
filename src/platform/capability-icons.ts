import { iconDataUrl, maxIconBytes } from '../../packages/capability-contract/src/icons.mjs'

/** Decode user-selected files as passive images, then retain a small PNG in local preferences. */
export async function uploadedCapabilityIcon(file: File): Promise<string> {
  if (file.size > 2 * 1024 * 1024) throw new Error('图片不能超过 2 MB / Image must be at most 2 MB')
  let source: string
  if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
    source = iconDataUrl('image/svg+xml', new Uint8Array(await file.arrayBuffer()))
  } else {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('请选择 SVG、PNG、JPEG 或 WebP / Choose SVG, PNG, JPEG or WebP')
    source = URL.createObjectURL(file)
  }
  try {
    const image = new Image()
    image.src = source
    try { await image.decode() } catch { throw new Error('无法读取图片，请选择有效的图标文件 / Could not decode this image') }
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth > 4096 || image.naturalHeight > 4096) throw new Error('图片尺寸不能超过 4096 × 4096 / Image dimensions must be at most 4096 × 4096')
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const context = canvas.getContext('2d')!
    const scale = Math.min(128 / image.naturalWidth, 128 / image.naturalHeight)
    const width = image.naturalWidth * scale, height = image.naturalHeight * scale
    context.drawImage(image, (128 - width) / 2, (128 - height) / 2, width, height)
    const data = canvas.toDataURL('image/png')
    if (atob(data.split(',')[1]).length > maxIconBytes) throw new Error('图片过于复杂，请选择更简单的图标 / Choose a simpler icon')
    return data
  } finally { if (source.startsWith('blob:')) URL.revokeObjectURL(source) }
}
