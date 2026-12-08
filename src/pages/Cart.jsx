import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import '../css/Cart.css';
import { placeOrder } from '../utils/orders';

export default function Cart() {
    const navigate = useNavigate();
    const [cartItems, setCartItems] = useState([]);
    const [orderError, setOrderError] = useState('');

    useEffect(() => {
        const items = JSON.parse(localStorage.getItem('cart') || '[]');
        setCartItems(items);
    }, []);

    const updateQuantity = (id, change) => {
        const updated = cartItems.map(item => {
            if (item.id === id) {
                const newQty = item.quantity + change;
                return { ...item, quantity: newQty > 0 ? newQty : 1 };
            }
            return item;
        });
        setCartItems(updated);
        localStorage.setItem('cart', JSON.stringify(updated));
    };

    const removeItem = (id) => {
        const updated = cartItems.filter(item => item.id !== id);
        setCartItems(updated);
        localStorage.setItem('cart', JSON.stringify(updated));
    };

    const calculateTotal = () => {
        return cartItems.reduce((sum, item) => sum + (item.food.price * item.quantity), 0);
    };

    const handlePlaceOrder = async () => {
        if (cartItems.length === 0) return;

        const result = await placeOrder(cartItems);
        if (!result.success) {
            setOrderError(result.message);
            return;
        }

        // Clear cart
        localStorage.removeItem('cart');
        setCartItems([]);

        // Redirect to pending orders
        navigate('/pendingorders');
    };

    return (
        <div className="cart-page-container">
            <h1 className="cart-title">Your Shopping Cart 🛒</h1>

            {cartItems.length === 0 ? (
                <div className="empty-cart-state">
                    <p>Your cart is empty. Let's get some delicious food!</p>
                    <button className="back-menu-btn" onClick={() => navigate('/menu')}>
                        Go to Menu 🍔
                    </button>
                </div>
            ) : (
                <div className="cart-layout">
                    {/* Items List */}
                    <div className="cart-items-list">
                        {cartItems.map((item) => (
                            <div key={item.id} className="cart-item-card">
                                <img src={item.food.image} alt={item.food.name} className="cart-item-img" />
                                <div className="cart-item-details">
                                    <h3>{item.food.name}</h3>
                                    <p className="cart-item-desc">{item.food.description}</p>
                                    
                                    {item.allergens.length > 0 && (
                                        <div className="cart-item-allergens">
                                            <strong>Allergens:</strong> {item.allergens.join(', ')}
                                        </div>
                                    )}
                                    
                                    {item.comment && (
                                        <div className="cart-item-comment">
                                            <strong>Notes:</strong> "{item.comment}"
                                        </div>
                                    )}

                                    <div className="cart-item-controls">
                                        <span className="cart-item-price">₱{item.food.price.toFixed(2)}</span>
                                        <div className="qty-controls">
                                            <button onClick={() => updateQuantity(item.id, -1)}>-</button>
                                            <span>{item.quantity}</span>
                                            <button onClick={() => updateQuantity(item.id, 1)}>+</button>
                                        </div>
                                        <button className="remove-item-btn" onClick={() => removeItem(item.id)}>
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Summary Sidebar */}
                    <div className="cart-summary-sidebar">
                        <div className="summary-card">
                            <h2>Summary</h2>
                            <div className="summary-row">
                                <span>Items Subtotal:</span>
                                <span>₱{calculateTotal().toFixed(2)}</span>
                            </div>
                            <div className="summary-row total-row">
                                <span>Total:</span>
                                <span>₱{calculateTotal().toFixed(2)}</span>
                            </div>
                            <button className="place-order-submit-btn" onClick={handlePlaceOrder}>
                                Place Order (₱{calculateTotal().toFixed(2)})
                            </button>
                            <button className="continue-shopping-btn" onClick={() => navigate('/menu')}>
                                Add More Items
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {orderError && <p role="alert" className="cart-order-error">{orderError}</p>}
        </div>
    );
}
