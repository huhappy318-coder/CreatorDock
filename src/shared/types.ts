export type Language = 'zh-CN' | 'en'
export type ThemeSetting = 'light' | 'dark' | 'system'
export type BrowserTarget = 'default' | 'chrome' | 'edge' | 'brave' | 'arc'
export type WindowMode = 'normal' | 'companion'
export type CompanionEdge = 'left' | 'right'
export type TargetStatus = 'pending' | 'published' | 'skipped'
export type DistributionStatus = 'pending' | 'progress' | 'complete'

export interface PlatformAccount {
  id: string
  displayName: string
  destinationUrl: string
  browserTarget: BrowserTarget
  profileDirectoryName?: string
  platformPresetId?: string
  notes?: string
  order: number
  createdAt: string
}

export interface AppConfig {
  schemaVersion: 3
  accounts: PlatformAccount[]
  theme: ThemeSetting
  language: Language
  companionEdge: CompanionEdge
  autoCopyOnLaunch: boolean
  launchOnStartup: boolean
  autoNextAfterPublish: boolean
}

export interface AccountSnapshot {
  displayName: string
  platformPresetId?: string
  destinationUrl: string
  browserTarget: BrowserTarget
  profileDirectoryName?: string
}

export interface DistributionTarget {
  accountId: string
  accountSnapshot: AccountSnapshot
  title: string
  body: string
  tags: string[]
  status: TargetStatus
  publishedAt?: string
  publishedUrl?: string
  note?: string
  customized?: boolean
}

export interface Distribution {
  id: string
  title: string
  body: string
  tags: string[]
  coverMediaId?: string
  targets: DistributionTarget[]
  createdAt: string
  updatedAt: string
  archived?: boolean
  scheduledFor?: string
}

export interface DetectedBrowserProfile {
  directory: string
  name: string
  userName?: string
}

export interface DetectedBrowser {
  id: Exclude<BrowserTarget, 'default'>
  label: string
  executablePath: string
  profiles: DetectedBrowserProfile[]
}

export type ProviderKind =
  | 'openai-compatible'
  | 'deepseek'
  | 'dashscope'
  | 'zhipu'
  | 'moonshot'
  | 'minimax'
  | 'doubao'
  | 'siliconflow'
  | 'gemini'
  | 'anthropic'
  | 'ollama'

export interface ModelProfile {
  id: string
  name: string
  provider: ProviderKind
  baseUrl: string
  model: string
  temperature?: number
  maxTokens?: number
  streaming: boolean
  enabled: boolean
  hasApiKey?: boolean
  apiKeyPreview?: string
}

export interface CoverProfile {
  id: string
  name: string
  endpoint: string
  model: string
  defaultSize: string
  enabled: boolean
  hasApiKey?: boolean
  apiKeyPreview?: string
}

export interface StyleSample {
  id: string
  name: string
  content: string
}

export interface WritingStylePreset {
  id: string
  name: string
  description: string
  samples: StyleSample[]
}

export interface HumanizationRules {
  enabled: boolean
  rules: string
  forbiddenWords: string[]
}

export interface WritingSkill {
  id: string
  name: string
  content: string
  enabled: boolean
  createdAt: string
  updatedAt: string
}

export interface AiConfig {
  schemaVersion: 1
  models: ModelProfile[]
  covers: CoverProfile[]
  styles: WritingStylePreset[]
  activeStyleId?: string
  humanization: HumanizationRules
  skills: WritingSkill[]
}

export interface WritingTurn {
  id: string
  task: string
  output: string
  createdAt: string
  status: 'generating' | 'complete' | 'error' | 'interrupted'
  error?: string
}

export interface ContentPackageVariant {
  id: string
  accountId: string
  accountLabel: string
  platformPresetId?: string
  title: string
  body: string
  tags: string[]
  rawOutput: string
  status: 'generating' | 'complete' | 'error' | 'interrupted'
  error?: string
}

export interface ContentPackageRecord {
  id: string
  distributionId?: string
  brief: string
  variants: ContentPackageVariant[]
  createdAt: string
  updatedAt: string
}

export interface AiHistory {
  schemaVersion: 1
  turns: WritingTurn[]
  packages: ContentPackageRecord[]
  draftBrief: string
}

export interface StorageStats {
  totalBytes: number
  mediaBytes: number
  mediaCount: number
  dataDir: string
}

export interface OrphanCleanupResult {
  removedCount: number
  freedBytes: number
}

export interface AppInfo {
  version: string
  platform: 'macos' | 'windows' | 'linux'
  dataDir: string
  encryptionAvailable: boolean
  windowMode: WindowMode
}

