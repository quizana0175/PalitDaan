import { Navigate, Routes, Route } from 'react-router-dom';
import MenuPage from '../pages/MenuPage';
import SpecialInstructions from '../pages/SpecialInstructions';
import ProfileSettings from '../pages/ProfileSettings';
import Dashboard from '../pages/Dashboard';
import Cart from '../pages/Cart';
import PendingOrders from '../pages/PendingOrders';
import OrderHistory from '../pages/OrderHistory';
import AdminPage from '../pages/AdminPage';
import { getCurrentUser } from '../utils/auth';

function AdminOnly() {
    const user = getCurrentUser();
    return user?.role === 'admin' ? <AdminPage /> : <Navigate to="/login" replace />;
}

export default function MainContent() {
    return (
        <div style={{
            backgroundColor: 'var(--pd-ivory)',
            flex: 1,
            padding: '32px 40px',
            minHeight: 'calc(100vh - 74px)',
            boxSizing: 'border-box'
        }}>
            <Routes> {/* <Route path='/' element={<Navigate to='/dashboard' replace />} /> */}
                <Route path='/orders' element={<OrderHistory />} />
                <Route path='/special-instructions' element={<SpecialInstructions />} />
                <Route path='/menu' element={<MenuPage />} />
                <Route path='/profile' element={<ProfileSettings />} />
                <Route path='/dashboard' element={<Dashboard />} />
                <Route path='/cart' element={<Cart />} />
                <Route path='/pendingorders' element={<PendingOrders />} />
                <Route path='/orderhistory' element={<OrderHistory />} />
                <Route path='/profilesettings' element={<ProfileSettings />} />
                <Route path='/admin' element={<AdminOnly />} />
                <Route path='/logout' element={<div style={{ padding: '20px' }}><h2>Logged Out</h2><p>You have been successfully logged out.</p></div>} />
            </Routes>
        </div>
    );
}