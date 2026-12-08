import { useEffect, useState } from 'react';
import { addMenuItem, fetchMenuItems, restockMenuItem } from '../utils/menu';
import { ORDER_STATUSES, fetchAllOrders, updateOrderStatus } from '../utils/orders';
import '../css/AdminPage.css';

export default function AdminPage() {
  const [orders, setOrders] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [restockAmounts, setRestockAmounts] = useState({});
  const [newItem, setNewItem] = useState({
    name: '',
    description: '',
    price: '',
    stock: '',
    image: '',
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function showError(text) {
    setError(text);
    setMessage('');
  }

  function showMessage(text) {
    setError('');
    setMessage(text);
  }

  useEffect(() => {
    Promise.all([fetchAllOrders(), fetchMenuItems()])
      .then(([loadedOrders, loadedItems]) => {
        setOrders(loadedOrders);
        setMenuItems(loadedItems);
      })
      .catch((err) => showError(err.message));
  }, []);

  async function handleStatusChange(target, status) {
    const result = await updateOrderStatus(target, status);
    if (!result.success) {
      showError(result.message);
      return;
    }

    setOrders((current) => current.map((order) => (order.id === target.id ? result.order : order)));
    showMessage(`Order ${target.id} updated to ${status}.`);
  }

  async function handleRestock(itemId) {
    const amount = Number.parseInt(restockAmounts[itemId], 10);
    if (!Number.isInteger(amount) || amount <= 0) {
      showError('Enter a restock quantity greater than zero.');
      return;
    }

    try {
      const updated = await restockMenuItem(itemId, amount);
      setMenuItems((current) => current.map((item) => (item.id === itemId ? updated : item)));
      setRestockAmounts({ ...restockAmounts, [itemId]: '' });
      showMessage('Inventory restocked.');
    } catch (err) {
      showError(err.message);
    }
  }

  function handleNewItemChange(event) {
    setNewItem({ ...newItem, [event.target.name]: event.target.value });
  }

  async function handleAddItem(event) {
    event.preventDefault();
    const price = Number(newItem.price);
    const stock = Number(newItem.stock);

    if (!newItem.name.trim() || !newItem.description.trim()
      || !Number.isFinite(price) || price < 0
      || !Number.isInteger(stock) || stock < 0) {
      showError('Enter a name, description, valid price, and whole-number starting stock.');
      return;
    }

    try {
      const item = await addMenuItem({
        name: newItem.name.trim(),
        description: newItem.description.trim(),
        price,
        stock,
        image: newItem.image.trim(),
      });
      setMenuItems((current) => [...current, item]);
      setNewItem({ name: '', description: '', price: '', stock: '', image: '' });
      showMessage(`${item.name} was added to the menu.`);
    } catch (err) {
      showError(err.message);
    }
  }

  return (
    <div className="admin-page">
      <header className="admin-header">
        <p className="admin-eyebrow">Palit Daan operations</p>
        <h1>Admin Panel</h1>
        <p>Manage order progress and keep the customer menu and stock up to date.</p>
      </header>

      {(error || message) && (
        <p className={`admin-notice ${error ? 'admin-notice-error' : ''}`} role="status">
          {error || message}
        </p>
      )}

      <section className="admin-section">
        <div className="admin-section-heading">
          <div>
            <h2>Order Management</h2>
            <p>Update order status as orders move through preparation and pickup.</p>
          </div>
          <span className="admin-count">{orders.length} orders</span>
        </div>

        {orders.length === 0 ? (
          <p className="admin-empty">There are no orders to manage yet.</p>
        ) : (
          <div className="admin-table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong>{order.id}</strong>
                      <small>{order.date}</small>
                    </td>
                    <td>{order.customerName || 'Customer'}</td>
                    <td>{(order.items || []).map((item) => `${item.quantity}× ${item.food.name}`).join(', ')}</td>
                    <td>₱{Number(order.total || 0).toFixed(2)}</td>
                    <td>
                      <select
                        aria-label={`Status for order ${order.id}`}
                        value={ORDER_STATUSES.includes(order.status) ? order.status : 'Pending Payment'}
                        onChange={(event) => handleStatusChange(order, event.target.value)}
                      >
                        {ORDER_STATUSES.map((status) => (
                          <option key={status} value={status}>{status}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-section">
        <div className="admin-section-heading">
          <div>
            <h2>Menu &amp; Inventory</h2>
            <p>Restock items here. Stock is deducted when a customer places an order.</p>
          </div>
          <span className="admin-count">{menuItems.length} menu items</span>
        </div>

        <div className="admin-inventory-list">
          {menuItems.map((item) => (
            <div className="admin-inventory-row" key={item.id}>
              <div>
                <strong>{item.name}</strong>
                <span>₱{Number(item.price).toFixed(2)} · {item.stock} in stock</span>
              </div>
              <div className="admin-restock-controls">
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={restockAmounts[item.id] || ''}
                  onChange={(event) => setRestockAmounts({
                    ...restockAmounts,
                    [item.id]: event.target.value,
                  })}
                  aria-label={`Restock amount for ${item.name}`}
                  placeholder="Qty"
                />
                <button type="button" onClick={() => handleRestock(item.id)}>Restock</button>
              </div>
            </div>
          ))}
        </div>

        <form className="admin-add-form" onSubmit={handleAddItem}>
          <h3>Add a Menu Item</h3>
          <div className="admin-add-fields">
            <label>
              Item name
              <input name="name" value={newItem.name} onChange={handleNewItemChange} required />
            </label>
            <label>
              Price (₱)
              <input name="price" type="number" min="0" step="0.01" value={newItem.price} onChange={handleNewItemChange} required />
            </label>
            <label>
              Starting stock
              <input name="stock" type="number" min="0" step="1" value={newItem.stock} onChange={handleNewItemChange} required />
            </label>
            <label className="admin-field-wide">
              Description
              <input name="description" value={newItem.description} onChange={handleNewItemChange} required />
            </label>
            <label className="admin-field-wide">
              Image URL <span>(optional)</span>
              <input name="image" type="url" value={newItem.image} onChange={handleNewItemChange} />
            </label>
          </div>
          <button type="submit" className="admin-add-button">Add Item</button>
        </form>
      </section>
    </div>
  );
}
