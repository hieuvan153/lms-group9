import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Icon } from './Icon'

interface TopBarProps {
  title: string
  roleOptions: string[]
  defaultRole: string
}

export function TopBar({ title, roleOptions, defaultRole }: TopBarProps) {
  return (
    <div className="top">
      <div className="left">
        <Icon name="back" />
        <span>{title}</span>
      </div>
      <div className="right">
        <select className="select-inline" defaultValue={defaultRole}>
          {roleOptions.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <Link className="btn ghost sm" to="/">
          <Icon name="logout" />
          Đăng xuất
        </Link>
        <div className="avatar">
          <img
            src="https://coresg-normal.trae.ai/api/ide/v1/tool_text_to_image?prompt=professional%20university%20lecturer%20portrait%20headshot%20friendly%20smile%20clean%20background&image_size=square"
            alt="avatar"
          />
        </div>
      </div>
    </div>
  )
}

interface LayoutProps {
  children: ReactNode
  topBar: ReactNode
}

export function Layout({ children, topBar }: LayoutProps) {
  return (
    <div className="shell">
      <Sidebar />
      <main>
        {topBar}
        <div className="content">{children}</div>
      </main>
    </div>
  )
}
