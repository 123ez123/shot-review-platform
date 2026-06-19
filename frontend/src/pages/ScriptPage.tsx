import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ClipboardList, Film, Zap, ScanEye, SearchCheck, CheckCircle2, Loader2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { analyzeScriptStream, getProject, saveScript } from '../api'
import type { ProjectDetail } from '../types'

// ---- 流水线阶段定义 ----
const PHASES = [
  { key: 'phase_0', label: '提取情感线', icon: Zap },
  { key: 'phase_a', label: '构建节拍表', icon: Film },
  { key: 'phase_b', label: '生成分镜', icon: ScanEye },
  { key: 'review', label: '自审核对', icon: SearchCheck },
] as const

const PHASE_LABELS: Record<string, string> = {
  phase_0: '📖 正在提取情感线...',
  phase_a: '🎬 正在构建故事节拍...',
  phase_b: '🎥 正在生成动画分镜...',
  review: '🔍 正在自审核对...',
  fallback: '⚠️ 降级到基础拆分模式',
}

export function ScriptPage() {
  const { projectId = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const project = useQuery({ queryKey: ['project', projectId], queryFn: () => getProject(projectId), enabled: Boolean(projectId) })

  const [script, setScript] = useState('')

  // 拆分状态
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activePhase, setActivePhase] = useState<string | null>(null)
  const [phaseDetail, setPhaseDetail] = useState('')
  const [completedPhases, setCompletedPhases] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (project.data) setScript(project.data.script)
  }, [project.data])

  const saveMutation = useMutation({
    mutationFn: () => saveScript(projectId, script),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['project', projectId] }),
  })

  // SSE 流式拆分
  const handleAnalyze = () => {
    if (!script.trim() || running) return
    setRunning(true)
    setError(null)
    setActivePhase('phase_0')
    setPhaseDetail('')
    setCompletedPhases(new Set())

    analyzeScriptStream(
      projectId,
      script,
      (phase, detail) => {
        setActivePhase((prev) => {
          if (prev && prev !== phase) {
            setCompletedPhases((c) => {
              const newSet = new Set(c)
              const prevIdx = PHASES.findIndex(p => p.key === prev)
              const phaseIdx = PHASES.findIndex(p => p.key === phase)
              if (phaseIdx >= 0) {
                // 清除当前阶段及之后所有阶段的完成状态（处理审核回退重试）
                for (let i = phaseIdx; i < PHASES.length; i++) {
                  newSet.delete(PHASES[i].key)
                }
              }
              // 只有向前推进时才把上一阶段标记为完成
              if (prevIdx < 0 || phaseIdx > prevIdx) {
                newSet.add(prev)
              }
              return newSet
            })
          }
          return phase
        })
        setPhaseDetail(detail || '')
      },
    )
      .then((detail: ProjectDetail) => {
        setCompletedPhases((c) => new Set([...c, activePhase!]))
        setActivePhase(null)
        setRunning(false)
        queryClient.invalidateQueries({ queryKey: ['project', projectId] })
        navigate(`/projects/${projectId}/workspace`)
      })
      .catch((err: Error) => {
        setError(err.message)
        setRunning(false)
        setActivePhase(null)
      })
  }

  const progressText = activePhase ? (PHASE_LABELS[activePhase] || phaseDetail || activePhase) : null

  return (
    <section className="script-page">
      <div className="page-heading">
        <div>
          <h1>{project.data?.title ?? '剧本'}</h1>
          <p>AI 自动进行：情感线提取 → 故事节拍 → 动画分镜生成 → 自审核对</p>
        </div>
        <div className="actions">
          <Link className="secondary-button" to={`/projects/${projectId}/workspace`}>
            <ClipboardList size={16} />
            审核表格
          </Link>
          <button className="secondary-button" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
            保存剧本
          </button>
          <button className="primary-button" onClick={handleAnalyze} disabled={running || !script.trim()}>
            {running ? <Loader2 size={16} className="spin-icon" /> : <Film size={16} />}
            {running ? '拆分中...' : '智能拆分分镜'}
          </button>
        </div>
      </div>

      {/* ---- 胶片帧进度条 ---- */}
      {running && (
        <div className="filmstrip-progress">
          <div className="filmstrip-frames">
            {PHASES.map((p, i) => {
              const done = completedPhases.has(p.key)
              const active = activePhase === p.key
              return (
                <div key={p.key} className={`film-frame ${done ? 'done' : ''} ${active ? 'active' : ''}`}>
                  <div className="frame-number">{String(i + 1).padStart(2, '0')}</div>
                  <div className="frame-icon">
                    {done ? <CheckCircle2 size={20} /> : active ? <Loader2 size={20} className="spin-icon" /> : <p.icon size={20} />}
                  </div>
                  <div className="frame-label">{p.label}</div>
                  {i < PHASES.length - 1 && <div className={`frame-connector ${done ? 'done' : ''}`} />}
                </div>
              )
            })}
          </div>
          {progressText && <div className="filmstrip-status">{progressText}</div>}
        </div>
      )}

      {error && <div className="error-banner">{error}</div>}

      <textarea
        className="script-input"
        value={script}
        onChange={(e) => setScript(e.target.value)}
        placeholder="粘贴剧本。系统会先提取情感线，再构建故事节拍，最后生成动画分镜并自动审核。"
        disabled={running}
      />
    </section>
  )
}
