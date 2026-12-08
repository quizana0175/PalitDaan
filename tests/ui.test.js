// UI tests (offline mode): sign-up password rules, dashboard menu and
// "Palit ka ani ug balik?", the Logout button in the top bar, and the
// admin page tabs and order refresh.
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import SignUp from '../src/pages/Signup';
import Dashboard from '../src/pages/Dashboard';
import Navbar from '../src/components/Navbar';
import AdminPage from '../src/pages/AdminPage';
import { placeOrder } from '../src/utils/orders';
import { saveMenuItems } from '../src/utils/menu';
import { getCurrentUser } from '../src/utils/auth';

const menu = [
  { id: 1, name: 'Burger', price: 85, stock: 3, description: 'Beef', image: 'b.jpg' },
  { id: 2, name: 'Shake', price: 65, stock: 0, description: 'Mango', image: 's.jpg' },
  { id: 3, name: 'Sisig', price: 130, stock: 5, description: 'Pork', image: 'p.jpg' },
];

function renderAt(path, element, extraRoutes = null) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={path} element={element} />
        <Route path="/login" element={<p>Login page</p>} />
        {extraRoutes}
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  localStorage.clear();
});

describe('sign-up password rules', () => {
  function fill(name, value) {
    fireEvent.change(document.querySelector(`input[name="${name}"]`), { target: { value } });
  }

  test('shows each rule and enables Sign up only when all pass and passwords match', () => {
    renderAt('/signup', <SignUp />);
    const button = screen.getByRole('button', { name: 'Sign up' });
    expect(button).toBeDisabled();

    fill('idNumber', '21-0001');
    fill('password', 'secret');
    expect(screen.getByText(/An uppercase letter/)).toHaveTextContent('○');
    expect(screen.getByText(/A lowercase letter/)).toHaveTextContent('✓');
    expect(button).toBeDisabled();

    fill('password', 'Secret#123');
    expect(screen.getByText(/An uppercase letter/)).toHaveTextContent('✓');
    expect(screen.getByText(/A symbol/)).toHaveTextContent('✓');

    fill('confirmPassword', 'Secret#12');
    expect(screen.getByText('✗ Passwords do not match')).toBeInTheDocument();
    expect(button).toBeDisabled();

    fill('confirmPassword', 'Secret#123');
    expect(screen.getByText('✓ Passwords match')).toBeInTheDocument();
    expect(button).toBeEnabled();
  });

  test('warns when the password contains the ID number', () => {
    renderAt('/signup', <SignUp />);
    fill('idNumber', '21-0001');
    fill('password', 'Aa#21-0001');
    expect(screen.getByText(/Must not contain your ID number/)).toBeInTheDocument();
  });
});

describe('dashboard', () => {
  test('shows the whole menu without opening the menu page', async () => {
    saveMenuItems(menu);
    renderAt('/dashboard', <Dashboard />);

    expect(await screen.findByText('Burger')).toBeInTheDocument();
    expect(screen.getByText('Shake')).toBeInTheDocument();
    expect(screen.getByText('Sisig')).toBeInTheDocument();
    expect(screen.getByText('3 items')).toBeInTheDocument();
    expect(screen.queryByText('Palit ka ani ug balik?')).not.toBeInTheDocument();
  });

  test('shows previous purchases under "Palit ka ani ug balik?"', async () => {
    saveMenuItems(menu);
    localStorage.setItem('order_history', JSON.stringify([
      { id: '#1', createdAt: '2026-01-01T08:00:00Z', items: [{ food: { id: 3 }, quantity: 1 }], status: 'Completed', total: 130 },
    ]));
    localStorage.setItem('pending_orders', JSON.stringify([
      { id: '#2', createdAt: '2026-01-02T08:00:00Z', items: [{ food: { id: 1 }, quantity: 2 }, { food: { id: 99 }, quantity: 1 }], status: 'Paid & Preparing', total: 170 },
    ]));

    renderAt('/dashboard', <Dashboard />);

    const heading = await screen.findByRole('heading', { name: 'Palit ka ani ug balik?' });
    const section = heading.closest('section');
    const names = Array.from(section.querySelectorAll('h3')).map((h) => h.textContent);
    // Most recent first; item 99 is no longer on the menu, so it is skipped.
    expect(names).toEqual(['Burger', 'Sisig']);
  });

  test('add to cart opens special instructions and returns to the dashboard', async () => {
    saveMenuItems(menu);
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/special-instructions" element={<p>Special instructions page</p>} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByText('Burger');
    fireEvent.click(screen.getAllByRole('button', { name: 'Ibutang sa cart' })[0]);
    expect(screen.getByText('Special instructions page')).toBeInTheDocument();
  });
});

describe('top bar', () => {
  test('Logout sits beside Profile and logs the user out', async () => {
    localStorage.setItem('palitdaan_current_user', JSON.stringify({ idNumber: '21-0001' }));
    renderAt('/dashboard', <Navbar toggleSidebar={() => {}} />);

    const profile = screen.getByRole('link', { name: 'Profile' });
    const logout = screen.getByRole('button', { name: 'Logout' });
    expect(profile.nextElementSibling).toBe(logout);

    fireEvent.click(logout);
    await waitFor(() => expect(screen.getByText('Login page')).toBeInTheDocument());
    expect(getCurrentUser()).toBeNull();
  });
});

describe('admin page tabs', () => {
  test('shows orders first and switches to Menu & Inventory', async () => {
    saveMenuItems(menu);
    render(<AdminPage />);

    const ordersTab = screen.getByRole('tab', { name: /Order Management/ });
    const menuTab = screen.getByRole('tab', { name: /Menu & Inventory/ });
    expect(ordersTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: 'Order Management' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Add a Menu Item' })).not.toBeInTheDocument();

    fireEvent.click(menuTab);
    expect(menuTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: 'Add a Menu Item' })).toBeInTheDocument();
    expect(await screen.findByText('Burger')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Order Management' })).not.toBeInTheDocument();
  });

  test('Refresh loads orders placed after the page opened', async () => {
    saveMenuItems(menu);
    render(<AdminPage />);
    expect(await screen.findByText('There are no orders to manage yet.')).toBeInTheDocument();

    await placeOrder([{ food: menu[0], quantity: 2 }]);
    fireEvent.click(screen.getByRole('button', { name: /Refresh/ }));

    expect(await screen.findByText('2× Burger')).toBeInTheDocument();
    expect(screen.getByText('Orders refreshed.')).toBeInTheDocument();
  });
});
