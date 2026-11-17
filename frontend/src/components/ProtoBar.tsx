import { NavLink } from 'react-router-dom'

const pills = [
  { to: '/', label: '1 · Đăng nhập' },
  { to: '/class-materials', label: '2 · Học liệu (SV)' },
  { to: '/publish-materials', label: '3 · Công bố học liệu' },
  { to: '/account-management', label: '4 · Quản lý tài khoản' },
]

export function ProtoBar() {
  return (
    <div className="proto">
      <b>PROTOTYPE</b>
      <span>LMS · Nhóm 9 · BP2 + BP7</span>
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
