import { NavLink } from 'react-router-dom'
import { Icon, type IconName } from './Icon'

interface NavItem {
  to: string
  label: string
  icon: IconName
}

interface NavSection {
  label: string
  items: NavItem[]
}

const sections: NavSection[] = [
  {
    label: 'Học liệu (BP2)',
    items: [
      { to: '/class-materials', label: 'Học liệu của lớp', icon: 'book' },
      { to: '/publish-materials', label: 'Công bố học liệu', icon: 'file' },
    ],
  },
  {
    label: 'Quản trị (BP7)',
    items: [{ to: '/account-management', label: 'Quản lý tài khoản', icon: 'key' }],
  },
]

export function Sidebar() {
  return (
    <aside className="side">
      <div className="brand">
        <div className="logomark">
          <Icon name="cap" />
        </div>
        <div>
          LMS<small>Nhóm 9</small>
        </div>
      </div>
      <nav className="nav">
        {sections.map((section) => (
          <div key={section.label}>
            <div className="navlabel">{section.label}</div>
            {section.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => (isActive ? 'on' : undefined)}
              >
                <Icon name={item.icon} />
                {item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="spacer"></div>
      <div className="sidenote">Prototype tĩnh · dữ liệu minh họa</div>
    </aside>
  )
}
