import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'

/**
 * Force password change screen — shown once on first (temp-password) sign-in.
 * No navigation to other pages is possible until the new password is saved.
 */
export function SetPassword() {
  return (
    <div className="setpw-wrap">
      <div className="setpw-card">
        <div className="setpw-illus">
          <Icon name="shield" className="i lg" />
        </div>
        <h1>Set a new password</h1>
        <p className="desc">Your password is temporary. Set a new one before you continue.</p>

        <label>New password</label>
        <input type="password" placeholder="At least 10 characters" />

        <div className="strength">
          <div className="bar"></div>
          <div className="bar"></div>
          <div className="bar"></div>
          <div className="bar"></div>
        </div>
        <p className="strength-note">Password strength appears as you type</p>

        <ul className="req-list">
          <li>
            <span className="circ"></span>
            At least 10 characters
          </li>
          <li>
            <span className="circ"></span>
            Different from the temporary password
          </li>
          <li>
            <span className="circ"></span>
            Both entries match
          </li>
        </ul>

        <label>Confirm new password</label>
        <input type="password" placeholder="Re-enter new password" />

        <Link className="btn primary block" style={{ marginTop: 22 }} to="/my-classes">
          Save and continue
        </Link>

        <div className="info-box">
          <Icon name="info" />
          <span>No menu and no other page opens until the new password is saved.</span>
        </div>
      </div>
    </div>
  )
}
