import { Layout, TopBar } from '../components/Layout'
import { Icon, type IconName } from '../components/Icon'

interface Material {
  icon: IconName
  title: string
  meta: string
  actions: { label: string; icon: IconName }[]
  tag?: string
}

interface Week {
  title: string
  items: Material[]
}

const weeks: Week[] = [
  {
    title: 'Tuần 1 · Giới thiệu',
    items: [
      {
        icon: 'file',
        title: 'Bài giảng tuần 1 — Giới thiệu môn học',
        meta: 'PDF · 2.4 MB · 08/09/2026',
        actions: [
          { label: 'Mở', icon: 'eye' },
          { label: 'Tải', icon: 'download' },
        ],
      },
      {
        icon: 'external',
        title: 'Video bài giảng: Lịch sử phát triển phần mềm',
        meta: 'Link ngoài · YouTube · 08/09/2026',
        actions: [{ label: 'Mở', icon: 'external' }],
      },
    ],
  },
  {
    title: 'Tuần 2 · Yêu cầu phần mềm',
    items: [
      {
        icon: 'file',
        title: 'Bài giảng tuần 2 — Phân tích yêu cầu',
        meta: 'PDF · 3.1 MB · 15/09/2026',
        actions: [{ label: 'Mở', icon: 'eye' }],
        tag: 'Chỉ xem',
      },
      {
        icon: 'book',
        title: 'Bài tập nhóm — Đặc tả yêu cầu',
        meta: 'DOCX · 180 KB · 15/09/2026',
        actions: [{ label: 'Tải', icon: 'download' }],
      },
    ],
  },
]

export function ClassMaterials() {
  return (
    <Layout
      topBar={
        <TopBar
          title="Học liệu của lớp"
          defaultRole="Xem với vai trò: Sinh viên"
          roleOptions={[
            'Xem với vai trò: Sinh viên',
            'Xem với vai trò: Giảng viên',
            'Xem với vai trò: Quản trị',
          ]}
        />
      }
    >
      <div className="page">
        <div>
          <div className="crumb">Lớp của tôi / Kỹ thuật Phần mềm</div>
          <h1>
            Kỹ thuật Phần mềm{' '}
            <span className="badge ok" style={{ verticalAlign: 'middle' }}>
              <span className="dot"></span>
              Đang mở
            </span>
          </h1>
          <p className="sub">Học liệu đã công bố, nhóm theo tuần giảng dạy.</p>
        </div>
      </div>
      <div className="card">
        {weeks.map((week) => (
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
    </Layout>
  )
}
