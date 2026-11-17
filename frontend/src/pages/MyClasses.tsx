import { Link } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { Icon, type IconName } from '../components/Icon'

interface ClassRow {
  code: string
  name: string
  course: string
  term: string
  status: 'Active' | 'Closed'
  role: string
  icon: IconName
  color: string
  actionLabel: string
}

const classes: ClassRow[] = [
  {
    code: 'SE101-A',
    name: 'Introduction to Software Engineering',
    course: 'SE101 Introduction to Software Engineering',
    term: '2026-1',
    status: 'Active',
    role: 'Responsible lecturer',
    icon: 'code',
    color: '#7a1e25',
    actionLabel: 'Open',
  },
  {
    code: 'DB101-A',
    name: 'Databases',
    course: 'DB101 Databases',
    term: '2025-2',
    status: 'Closed',
    role: 'Supporting lecturer',
    icon: 'database',
    color: '#1d4ed8',
    actionLabel: 'View only',
  },
]

export function MyClasses() {
  return (
    <Layout crumbs={['Home', 'My classes']}>
      <div className="banner">
        <div>
          <div className="greet">Good morning, Nguyen Tra My</div>
          <h1>My classes</h1>
          <p className="desc">
            Classes you teach or support. Closed classes open read-only.
          </p>
        </div>
        <div className="illus">
          <img
            src="https://coresg-normal.trae.ai/api/ide/v1/tool_text_to_image?prompt=flat%20illustration%20happy%20female%20teacher%20at%20desk%20with%20laptop%20books%20coffee%20classroom%20warm%20maroon%20cream%20palette%20minimal%20vector&image_size=landscape_4_3"
            alt=""
            style={{ maxWidth: 260, width: '100%' }}
          />
        </div>
      </div>

      <div className="stats">
        <div className="stat">
          <div className="ic pink">
            <Icon name="book" />
          </div>
          <div>
            <div className="num">2</div>
            <div className="lbl">Classes in total</div>
          </div>
        </div>
        <div className="stat">
          <div className="ic green">
            <Icon name="check" />
          </div>
          <div>
            <div className="num">1</div>
            <div className="lbl">Active this term</div>
          </div>
        </div>
        <div className="stat">
          <div className="ic gray">
            <Icon name="lock" />
          </div>
          <div>
            <div className="num">1</div>
            <div className="lbl">Closed, read-only</div>
          </div>
        </div>
      </div>

      <div className="filters">
        <input placeholder="Search by class or course code" />
        <select className="select-inline" defaultValue="All terms">
          <option>All terms</option>
          <option>2026-1</option>
          <option>2025-2</option>
        </select>
        <div className="tabs-seg">
          <button className="on">All</button>
          <button>Active</button>
          <button>Closed</button>
        </div>
        <span style={{ marginLeft: 'auto', color: 'var(--text-muted)', fontSize: 13.5 }}>
          2 classes
        </span>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Class</th>
                <th>Course</th>
                <th>Term</th>
                <th>Status</th>
                <th>My role</th>
                <th style={{ textAlign: 'right' }}></th>
              </tr>
            </thead>
            <tbody>
              {classes.map((c) => (
                <tr key={c.code}>
                  <td>
                    <div className="class-row">
                      <div className="cicon" style={{ background: c.color }}>
                        <Icon name={c.icon} />
                      </div>
                      <div>
                        <div className="cell-title">{c.code}</div>
                      </div>
                    </div>
                  </td>
                  <td className="cell-sub" style={{ fontSize: 14, color: 'var(--text)' }}>
                    {c.course}
                  </td>
                  <td className="num">{c.term}</td>
                  <td>
                    <span className={`badge ${c.status === 'Active' ? 'ok' : 'mute'}`}>
                      <span className="dot"></span>
                      {c.status}
                    </span>
                  </td>
                  <td style={{ color: 'var(--text-muted)' }}>{c.role}</td>
                  <td style={{ textAlign: 'right' }}>
                    <Link
                      to={`/class/${c.code.toLowerCase()}`}
                      className={`btn sm ${c.status === 'Active' ? 'primary' : ''}`}
                      style={
                        c.status === 'Closed'
                          ? { borderColor: '#f3c4c4', color: 'var(--danger)' }
                          : undefined
                      }
                    >
                      {c.actionLabel}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  )
}
