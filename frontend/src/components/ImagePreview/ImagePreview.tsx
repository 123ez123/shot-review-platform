import { X } from 'lucide-react'

interface ImagePreviewProps {
  src?: string
  title?: string
  onClose: () => void
}

export function ImagePreview({ src, title, onClose }: ImagePreviewProps) {
  if (!src) return null
  return (
    <div className="preview-backdrop" onClick={onClose}>
      <div className="preview-dialog" onClick={(event) => event.stopPropagation()}>
        <div className="preview-header">
          <strong>{title ?? '分镜图'}</strong>
          <button className="icon-button" onClick={onClose}><X size={18} /></button>
        </div>
        <img src={src} alt="" />
      </div>
    </div>
  )
}