export interface BackupImportResult {
  accountsAdded: number
  accountsUpdated: number
  distributionsAdded: number
  distributionsUpdated: number
  mediaImported: number
  legacyFormat?: string
  warnings: string[]
}

export interface AiStreamStartRequest {
  requestId: string
  profileId: string
  system: string
  task: string
}

export interface AiChunkEvent {
  requestId: string
  delta: string
}

export interface AiDoneEvent {
  requestId: string
  text: string
}

export interface AiErrorEvent {
  requestId: string
  message: string
}

export interface LegacyMediaBlob {
  tempId: string
  buffer: Uint8Array
  mimeType: string
}

export interface LegacyImportPayload {
  kind: 'config' | 'distributions'
  accounts: PlatformAccount[]
  distributions: Distribution[]
  mediaBlobs: Array<{ distributionId: string; bufferBase64: string; mimeType: string }>
  warnings: string[]
}

export interface CreatorDockAPI {
  getAppInfo(): Promise<AppInfo>
  getStorageStats(): Promise<StorageStats>
  openDataDir(): Promise<void>
  openExternal(url: string): Promise<void>

  getWindowMode(): Promise<WindowMode>
  setWindowMode(mode: WindowMode, edge?: CompanionEdge): Promise<WindowMode>
  toggleCompanionMode(): Promise<WindowMode>
  setTitlebarTheme(isDark: boolean): Promise<void>

  getConfig(): Promise<{ config: AppConfig; recovered: boolean; error?: string }>
  saveConfig(config: AppConfig): Promise<{ ok: boolean; error?: string }>

  listDistributions(): Promise<{ records: Distribution[]; recovered: boolean; error?: string }>
  saveDistribution(dist: Distribution): Promise<{ ok: boolean; records: Distribution[]; error?: string }>
  deleteDistribution(id: string): Promise<{ ok: boolean; records: Distribution[]; error?: string }>
  exportDistributionMarkdown(dist: Distribution): Promise<{ ok: boolean; filePath?: string; canceled?: boolean }>

  pickAndSaveMedia(): Promise<{ mediaId?: string; canceled?: boolean; error?: string }>
  saveMediaDataUrl(dataUrl: string): Promise<{ mediaId?: string; error?: string }>
  saveMediaToDisk(mediaId: string, suggestedName?: string): Promise<{ ok: boolean; filePath?: string; canceled?: boolean; error?: string }>
  deleteMedia(mediaId: string): Promise<void>
  cleanupOrphanMedia(): Promise<OrphanCleanupResult>

  writeClipboardText(text: string): Promise<void>
  writeClipboardHtml(text: string, html: string): Promise<void>
  writeClipboardMedia(mediaId: string): Promise<{ ok: boolean; error?: string }>

  detectBrowsers(): Promise<DetectedBrowser[]>
  launchBrowserEntry(url: string, browserTarget: BrowserTarget, profileDirectoryName?: string): Promise<{ ok: boolean; error?: string }>

  exportBackupZip(): Promise<{ ok: boolean; filePath?: string; canceled?: boolean; error?: string }>
  importBackupZip(): Promise<{ ok: boolean; canceled?: boolean; result?: BackupImportResult; error?: string }>
  importLegacyJson(): Promise<{ ok: boolean; canceled?: boolean; result?: BackupImportResult; error?: string }>
  importLegacyJsonString(rawJson: string): Promise<{ ok: boolean; result?: BackupImportResult; error?: string }>

  getAiConfig(): Promise<{ config: AiConfig; recovered: boolean; error?: string }>
  saveAiConfig(config: AiConfig): Promise<{ ok: boolean; error?: string }>
  setAiSecret(secretId: string, plaintext: string): Promise<{ ok: boolean; preview: string; encryptionAvailable: boolean }>
  deleteAiSecret(secretId: string): Promise<void>

  getAiHistory(): Promise<AiHistory>
  saveAiHistory(history: AiHistory): Promise<void>

  startAiStream(req: AiStreamStartRequest): Promise<void>
  cancelAiStream(requestId: string): Promise<void>
  testAiConnection(profileId: string): Promise<{ ok: boolean; latencyMs?: number; error?: string }>
  discoverModels(profileId: string): Promise<{ ok: boolean; models: Array<{ id: string; label: string }>; error?: string }>
  generateCover(profileId: string, prompt: string, size: string): Promise<{ ok: boolean; mediaId?: string; revisedPrompt?: string; error?: string }>

  onWindowModeChanged(cb: (mode: WindowMode) => void): () => void
  onAppCommand(cb: (command: string) => void): () => void
  onAiChunk(cb: (event: AiChunkEvent) => void): () => void
  onAiDone(cb: (event: AiDoneEvent) => void): () => void
  onAiError(cb: (event: AiErrorEvent) => void): () => void
}
