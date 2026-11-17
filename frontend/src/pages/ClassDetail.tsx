import { useState } from 'react'
import { Layout } from '../components/Layout'
import { Icon, type IconName } from '../components/Icon'

type Tab = 'roster' | 'materials'

interface RosterRow {
  code: string
  name: string
  email: string
  status: 'Active' | 'Suspended' | 'Withdrawn'
  since: string
  avatarPrompt: string
}

const roster: RosterRow[] = [
  {
    code: '20260001',
    name: 'Student One',
    email: 's1@lms.test',
    status: 'Active',
    since: '08 Sep 2026',
    avatarPrompt: 'young%20asian%20male%20university%20student%20portrait%20headshot%20neutral',
  },
  {
    code: '20260002',
    name: 'Student Two',
    email: 's2@lms.test',
    status: 'Active',
    since: '08 Sep 2026',
    avatarPrompt: 'young%20asian%20female%20university%20student%20portrait%20headshot%20neutral',
  },
  {
    code: '20215033',
    name: 'Le Thi Cuc',
    email: 'cuc.lt215033@sis.hust.edu.vn',
    status: 'Suspended',
    since: '02 Oct 2026',
    avatarPrompt: 'young%20asian%20female%20university%20student%20portrait%20headshot%20neutral',
  },
  {
    code: '20215047',
    name: 'Pham Van Dung',
    email: 'dung.pv215047@sis.hust.edu.vn',
    status: 'Withdrawn',
    since: '15 Oct 2026',
    avatarPrompt: 'young%20asian%20male%20university%20student%20portrait%20headshot%20neutral',
  },
]

interface ImportRow {
  row: number
  code: string
  result: 'Enrolled' | 'Skipped' | 'Rejected'
  reason: string
}

const importRows: ImportRow[] = [
  { row: 2, code: '20215120', result: 'Enrolled', reason: 'Existing account added to this class' },
  { row: 3, code: '20216101', result: 'Enrolled', reason: 'New account created and added to this class' },
  { row: 4, code: '20260001', result: 'Skipped', reason: 'Already enrolled in this class' },
  { row: 5, code: '—', result: 'Rejected', reason: 'Student code is missing' },
  { row: 6, code: '20217788', result: 'Rejected', reason: 'E-mail is outside the university domain' },
]

interface Material {
  icon: IconName
  title: string
  meta: string
  actions: { label: string; icon: IconName }[]
  tag?: string
}

const materialsByWeek: { title: string; items: Material[] }[] = [
  {
    title: 'Week 1 · Introduction',
    items: [
      {
        icon: 'file',
        title: 'Lecture week 1 — Course introduction',
        meta: 'PDF · 2.4 MB · 08/09/2026',
        actions: [
          { label: 'Open', icon: 'eye' },
          { label: 'Download', icon: 'download' },
        ],
      },
      {
        icon: 'external',
        title: 'Video lecture: History of software engineering',
        meta: 'External link · YouTube · 08/09/2026',
        actions: [{ label: 'Open', icon: 'external' }],
      },
    ],
  },
  {
    title: 'Week 2 · Software requirements',
    items: [
      {
        icon: 'file',
        title: 'Lecture week 2 — Requirements analysis',
        meta: 'PDF · 3.1 MB · 15/09/2026',
        actions: [{ label: 'Open', icon: 'eye' }],
        tag: 'View only',
      },
      {
        icon: 'book',
        title: 'Group assignment — Requirements specification',
        meta: 'DOCX · 180 KB · 15/09/2026',
        actions: [{ label: 'Download', icon: 'download' }],
      },
    ],
  },
]

