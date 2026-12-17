import { Component, type ErrorInfo, type ReactNode } from 'react'

interface State {
  error: Error | null
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  public state: State = { error: null }

  public static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('CreatorDock UI ErrorBoundary caught:', error, info)
  }

  public render(): ReactNode {
    if (!this.state.error) return this.props.children

    return (
      <div className="h-full w-full flex items-center justify-center p-8 bg-[var(--bg-canvas)] text-[var(--ink)]">
        <div className="max-w-md w-full p-6 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] shadow-[var(--shadow-pop)] space-y-4">
          <h1 className="text-base font-semibold">界面遇到了意外异常</h1>
          <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
            你的本地文稿与账号数据已安全保存在磁盘上，不会丢失。可以重新加载界面，或打开本地数据文件夹检查。
          </p>
          <pre className="p-3 rounded-lg bg-[var(--bg-subtle)] text-[11px] font-mono text-[var(--danger)] overflow-x-auto max-h-32">
            {this.state.error.message}
          </pre>
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold"
            >
              重新加载界面
            </button>
            <button
              type="button"
              onClick={() => void window.creatorDock?.openDataDir()}
              className="px-4 py-2 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-medium"
            >
              打开数据目录
            </button>
          </div>
        </div>
      </div>
    )
  }
}
