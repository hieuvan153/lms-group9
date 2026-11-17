import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Sidebar } from './Sidebar'

interface TopBarProps {
  /** Breadcrumb segments. Last segment is highlighted bold. */
  crumbs: string[]
  user: string
}

export function TopBar({ crumbs, user }: TopBarProps) {
  return (
    <div className="top">
      <div className="left">
        <span className="crumb">
          {crumbs.map((c, i) => (
            <span key={c}>
              {i > 0 && ' / '}
              {i === crumbs.length - 1 ? <b>{c}</b> : c}
            </span>
          ))}
        </span>
      </div>
      <div className="right">
        <select className="select-inline" defaultValue="Admin">
          <option>Admin</option>
          <option>Lecturer</option>
          <option>Student</option>
        </select>
        <div className="avatar">
          <img
            src="https://coresg-normal.trae.ai/api/ide/v1/tool_text_to_image?prompt=professional%20asian%20female%20university%20lecturer%20portrait%20headshot%20friendly%20smile%20clean%20background&image_size=square"
            alt="avatar"
          />
        </div>
        <span className="name">{user}</span>
        <Link className="signout" to="/">
          Sign out
        </Link>
      </div>
    </div>
  )
}

interface LayoutProps {
  children: ReactNode
  crumbs: string[]
  user?: string
}

export function Layout({ children, crumbs, user = 'Nguyen Tra My' }: LayoutProps) {
  return (
    <div className="shell">
      <Sidebar />
      <main>
        <TopBar crumbs={crumbs} user={user} />
        <div className="content">{children}</div>
      </main>
    </div>
  )
}