function RosterTab() {
  return (
    <>
      <div className="stats">
        <div className="stat">
          <div className="ic green">
            <Icon name="users" />
          </div>
          <div>
            <div className="num">2</div>
            <div className="lbl">Active</div>
          </div>
        </div>
        <div className="stat">
          <div style={{ ...iconBox, background: 'var(--warn-bg)', color: 'var(--warn)' }}>
            <Icon name="users" />
          </div>
          <div>
            <div className="num">1</div>
            <div className="lbl">Suspended</div>
          </div>
        </div>
        <div className="stat">
          <div className="ic pink">
            <Icon name="users" />
          </div>
          <div>
            <div className="num">1</div>
            <div className="lbl">Withdrawn</div>
          </div>
        </div>
      </div>

      <div className="filters">
        <input placeholder="Search student code or name" />
        <select className="select-inline" defaultValue="All">
          <option>All</option>
          <option>Active</option>
          <option>Suspended</option>
          <option>Withdrawn</option>
        </select>
        <label className="chk">
          <input type="checkbox" defaultChecked /> Responsible lecturer may manage this roster
        </label>
        <button className="btn primary sm" style={{ marginLeft: 'auto' }}>
          <Icon name="upload" />
          Import from Excel
        </button>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Full name</th>
                <th>E-mail</th>
                <th>Status</th>
                <th>Since</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {roster.map((s) => (
                <tr key={s.code}>
                  <td className="num">{s.code}</td>
                  <td>
                    <div className="user-cell">
                      <div className="avatar">
                        <img
                          src={`https://coresg-normal.trae.ai/api/ide/v1/tool_text_to_image?prompt=${s.avatarPrompt}&image_size=square`}
                          alt=""
                        />
                      </div>
                      <span className="cell-title">{s.name}</span>
                    </div>
                  </td>
                  <td style={{ color: 'var(--text-muted)' }}>{s.email}</td>
                  <td>
                    <span
                      className={`badge ${
                        s.status === 'Active'
                          ? 'ok'
                          : s.status === 'Suspended'
                          ? 'warn'
                          : 'mute'
                      }`}
                    >
                      <span className="dot"></span>
                      {s.status}
                    </span>
                  </td>
                  <td style={{ color: 'var(--text-muted)' }}>{s.since}</td>
                  <td>
                    <div className="row-actions">
                      <button className="btn sm">History</button>
                      <button className="btn sm danger">Change status</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="pager">
          <span>Showing {roster.length} of {roster.length} students</span>
        </div>
      </div>

      {/* Import result */}
      <div className="import-card">
        <div className="import-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h3>Import result</h3>
            <span className="file">
              <Icon name="file" />
              roster-mixed.xlsx
            </span>
          </div>
          <button className="btn ghost sm">
            <Icon name="external" />
          </button>
        </div>

        <div className="stats" style={{ marginBottom: 0 }}>
          <div className="stat">
            <div style={{ ...iconBox, background: 'var(--ok-bg)', color: 'var(--ok)' }}>
              <Icon name="users" />
            </div>
            <div>
              <div className="num">2</div>
              <div className="lbl">Enrolled</div>
            </div>
          </div>
          <div className="stat">
            <div className="ic pink">
              <Icon name="plus" />
            </div>
            <div>
              <div className="num">1</div>
              <div className="lbl">Accounts created</div>
            </div>
          </div>
          <div className="stat">
            <div className="ic gray">
              <Icon name="eye" />
            </div>
            <div>
              <div className="num">1</div>
              <div className="lbl">Skipped</div>
            </div>
          </div>
          <div className="stat">
            <div style={{ ...iconBox, background: 'var(--danger-bg)', color: 'var(--danger)' }}>
              <Icon name="info" />
            </div>
            <div>
              <div className="num">2</div>
              <div className="lbl">Rejected</div>
            </div>
          </div>
        </div>

        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 12 }}>
          5 rows read from the file: 2 enrolled, 1 skipped, 2 rejected
        </p>

        <div className="progress-track">
          <div className="seg-enrolled" style={{ width: '40%' }}></div>
          <div className="seg-skipped" style={{ width: '20%' }}></div>
          <div className="seg-rejected" style={{ width: '40%' }}></div>
        </div>

        <div className="table-wrap" style={{ marginTop: 16 }}>
          <table>
            <thead>
              <tr>
                <th>Row</th>
                <th>Code</th>
                <th>Result</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {importRows.map((r) => (
                <tr key={r.row} style={r.result === 'Rejected' ? { background: 'var(--danger-bg)' } : undefined}>
                  <td className="num">{r.row}</td>
                  <td className="num">{r.code}</td>
                  <td>
                    <span
                      className={`badge ${
                        r.result === 'Enrolled'
                          ? 'ok'
                          : r.result === 'Skipped'
                          ? 'mute'
                          : 'danger'
                      }`}
                    >
                      <span className="dot"></span>
                      {r.result}
                    </span>
                  </td>
                  <td style={{ color: 'var(--text-muted)' }}>{r.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 14 }}>
          Rejected rows were not imported. Fix them in the file and import it again.
        </p>
      </div>
    </>
  )
}

const iconBox: React.CSSProperties = {
  width: 44,
  height: 44,
  borderRadius: 12,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flex: 'none',
}

function MaterialsTab() {
  return (
    <>
      <div className="page">
        <div>
          <h1>Class materials</h1>
          <p className="sub">Published learning materials, grouped by teaching week.</p>
        </div>
      </div>
      <div className="card">
        {materialsByWeek.map((week) => (
          <div key={week.title}>
            <div className="unit">{week.title}</div>
            {week.items.map((item, idx) => (
              <div className="item" key={`${week.title}-${idx}`}>
                <div className="ic">
                  <Icon name={item.icon} />
                </div>
                <div className="meta">
                  <div className="t">{item.title}</div>
                  <div className="s">{item.meta}</div>
                </div>
                <div className="actions">
                  {item.actions.map((a) => (
                    <button className="btn sm" key={a.label}>
                      <Icon name={a.icon} />
                      {a.label}
                    </button>
                  ))}
                  {item.tag && <span className="tag">{item.tag}</span>}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  )
}

export function ClassDetail() {
  const [tab, setTab] = useState<Tab>('roster')

  return (
    <Layout crumbs={['My classes', 'SE101-A', tab === 'roster' ? 'Roster' : 'Materials']}>
      <div className="banner">
        <div>
          <h1>SE101 Introduction to Software Engineering</h1>
          <div style={{ marginTop: 10 }}>
            <span className="badge ok">
              <span className="dot"></span>
              Active
            </span>
          </div>
          <p className="desc" style={{ marginTop: 10 }}>
            Class SE101-A · Term 2026-1 · Responsible lecturer: Lecturer One
          </p>
        </div>
        <div className="illus">
          <img
            src="https://coresg-normal.trae.ai/api/ide/v1/tool_text_to_image?prompt=flat%20illustration%20small%20group%20diverse%20students%20avatar%20stack%20classroom%20warm%20maroon%20cream%20minimal%20vector&image_size=landscape_4_3"
            alt=""
            style={{ maxWidth: 240, width: '100%' }}
          />
        </div>
      </div>

      <div className="ptabs">
        <button className={tab === 'roster' ? 'on' : ''} onClick={() => setTab('roster')}>
          Roster
        </button>
        <button className={tab === 'materials' ? 'on' : ''} onClick={() => setTab('materials')}>
          Materials
        </button>
      </div>

      {tab === 'roster' ? <RosterTab /> : <MaterialsTab />}
    </Layout>
  )
}
