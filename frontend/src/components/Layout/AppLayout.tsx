import { useQuery } from '@tanstack/react-query'
import { LogOut, TableProperties } from 'lucide-react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { me } from '../../api'

export function AppLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const token = localStorage.getItem('shot_review_token')
  const userQuery = useQuery({ queryKey: ['me'], queryFn: me, enabled: Boolean(token), retry: false })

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
          <button className="icon-button" onClick={logout} title="退出登录">
            <LogOut size={18} />
          </button>
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  )
}

function roleLabel(role?: string) {
  if (role === 'admin') return '管理员'
  if (role === 'director') return '导演'
  if (role === 'artist') return '制作'
  return ''
}
