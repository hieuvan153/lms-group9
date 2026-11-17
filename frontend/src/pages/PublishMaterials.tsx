import { useState } from 'react'
import { Layout, TopBar } from '../components/Layout'
import { Icon } from '../components/Icon'

type StatusType = 'ok' | 'warn' | 'mute'

interface MaterialRow {
  title: string
  sub: string
  version: string
  published: string
  status: { type: StatusType; label: string }
}

const rows: MaterialRow[] = [
  {
    title: 'Bài giảng tuần 1 — Giới thiệu',
    sub: 'PDF · 2.4 MB',
    version: 'v1.0',
    published: 'Tuần 1 · #1 · 08/09 07:00',
    status: { type: 'ok', label: 'Shown' },
  },
  {
    title: 'Bài giảng tuần 2 — Yêu cầu',
    sub: 'PDF · 3.1 MB',
    version: 'v1.1',
    published: 'Tuần 2 · #1 · 15/09 07:00',
    status: { type: 'warn', label: 'Scheduled' },
  },
  {
    title: 'Bài tập nhóm — Đặc tả',
    sub: 'DOCX · 180 KB',
    version: 'v1.0',
    published: '—',
    status: { type: 'mute', label: 'Chưa công bố' },
  },
]

export function PublishMaterials() {
  const [dialogOpen, setDialogOpen] = useState(false)

  return (
    <Layout
      topBar={
        <TopBar
          title="Công bố học liệu"
          defaultRole="Xem với vai trò: Giảng viên"
          roleOptions={[
            'Xem với vai trò: Giảng viên',
            'Xem với vai trò: Sinh viên',
            'Xem với vai trò: Quản trị',
          ]}
        />
      }
    >
      <div className="page">
        <div>
          <div className="crumb">Học liệu / Kỹ thuật Phần mềm</div>
          <h1>Công bố học liệu</h1>
          <p className="sub">Quản lý phiên bản và công bố học liệu vào lớp.</p>
        </div>
        <div className="page-actions">
          <button className="btn sm">
            <Icon name="upload" />
            Tải phiên bản
          </button>
        </div>
      </div>
      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Học liệu</th>
              <th>Phiên bản mới nhất</th>
              <th>Đang công bố</th>
              <th>Trạng thái</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.title}>
                <td>
                  <div className="celltitle">{row.title}</div>
                  <div className="cellsub">{row.sub}</div>
                </td>
                <td className="num">{row.version}</td>
                <td>{row.published}</td>
                <td>
                  <span className={`badge ${row.status.type}`}>
                    <span className="dot"></span>
                    {row.status.label}
                  </span>
                </td>
                <td className="rowactions">
                  <button className="btn sm">Lịch sử</button>
                  {row.status.label === 'Shown' ? (
                    <button className="btn sm danger">Ẩn</button>
                  ) : row.status.label === 'Chưa công bố' ? (
                    <button
                      className="btn sm primary"
                      onClick={() => setDialogOpen(true)}
                    >
                      Công bố
                    </button>
                  ) : (
                    <button className="btn sm">Hiện</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Publish dialog */}
      <div
        className={`overlay${dialogOpen ? ' on' : ''}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) setDialogOpen(false)
        }}
      >
        <div className="dialog">
          <h3>Công bố học liệu</h3>
          <p className="dsub">Chọn phiên bản và đặt lịch công bố vào lớp.</p>
          <label>Phiên bản</label>
          <select>
            <option>v1.0 — 10/09/2026</option>
          </select>
          <div className="row">
            <div>
              <label>Tuần / Chương</label>
              <select>
                <option>Tuần 2</option>
                <option>Tuần 3</option>
              </select>
            </div>
            <div>
              <label>Thứ tự</label>
              <input type="number" defaultValue={1} />
            </div>
          </div>
          <div className="row">
            <div>
              <label>Giờ phát hành</label>
              <input type="datetime-local" defaultValue="2026-09-15T07:00" />
            </div>
            <div>
              <label>Giờ kết thúc (không bắt buộc)</label>
              <input type="datetime-local" />
            </div>
          </div>
          <label className="chk">
            <input type="checkbox" defaultChecked /> Cho phép sinh viên tải xuống
          </label>
          <div className="hint">
            Bỏ chọn thì sinh viên chỉ xem được trong trình duyệt (nhãn "Chỉ xem").
          </div>
          <div className="actions">
            <button className="btn" onClick={() => setDialogOpen(false)}>
              Hủy
            </button>
            <button className="btn primary">Công bố</button>
          </div>
        </div>
      </div>
    </Layout>
  )
}
