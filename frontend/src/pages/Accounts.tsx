import { Layout } from '../components/Layout'
import { Icon } from '../components/Icon'

type Role = 'Student' | 'Lecturer' | 'Admin'

interface AccountRow {
  name: string
  email: string
  roles: Role[]
  code: string
  signIn: 'Microsoft' | 'Local'
  status: 'Active' | 'Suspended'
  avatarPrompt: string
}

const accounts: AccountRow[] = [
  {
    name: 'Nguyen Minh Anh',
    email: 'anh.nm215001@sis.hust.edu.vn',
    roles: ['Student'],
    code: '20215001',
    signIn: 'Microsoft',
    status: 'Active',
    avatarPrompt: 'young%20asian%20female%20university%20student%20portrait%20headshot',
  },
  {
    name: 'Tran Duc Binh',
    email: 'binh.td215014@sis.hust.edu.vn',
    roles: ['Student'],
    code: '20215014',
    signIn: 'Microsoft',
    status: 'Suspended',
    avatarPrompt: 'young%20asian%20male%20university%20student%20portrait%20headshot',
  },
  {
    name: 'Pham Quoc Bao',
    email: 'bao.pq@soict.hust.edu.vn',
    roles: ['Lecturer'],
    code: 'GV0412',
    signIn: 'Microsoft',
    status: 'Active',
    avatarPrompt: 'middle%20aged%20asian%20male%20university%20lecturer%20portrait%20headshot',
  },
  {
    name: 'Le Thu Ha',
    email: 'ha.lt@soict.hust.edu.vn',
    roles: ['Lecturer', 'Admin'],
    code: 'GV0388',
    signIn: 'Microsoft',
    status: 'Active',
    avatarPrompt: 'asian%20female%20university%20lecturer%20portrait%20headshot%20professional',
  },
  {
    name: 'Hoang Van Quan',
    email: 'quan.hv@lms.example.edu.vn',
    roles: ['Admin'],
    code: '—',
    signIn: 'Local',
    status: 'Active',
    avatarPrompt: 'asian%20male%20administrator%20portrait%20headshot%20professional',
  },
]

function RoleTag({ role }: { role: Role }) {
  const cls =
    role === 'Student'
      ? 'role-student'
      : role === 'Lecturer'
      ? 'role-lecturer'
      : 'role-admin'
  return <span className={`tag ${cls}`}>{role}</span>
}

const SignInIcon = ({ type }: { type: 'Microsoft' | 'Local' }) => {
  if (type === 'Microsoft') {
    return (
      <span className="ms-logo" style={{ display: 'inline-grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr', width: 14, height: 14, gap: 1, marginRight: 6, verticalAlign: 'middle' }}>
        <span style={{ background: '#f25022' }}></span>
        <span style={{ background: '#7fba00' }}></span>
        <span style={{ background: '#00a4ef' }}></span>
        <span style={{ background: '#ffb900' }}></span>
      </span>
    )
  }
  return <Icon name="key" className="i" />
}

export function Accounts() {
  return (
    <Layout crumbs={['Administration', 'Accounts']}>
      <div className="banner">
        <div>
          <h1>User accounts</h1>
          <p className="desc">312 accounts. Manage roles, passwords and access.</p>
          <button className="btn primary" style={{ marginTop: 18 }}>
            <Icon name="plus" />
            Create account
          </button>
        </div>
        <div className="illus">
          <img
            src="https://coresg-normal.trae.ai/api/ide/v1/tool_text_to_image?prompt=flat%20illustration%20group%20diverse%20people%20avatars%20team%20community%20warm%20maroon%20cream%20minimal%20vector%20style&image_size=landscape_4_3"
            alt=""
            style={{ maxWidth: 260, width: '100%' }}
          />
        </div>
      </div>

      <div className="filters">
        <input placeholder="Search name, e-mail or code" />
        <select className="select-inline" defaultValue="All">
          <option>All</option>
          <option>Student</option>
          <option>Lecturer</option>
          <option>Admin</option>
        </select>
        <select className="select-inline" defaultValue="All">
          <option>All</option>
          <option>Active</option>
          <option>Suspended</option>
        </select>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Account</th>
                <th>Roles</th>
                <th>Code</th>
                <th>Sign-in</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((acc) => (
                <tr key={acc.email}>
                  <td>
                    <div className="user-cell">
                      <div className="avatar">
                        <img
                          src={`https://coresg-normal.trae.ai/api/ide/v1/tool_text_to_image?prompt=${acc.avatarPrompt}&image_size=square`}
                          alt=""
                        />
                      </div>
                      <div>
                        <div className="cell-title">{acc.name}</div>
                        <div className="cell-sub">{acc.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {acc.roles.map((r) => (
                        <RoleTag key={r} role={r} />
                      ))}
                    </div>
                  </td>
                  <td className="num">{acc.code}</td>
                  <td>
                    <SignInIcon type={acc.signIn} />
                    {acc.signIn}
                  </td>
                  <td>
                    <span className={`badge ${acc.status === 'Active' ? 'ok' : 'warn'}`}>
                      <span className="dot"></span>
                      {acc.status}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button className="btn sm">Roles</button>
                      <button className="btn sm">Reset password</button>
                      <button className={`btn sm ${acc.status === 'Active' ? 'danger' : ''}`}>
                        {acc.status === 'Active' ? 'Suspend' : 'Reactivate'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="pager">
          <span>Showing {accounts.length} of 312 accounts</span>
          <div className="btns">
            <button className="btn sm" disabled style={{ opacity: 0.5, cursor: 'default' }}>
              Previous
            </button>
            <button className="btn sm">Next</button>
          </div>
        </div>
      </div>
    </Layout>
  )
}
