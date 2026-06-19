import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { LogOut, Settings, TableProperties, X } from 'lucide-react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { getScriptAnalyzePrompt, me, resetScriptAnalyzePrompts, saveScriptAnalyzePrompt } from '../../api'
import type { AllPrompts } from '../../api'
import { type PromptTab, PROMPT_TABS } from '../../constants'

export function AppLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const token = localStorage.getItem('shot_review_token')
  const queryClient = useQueryClient()
  const userQuery = useQuery({ queryKey: ['me'], queryFn: me, enabled: Boolean(token), retry: false })

  // ---- 全局提示词设置 ----
  const [promptOpen, setPromptOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<PromptTab['key']>('phaseB_prompt')
  const [drafts, setDrafts] = useState<Partial<AllPrompts>>({})
  const [promptSavedText, setPromptSavedText] = useState('')

  const promptsQuery = useQuery({
    queryKey: ['script-analyze-prompt'],
    queryFn: getScriptAnalyzePrompt,
    enabled: promptOpen, // 只在弹窗打开时请求
    staleTime: 30_000,
  })

  useEffect(() => {
    if (promptsQuery.data) {
      setDrafts({ ...promptsQuery.data })
    }
  }, [promptsQuery.data])

  const savePromptMutation = useMutation({
    mutationFn: () => saveScriptAnalyzePrompt(drafts),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['script-analyze-prompt'] })
      setPromptSavedText('已保存')
      setPromptOpen(false)
    },
  })
  const resetPromptMutation = useMutation({
    mutationFn: resetScriptAnalyzePrompts,
    onSuccess: (data) => {
      setDrafts({ ...data })
      queryClient.invalidateQueries({ queryKey: ['script-analyze-prompt'] })
      setPromptSavedText('已恢复系统默认')
    },
  })

  if (!token) return <Navigate to="/login" replace />
  if (userQuery.isError) {
    localStorage.removeItem('shot_review_token')
    return <Navigate to="/login" replace />
  }

  const logout = () => {
    localStorage.removeItem('shot_review_token')
    navigate('/login')
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/" className="brand">
          <TableProperties size={20} />
          <span>分镜确认平台</span>
        </Link>
        <div className="topbar-right">
          <span className="route-chip">{location.pathname === '/' ? '项目' : '工作区'}</span>
          <span>{userQuery.data?.name ?? '加载中'} · {roleLabel(userQuery.data?.role)}</span>
          {userQuery.data?.role === 'admin' && (
            <button className="icon-button" onClick={() => setPromptOpen(true)} title="提示词设置">
              <Settings size={18} />
            </button>
          )}
          <button className="icon-button" onClick={logout} title="退出登录">
            <LogOut size={18} />
          </button>
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>

      {/* 提示词设置弹窗（全局） */}
      {promptOpen && (
        <div className="modal-backdrop" onClick={() => setPromptOpen(false)}>
          <div className="prompt-settings-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="prompt-settings-header">
              <strong>拆镜提示词设置</strong>
              <button className="icon-button" onClick={() => setPromptOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <div className="prompt-tabs" role="tablist">
              {PROMPT_TABS.map((tab) => (
                <button
                  key={tab.key}
                  className={`prompt-tab ${activeTab === tab.key ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.key)}
                  title={tab.description}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="prompt-tab-panel">
              {PROMPT_TABS.map((tab) =>
                activeTab === tab.key ? (
                  <div key={tab.key} className="prompt-tab-content">
                    <p className="prompt-tab-desc">{tab.description}</p>
                    <textarea
                      className="settings-textarea"
                      value={drafts[tab.key] ?? ''}
                      onChange={(e) => {
                        setPromptSavedText('有未保存修改')
                        setDrafts((d) => ({ ...d, [tab.key]: e.target.value }))
                      }}
                    />
                  </div>
                ) : null,
              )}
            </div>

            <div className="settings-actions">
              <button
                className="secondary-button"
                onClick={() => {
                  if (window.confirm('恢复系统默认提示词？当前自定义提示词会被覆盖。')) {
                    resetPromptMutation.mutate()
                  }
                }}
                disabled={resetPromptMutation.isPending}
              >
                {resetPromptMutation.isPending ? '恢复中' : '恢复系统默认'}
              </button>
              {promptSavedText && <span className="save-hint">{promptSavedText}</span>}
              <button
                className="primary-button"
                onClick={() => savePromptMutation.mutate()}
                disabled={savePromptMutation.isPending}
              >
                {savePromptMutation.isPending ? '保存中' : '保存全部提示词'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function roleLabel(role?: string) {
  if (role === 'admin') return '管理员'
  if (role === 'director') return '导演'
  if (role === 'artist') return '制作'
  return ''
}
