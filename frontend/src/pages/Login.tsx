import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'

const ROLES = [
  { icon: 'shield' as const, text: 'Phân quyền theo vai trò: sinh viên, giảng viên, quản trị' },
  { icon: 'file' as const, text: 'Công bố và quản lý phiên bản học liệu theo từng lớp' },
  { icon: 'users' as const, text: 'Quản lý danh sách lớp và tài khoản bởi ban quản trị' },
]

export function Login() {
  return (
    <section className="auth">
      <div className="authcard">
        <aside className="authaside">
          <div className="logomark">
            <Icon name="cap" className="i lg" />
          </div>
          <div>
            <h2>Hệ thống Quản lý Học tập</h2>
            <p>Học liệu, danh sách lớp và kết quả — trong một không gian gọn gàng, dễ dùng.</p>
            <ul className="feat">
              {ROLES.map((r) => (
                <li key={r.text}>
                  <Icon name={r.icon} />
                  <span>{r.text}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="asidfoot">Nhóm 9 · Sprint 1</div>
        </aside>
        <div className="authform">
          <div className="inner">
            <h1>Đăng nhập</h1>
            <p className="sub">Dùng tài khoản nhà trường, hoặc tài khoản Admin / test nội bộ.</p>
            <Link className="btn primary block" to="/class-materials">
              <Icon name="cap" />
              Tiếp tục với Microsoft
            </Link>
            <div className="notice" style={{ marginTop: 14 }}>
              Đăng nhập không thành công. Vui lòng kiểm tra lại hoặc liên hệ quản trị viên.
              <div className="hint">
                Một thông báo trung lập cho mọi nguyên nhân (sai mật khẩu, tài khoản chưa có, bị khóa, sai tên miền).
              </div>
            </div>
            <div className="divider">hoặc</div>
            <label>Email</label>
            <input defaultValue="admin@lms.test" />
            <label>Mật khẩu</label>
            <input type="password" defaultValue="••••••••" />
            <Link className="btn block" style={{ marginTop: 14 }} to="/account-management">
              Đăng nhập
            </Link>
            <p className="hint">
              Không tự đăng ký. Tài khoản do Quản trị tạo hoặc sinh ra khi nhập danh sách lớp.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
