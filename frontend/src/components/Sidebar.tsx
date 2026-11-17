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
    label: 'Workspace',
    items: [{ to: '/my-classes', label: 'My classes', icon: 'book' }],
  },
  {
    label: 'Administration',
    items: [
      { to: '/accounts', label: 'Accounts', icon: 'users' },
      { to: '#', label: 'Courses', icon: 'layers' },
      { to: '#', label: 'Terms', icon: 'calendar' },
      { to: '#', label: 'Classes', icon: 'grid' },
      { to: '#', label: 'Lecturers', icon: 'monitor' },
      { to: '#', label: 'Roster', icon: 'clipboard' },
    ],
  },
]

export function Sidebar() {
  return (
    <aside className="side">
      <div className="brand">
        <div className="logomark">L</div>
        <div className="brand-text">
          LMS
          <small>Learning &amp; Assessment</small>
        </div>
      </div>
      <nav className="nav">
        {sections.map((section) => (
          <div key={section.label}>
            <div className="navlabel">{section.label}</div>
            {section.items.map((item) => (
              <NavLink
                key={item.label}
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
      <div className="sidenote">Prototype · demo data</div>
    </aside>
  )
}
