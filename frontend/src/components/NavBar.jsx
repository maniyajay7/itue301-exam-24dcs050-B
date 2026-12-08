import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { token, customer, role, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/', { replace: true });
  }

  function navClass(path) {
    return location.pathname === path ? 'nav-link active' : 'nav-link';
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link className="brand-link" to={token ? (role === 'agent' ? '/agent' : '/my-parcels') : '/'}>
          <span className="brand-badge" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.3">
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
              <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
              <line x1="12" y1="22.08" x2="12" y2="12" />
            </svg>
          </span>
          <span>SwiftParcel</span>
        </Link>

        <nav className="nav-links" aria-label="Primary Navigation">
          {!token && (
            <Link className={navClass('/')} to="/">
              Sign In
            </Link>
          )}
          {token && role === 'customer' && (
            <>
              <Link className={navClass('/book')} to="/book">
                Book Parcel
              </Link>
              <Link className={navClass('/my-parcels')} to="/my-parcels">
                My Parcels
              </Link>
            </>
          )}
          {token && role === 'agent' && (
            <Link className={navClass('/agent')} to="/agent">
              Agent Panel
            </Link>
          )}
        </nav>

        {token && (
          <div className="nav-user">
            <span className="user-pill">
              {customer?.name || 'User'}
              <span className="role-chip">{role}</span>
            </span>
            <button type="button" className="btn btn-nav-logout" onClick={handleLogout}>
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
