import { NavLink } from 'react-router-dom'

const pills = [
  { to: '/', label: '1 · Sign in' },
  { to: '/set-password', label: '2 · Set password' },
  { to: '/my-classes', label: '3 · My classes' },
  { to: '/class/se101-a', label: '4 · Class (Roster/Materials)' },
  { to: '/accounts', label: '5 · Accounts' },
]

export function ProtoBar() {
  return (
    <div className="proto">
      <b>PROTOTYPE</b>
      <span>LMS · Group 9</span>
      <span style={{ opacity: 0.4 }}>|</span>
      {pills.map((p) => (
        <NavLink
          key={p.to}
          to={p.to}
          className={({ isActive }) => `pill${isActive ? ' active' : ''}`}
          end={p.to === '/'}
        >
          {p.label}
        </NavLink>
      ))}
    </div>
  )
}
