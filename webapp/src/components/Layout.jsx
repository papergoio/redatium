import { Link, useLocation ,useNavigate} from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ThemeToggle from './ui/ThemeToggle';
import BlockchainNoticeBanner from './ui/BlockchainNoticeBanner';
import { useAuth } from '../contexts/AuthContext';
import './Layout.css';

function Layout({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { disconnect } = useAuth();
  const { t } = useTranslation();

  const isActive = (path) => location.pathname === path;

  const handleLogout = () => {
    disconnect();
    navigate('/connect');
  };

  return (
    <div className="layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="logo">
          <div className="logo-icon">R</div>
          <span className="logo-text">Redatium</span>
        </div>

        <nav className="nav">
          <Link
            to="/"
            className={`nav-item ${isActive('/') ? 'active' : ''}`}
          >
            {t('nav.dashboard')}
          </Link>
          <Link
            to="/browse"
            className={`nav-item ${isActive('/browse') ? 'active' : ''}`}
          >
            {t('nav.browseUsers')}
          </Link>
          <Link
            to="/requests"
            className={`nav-item ${isActive('/requests') ? 'active' : ''}`}
          >
            {t('nav.requests')}
          </Link>
          <Link
            to="/channel"
            className={`nav-item ${isActive('/channel') ? 'active' : ''}`}
          >
            Payment Channel
          </Link>
        </nav>

        <div className="sidebar-footer">
          <ThemeToggle />
          <button className="logout-btn" onClick={handleLogout}>{t('nav.logout')}</button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        {/* Blockchain Notice Banner */}
        <BlockchainNoticeBanner />
        {children}
      </main>
    </div>
  );
}

export default Layout;
