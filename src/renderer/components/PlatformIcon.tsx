import { getPlatformIconSrc } from '@shared/catalog'

export function PlatformIcon({
  presetId,
  size = 20,
  className = '',
}: {
  presetId?: string
  size?: number
  className?: string
}) {
  return (
    <img
      src={getPlatformIconSrc(presetId)}
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`shrink-0 rounded-md object-cover bg-[var(--bg-subtle)] ${className}`}
      draggable={false}
    />
  )
}
