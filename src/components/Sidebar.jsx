import { Link, useLocation } from 'react-router-dom';
import { getCurrentUser } from '../utils/auth';
import '../css/Sidebar.css';

export default function Sidebar() {
    const location = useLocation();
    const user = getCurrentUser();

    const customerMenuItems = [
        { label: 'Dashboard', path: '/dashboard' },
        { label: 'Pending Orders', path: '/pendingorders' },
        { label: 'Order History', path: '/orderhistory' },
        { label: 'Profile Settings', path: '/profilesettings' }
    ];
    const adminMenuItems = [
        { label: 'Admin Panel', path: '/admin' },
        { label: 'Profile Settings', path: '/profilesettings' }
    ];
    const menuItems = user?.role === 'admin' ? adminMenuItems : customerMenuItems;

    return (
        <nav className="sidebar" aria-label="Main">
            <p className="sidebar-heading">{user?.role === 'admin' ? 'Administration' : 'Your canteen'}</p>
            <div className="sidebar-links">
                {menuItems.map((item) => {
                    const isActive = location.pathname === item.path;
                    return (
                        <Link
                            key={item.path}
                            to={item.path}
                            className={`sidebar-link${isActive ? ' active' : ''}`}
                            aria-current={isActive ? 'page' : undefined}
                        >
                            {item.label}
                        </Link>
                    );
                })}
            </div>
            {user?.fullName && (
                <p className="sidebar-user">
                    Signed in as<br />
                    <strong>{user.fullName}</strong>
                </p>
            )}
        </nav>
    );
}
