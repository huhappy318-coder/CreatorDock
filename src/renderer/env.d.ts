/// <reference types="vite/client" />
import type { CreatorDockAPI } from '@shared/types'

declare global {
  interface Window {
    creatorDock: CreatorDockAPI
  }
}
