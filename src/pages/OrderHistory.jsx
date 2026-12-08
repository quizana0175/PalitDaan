import React, { useState, useEffect } from 'react';
import '../css/OrderHistory.css';
import { fetchOrderHistory } from '../utils/orders';

export default function OrderHistory() {
    const [orders, setOrders] = useState([]);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        fetchOrderHistory()
            .then(setOrders)
            .catch((err) => setError(err.message));
    }, []);

    const formatFoodNames = (orderItems) => {
        if (!orderItems || orderItems.length === 0) return '';
        if (orderItems.length === 1) return orderItems[0].food.name;
        
        // Show first item + count of other items
        return `${orderItems[0].food.name} + ${orderItems.length - 1} other${orderItems.length > 2 ? 's' : ''}`;
    };

    return (
        <div className="oh-container">
            <div className="oh-header">
                <h1>Mga Pinalit</h1>
                <p>Tan-awa ang imo mga nakompleto nga order.</p>
            </div>

            {error && <p className="oh-error" role="alert">{error}</p>}

            {orders.length === 0 ? (
                <div className="oh-empty-state">
                    <p>Walay nakompleto nga order nga nakita. Kung magbayad ka para sa imo mga pending order, ipakita ini dinhi!</p>
                </div>
            ) : (
                <div className="oh-table-wrapper">
                    <table className="oh-table">
                        <thead>
                            <tr>
                                <th>Order ID</th>
                                <th>Food Item</th>
                                <th>Date</th>
                                <th>Amount</th>
                                <th>Status</th>
                                <th style={{ textAlign: 'center' }}>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {orders.map((order) => (
                                <tr key={order.id}>
                                    <td className="oh-order-id-col">{order.id}</td>
                                    <td>{formatFoodNames(order.items)}</td>
                                    <td>{order.date.split(' ')[0]}</td> {/* Date part rani */}
                                    <td className="oh-amount-col">₱{order.total.toFixed(2)}</td>
                                    <td>
                                        <span className={`oh-status-badge status-${(order.status || 'Completed').toLowerCase().replace(/\s+/g, '-')}`}>
                                            {order.status || 'Completed'}
                                        </span>
                                    </td>
                                    <td style={{ textAlign: 'center' }}>
                                        <button className="oh-view-btn" onClick={() => setSelectedOrder(order)}>
                                            Tan-awa ang Resibo
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Receipt Modal Overlay */}
            {selectedOrder && (
                <div className="oh-modal-overlay" onClick={() => setSelectedOrder(null)}>
                    <div className="oh-modal-card" onClick={(e) => e.stopPropagation()}>
                        <div className="oh-modal-header">
                            <h2>Resibo</h2>
                            <button className="oh-modal-close" onClick={() => setSelectedOrder(null)}>×</button>
                        </div>

                        <div className="oh-receipt-body">
                            <div className="receipt-header-details">
                                <p><strong>Order ID:</strong> {selectedOrder.id}</p>
                                <p><strong>Date & Time:</strong> {selectedOrder.date}</p>
                                <p><strong>Status:</strong> <span className="receipt-paid-tag">{selectedOrder.status || 'Completed'}</span></p>
                            </div>

                            <div className="receipt-divider"></div>

                            <div className="receipt-items-list">
                                <h3>Piniling mga Pagkaon</h3>
                                {selectedOrder.items.map((item, idx) => (
                                    <div key={idx} className="receipt-item-row">
                                        <div className="receipt-item-left">
                                            <span className="receipt-item-qty">{item.quantity}x</span>
                                            <span className="receipt-item-name">{item.food.name}</span>
                                            {item.allergens.length > 0 && (
                                                <span className="receipt-item-allergens">({item.allergens.join(', ')})</span>
                                            )}
                                        </div>
                                        <span className="receipt-item-price">₱{(item.food.price * item.quantity).toFixed(2)}</span>
                                    </div>
                                ))}
                            </div>

                            {selectedOrder.items.some(item => item.comment) && (
                                <>
                                    <div className="receipt-divider"></div>
                                    <div className="receipt-notes-section">
                                        <h3>Mga Hangyu</h3>
                                        <ul>
                                            {selectedOrder.items.filter(item => item.comment).map((item, idx) => (
                                                <li key={idx}>
                                                    <strong>{item.food.name}:</strong> "{item.comment}"
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                </>
                            )}

                            <div className="receipt-divider"></div>

                            <div className="receipt-total-row">
                                <span>Tanang binayran:</span>
                                <span>₱{selectedOrder.total.toFixed(2)}</span>
                            </div>

                            <div className="receipt-footer-stamp">
                                <div className="stamp-border">
                                    <span>PALIT DAAN</span>
                                    <span>Nasuta ang Transaksyon</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
