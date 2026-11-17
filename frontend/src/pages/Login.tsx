import { Link } from 'react-router-dom'

/**
 * Sign-in screen (BP7).
 * Two paths: Microsoft (students & lecturers) and local password (admins only).
 */
export function Login() {
  return (
    <section className="auth">
      <aside className="auth-aside">
        <div className="brand">
          <div className="logomark">L</div>
          <div className="brand-text">LMS</div>
        </div>
        <h2>Online Learning &amp; Assessment System</h2>
        <p className="tagline">
          One place for classes, rosters and assessments at the <b>university</b>.
        </p>
        <div className="auth-illus">
          <img
            src="https://coresg-normal.trae.ai/api/ide/v1/tool_text_to_image?prompt=flat%20illustration%20diverse%20university%20students%20studying%20together%20bookshelf%20laptop%20warm%20maroon%20color%20palette%20minimal%20vector%20style%20transparent%20background&image_size=landscape_4_3"
            alt="Students learning"
            style={{ maxWidth: 440, width: '100%' }}
          />
        </div>
        <p className="auth-foot">
          There is no self-registration. Accounts are created by an Admin or by a class
          roster import.
        </p>
      </aside>

      <div className="auth-form">
        <h1>Sign in</h1>
        <p className="sub">Students and lecturers use their university Microsoft account.</p>

        <Link className="ms-btn" to="/set-password">
          <span className="ms-logo" aria-hidden="true">
            <span></span>
            <span></span>
            <span></span>
            <span></span>
          </span>
          Sign in with Microsoft
        </Link>
        <p className="ms-note">Only accounts of the university domain are accepted.</p>

        <div className="auth-divider">Admins only</div>

        <div className="admin-card">
          <div className="admin-head">
            <h3>Admin sign-in</h3>
            <span className="tag">Local password</span>
          </div>
          <label>E-mail</label>
          <input defaultValue="admin@lms.example.edu.vn" />
          <label>Password</label>
          <input type="password" placeholder="Enter your password" />
          <Link className="signin-btn" to="/my-classes">
            Sign in
          </Link>
        </div>
      </div>
    </section>
  )
}
