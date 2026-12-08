import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import FoodCard from '../components/FoodCard';
import { fetchMenuItems } from '../utils/menu';
import { fetchOrderHistory, fetchPendingOrders } from '../utils/orders';
import '../css/MenuPage.css';
import '../css/Dashboard.css';

const MAX_PREVIOUS_ITEMS = 4;

// Unique menu items from past orders, most recent first, using current menu
// data (price, stock, image). Items no longer on the menu are skipped.
function previousPurchases(orders, menuItems) {
    const menuById = new Map(menuItems.map((item) => [String(item.id), item]));
    const sorted = [...orders].sort((a, b) =>
        new Date(b.createdAt || b.date).getTime() - new Date(a.createdAt || a.date).getTime());

    const seen = new Set();
    const result = [];
    sorted.forEach((order) => {
        (order.items || []).forEach((item) => {
            const id = String(item.food?.id ?? '');
            const current = menuById.get(id);
            if (current && !seen.has(id)) {
                seen.add(id);
                result.push({ ...current, lastOrdered: order.date });
            }
        });
    });
    return result.slice(0, MAX_PREVIOUS_ITEMS);
}

export default function Dashboard() {
    const navigate = useNavigate();
    const [menuItems, setMenuItems] = useState([]);
    const [previous, setPrevious] = useState([]);
    const [cartCount, setCartCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const cart = JSON.parse(localStorage.getItem('cart') || '[]');
        setCartCount(cart.reduce((total, item) => total + item.quantity, 0));

        let cancelled = false;
        async function load() {
            try {
                const items = await fetchMenuItems();
                if (cancelled) return;
                setMenuItems(items);

                // Previous purchases are a bonus: don't block the menu if they fail.
                const [pending, history] = await Promise.all([
                    fetchPendingOrders().catch(() => []),
                    fetchOrderHistory().catch(() => []),
                ]);
                if (!cancelled) {
                    setPrevious(previousPurchases([...pending, ...history], items));
                }
            } catch (err) {
                if (!cancelled) setError(err.message);
            } finally {
                if (!cancelled) setLoading(false);
            }
        }
        void load();
        return () => { cancelled = true; };
    }, []);

    const handleAddToCart = (food) => {
        navigate('/special-instructions', { state: { food, returnTo: '/dashboard' } });
    };

    const renderCard = (food) => (
        <FoodCard
            key={food.id}
            name={food.name}
            image={food.image}
            description={food.description}
            price={food.price}
            stock={food.stock}
            onAddToCart={() => handleAddToCart(food)}
        />
    );

    return (
        <div className="dashboard-container">
            {/* Hero Section */}
            <div className="dashboard-hero">
                <div className="hero-content">
                    <h1>Unsa imo ganahan paliton karon?</h1>
                    <p>Discover delicious local favorites delivered straight to your table.</p>
                </div>
                <button className="hero-btn hero-cart-btn" onClick={() => navigate('/cart')}>
                    🛒 View Cart{cartCount > 0 ? ` (${cartCount})` : ''}
                </button>
            </div>

            {error && <p className="dashboard-error" role="alert">{error}</p>}

            {/* Previous purchases */}
            {previous.length > 0 && (
                <section className="dashboard-section" aria-labelledby="buy-again-heading">
                    <div className="section-header">
                        <h2 id="buy-again-heading">Palit ka ani ug balik?</h2>
                        <button className="text-btn" onClick={() => navigate('/orderhistory')}>
                            Order History
                        </button>
                    </div>
                    <div className="food-grid">
                        {previous.map(renderCard)}
                    </div>
                </section>
            )}

            {/* Full menu */}
            <section className="dashboard-section" aria-labelledby="menu-heading">
                <div className="section-header">
                    <h2 id="menu-heading">Mga Pagkaon</h2>
                    <span className="section-count">{menuItems.length} items</span>
                </div>
                {loading ? (
                    <p className="dashboard-empty">Loading menu…</p>
                ) : menuItems.length === 0 ? (
                    <p className="dashboard-empty">No menu items yet.</p>
                ) : (
                    <div className="food-grid">
                        {menuItems.map(renderCard)}
                    </div>
                )}
            </section>
        </div>
    );
}
