import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ClipboardList, Settings, WandSparkles, X } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { analyzeScript, getProject, getScriptAnalyzePrompt, saveScript, saveScriptAnalyzePrompt } from '../api'

export function ScriptPage() {
  const { projectId = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const project = useQuery({ queryKey: ['project', projectId], queryFn: () => getProject(projectId), enabled: Boolean(projectId) })
  const promptQuery = useQuery({ queryKey: ['script-analyze-prompt'], queryFn: getScriptAnalyzePrompt })
  const [script, setScript] = useState('')
  const [promptOpen, setPromptOpen] = useState(false)
  const [promptDraft, setPromptDraft] = useState('')

  useEffect(() => {
    if (project.data) setScript(project.data.script)
  }, [project.data])

  useEffect(() => {
    if (promptQuery.data) setPromptDraft(promptQuery.data)
  }, [promptQuery.data])

  const saveMutation = useMutation({
    mutationFn: () => saveScript(projectId, script),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['project', projectId] }),
  })
  const savePromptMutation = useMutation({
    mutationFn: () => saveScriptAnalyzePrompt(promptDraft),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['script-analyze-prompt'] })
      setPromptOpen(false)
    },
  })
  const analyzeMutation = useMutation({
    mutationFn: () => analyzeScript(projectId, script),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
      navigate(`/projects/${projectId}/workspace`)
    },
  })

  return (
    <section className="script-page">
      <div className="page-heading">
        <div>
          <h1>{project.data?.title ?? '剧本'}</h1>
          <p>输入剧本后用 DeepSeek 拆成镜头表格，提示词会自动带出 @资产。</p>
        </div>
        <div className="actions">
          <Link className="secondary-button" to={`/projects/${projectId}/workspace`}>
            <ClipboardList size={16} />
            审核表格
          </Link>
          <button className="secondary-button" onClick={() => setPromptOpen(true)}>
            <Settings size={16} />
            提示词设置
          </button>
          <button className="secondary-button" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>保存剧本</button>
          <button className="primary-button" onClick={() => analyzeMutation.mutate()} disabled={analyzeMutation.isPending || !script.trim()}>
            <WandSparkles size={16} />
            {analyzeMutation.isPending ? '拆分中' : '拆分镜头'}
          </button>
        </div>
      </div>
      {analyzeMutation.error && <div className="error-banner">{analyzeMutation.error.message}</div>}
      <textarea
        className="script-input"
        value={script}
        onChange={(event) => setScript(event.target.value)}
        placeholder="粘贴剧本。系统会按叙事动作、场景变化、景别变化拆分镜头，而不是只按换行拆开。"
      />
      {promptOpen && (
        <div className="modal-backdrop" onClick={() => setPromptOpen(false)}>
          <div className="settings-dialog" onClick={(event) => event.stopPropagation()}>
            <div className="preview-header">
              <strong>拆分镜头系统提示词</strong>
              <button className="icon-button" onClick={() => setPromptOpen(false)}><X size={18} /></button>
            </div>
            <textarea
              className="settings-textarea"
              value={promptDraft}
              onChange={(event) => setPromptDraft(event.target.value)}
            />
            <div className="settings-actions">
              <button className="secondary-button" onClick={() => setPromptDraft(promptQuery.data ?? '')}>恢复当前</button>
              <button className="primary-button" onClick={() => savePromptMutation.mutate()} disabled={savePromptMutation.isPending}>
                {savePromptMutation.isPending ? '保存中' : '保存提示词'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
