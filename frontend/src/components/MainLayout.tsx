import { useState } from 'react';
import { Button, Offcanvas } from 'react-bootstrap';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { SafeUser } from '../types/api';
import { getInitials } from '../utils/format';
import {
  BrandMark,
  ChartIcon,
  LogoutIcon,
  MenuIcon,
  PlusIcon,
  ShieldIcon,
  TicketIcon,
} from './Icons';
import { RoleBadge } from './StatusBadges';

function SidebarContent({
  user,
  homePath,
  onNavigate,
  onLogout,
  showBrand = true,
}: {
  user: SafeUser | null;
  homePath: string;
  onNavigate?: () => void;
  onLogout: () => void;
  showBrand?: boolean;
}) {
  return (
    <>
      {showBrand && (
        <Link to={homePath} className="sidebar-brand" onClick={onNavigate}>
          <BrandMark />
          <span>IT Helpdesk</span>
        </Link>
      )}

      <nav className="flex-grow-1 overflow-auto p-3" aria-label="Main navigation">
        <div className="sidebar-section-label">Workspace</div>
        <div className="d-flex flex-column gap-1 mb-4">
          <NavLink
            to="/dashboard"
            onClick={onNavigate}
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
          >
            <TicketIcon />
            <span>My Tickets</span>
          </NavLink>
          <NavLink
            to="/tickets/new"
            onClick={onNavigate}
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
          >
            <PlusIcon />
            <span>New Ticket</span>
          </NavLink>
        </div>

        {user?.role === 'ADMIN' && (
          <>
            <div className="sidebar-section-label">Administration</div>
            <div className="d-flex flex-column gap-1">
              <NavLink
                to="/admin"
                onClick={onNavigate}
                className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
              >
                <ShieldIcon />
                <span>Admin Board</span>
              </NavLink>
              <NavLink
                to="/analytics"
                onClick={onNavigate}
                className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
              >
                <ChartIcon />
                <span>Analytics</span>
              </NavLink>
            </div>
          </>
        )}
      </nav>

      {user && (
        <div className="sidebar-user">
          <div className="d-flex align-items-center gap-2 mb-3">
            <span className="avatar-initials">{getInitials(user.fullName)}</span>
            <div className="min-w-0 flex-grow-1">
              <div className="small fw-semibold text-body-emphasis text-truncate">
                {user.fullName}
              </div>
              <div className="d-flex align-items-center gap-1 mt-1">
                <RoleBadge role={user.role} />
              </div>
            </div>
          </div>
          <Button
            variant="outline-secondary"
            size="sm"
            className="w-100 d-flex align-items-center justify-content-center gap-2"
            onClick={onLogout}
          >
            <LogoutIcon size={15} />
            <span>Sign Out</span>
          </Button>
        </div>
      )}
    </>
  );
}

export function MainLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const homePath = user?.role === 'ADMIN' ? '/admin' : '/dashboard';

  function handleLogout(): void {
    setMobileNavOpen(false);
    logout();
    navigate('/login');
  }

  return (
    <div className="app-shell">
      <header className="app-mobile-bar d-lg-none">
        <div className="d-flex align-items-center gap-2">
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center justify-content-center p-2"
            aria-label="Open navigation"
            onClick={() => setMobileNavOpen(true)}
          >
            <MenuIcon />
          </Button>
          <Link
            to={homePath}
            className="d-flex align-items-center gap-2 text-decoration-none text-body-emphasis fw-semibold"
          >
            <BrandMark size={20} />
            <span>IT Helpdesk</span>
          </Link>
        </div>
        <Link
          to="/tickets/new"
          className="btn btn-primary btn-sm d-inline-flex align-items-center gap-1"
        >
          <PlusIcon size={14} />
          <span>New</span>
        </Link>
      </header>

      <aside className="app-sidebar d-none d-lg-flex flex-column">
        <SidebarContent user={user} homePath={homePath} onLogout={handleLogout} />
      </aside>

      <Offcanvas
        show={mobileNavOpen}
        onHide={() => setMobileNavOpen(false)}
        placement="start"
        className="app-offcanvas d-lg-none"
      >
        <Offcanvas.Header closeButton className="border-bottom">
          <Offcanvas.Title className="d-flex align-items-center gap-2 fs-6 fw-semibold text-body-emphasis">
            <BrandMark size={20} />
            <span>IT Helpdesk</span>
          </Offcanvas.Title>
        </Offcanvas.Header>
        <Offcanvas.Body className="p-0 d-flex flex-column">
          <SidebarContent
            user={user}
            homePath={homePath}
            showBrand={false}
            onNavigate={() => setMobileNavOpen(false)}
            onLogout={handleLogout}
          />
        </Offcanvas.Body>
      </Offcanvas>

      <main className="app-main">
        <div className="app-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
