import { Layout, TopBar } from '../components/Layout'
import { Icon } from '../components/Icon'

type BadgeType = 'ok' | 'warn'

interface AccountRow {
  name: string
  email: string
  role: string
  code: string
  login: string
  status: { type: BadgeType; label: string }
  suspended?: boolean
}

const accounts: AccountRow[] = [
  {
    name: 'Nguyễn Thị Mai',
    email: 'mai.nt@edu.vn',
    role: 'Quản trị',
    code: 'A001',
    login: 'Local',
    status: { type: 'ok', label: 'Active' },
  },
  {
    name: 'Trần Văn Hùng',
    email: 'hung.tv@edu.vn',
    role: 'Giảng viên',
    code: 'G023',
    login: 'Microsoft',
    status: { type: 'ok', label: 'Active' },
  },
  {
    name: 'Nguyễn Văn An',
    email: 'an.nv@stu.edu.vn',
    role: 'Sinh viên',
    code: '20210001',
    login: 'Microsoft',
    status: { type: 'ok', label: 'Active' },
  },
  {
    name: 'Lê Minh Cường',
    email: 'cuong.lm@stu.edu.vn',
    role: 'Sinh viên',
    code: '20210003',
    login: 'Microsoft',
    status: { type: 'warn', label: 'Suspended' },
    suspended: true,
  },
]

export function AccountManagement() {
  return (
    <Layout
      topBar={
        <TopBar
          title="Quản lý tài khoản"
          defaultRole="Xem với vai trò: Quản trị"
          roleOptions={[
            'Xem với vai trò: Quản trị',
            'Xem với vai trò: Giảng viên',
            'Xem với vai trò: Sinh viên',
          ]}
        />
      }
    >
      <div className="page">
        <div>
          <div className="crumb">Quản trị</div>
          <h1>Quản lý tài khoản</h1>
          <p className="sub">Tạo, khóa/mở lại, đặt lại mật khẩu và gán vai trò cho người dùng.</p>
        </div>
        <div className="page-actions">
          <button className="btn primary sm">
            <Icon name="plus" />
            Tạo tài khoản
          </button>
        </div>
      </div>
      <div className="filters">
        <input placeholder="Tìm theo tên, email hoặc mã…" />
        <select className="select-inline">
          <option>Tất cả vai trò</option>
          <option>Sinh viên</option>
          <option>Giảng viên</option>
          <option>Quản trị</option>
        </select>
        <select className="select-inline">
          <option>Tất cả trạng thái</option>
          <option>Active</option>
          <option>Suspended</option>
        </select>
      </div>
      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Họ tên</th>
              <th>Email</th>
              <th>Vai trò</th>
              <th>Mã</th>
              <th>Đăng nhập</th>
              <th>Trạng thái</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((acc) => (
              <tr key={acc.code}>
                <td>
                  <div className="celltitle">{acc.name}</div>
                </td>
                <td>{acc.email}</td>
                <td>
                  <span className="tag">{acc.role}</span>
                </td>
                <td className="num">{acc.code}</td>
                <td>{acc.login}</td>
                <td>
                  <span className={`badge ${acc.status.type}`}>
                    <span className="dot"></span>
                    {acc.status.label}
                  </span>
                </td>
                <td className="rowactions">
                  <button className="btn sm">Vai trò</button>
                  <button className="btn sm">Đặt lại MK</button>
                  <button className={`btn sm${acc.suspended ? '' : ' danger'}`}>
                    {acc.suspended ? 'Mở lại' : 'Khóa'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Layout>
  )
}
