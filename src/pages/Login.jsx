import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import loginlogo from '../assets/loginlogo.png';
import syslogo from '../assets/syslogo.png';
import { loginUser } from '../utils/auth';
import '../css/Auth.css';

export default function Login() {
    const navigate = useNavigate();

    const [form, setForm] = useState({
        idNumber: '',
        password: '',
    });
    const [error, setError] = useState('');

    function handleChange(e) {
        setForm({ ...form, [e.target.name]: e.target.value });
        setError('');
    }

    async function handleSubmit(e) {
        e.preventDefault();
        const result = await loginUser(form);

        if (!result.success) {
            setError(result.message);
            return;
        }

        navigate(result.user.role === 'admin' ? '/admin' : '/dashboard');
    }

    return (
        <div className="auth-page">
            <div className="auth-header">
                <div className="auth-syslogo-wrap">
                    <img src={syslogo} alt="Palit Daan Logo" className="auth-syslogo" />
                </div>
                <h1 className="auth-heading">Login</h1>
            </div>

            <div className="auth-content">
                <form onSubmit={handleSubmit} className="auth-form-card">
                    {error && <p className="auth-error">{error}</p>}
                    <label className="auth-label">
                        ID Number
                        <input
                            name="idNumber"
                            value={form.idNumber}
                            onChange={handleChange}
                            className="auth-input"
                            placeholder="Enter your ID number"
                            required
                        />
                    </label>

                    <label className="auth-label">
                        Password
                        <input
                            type="password"
                            name="password"
                            value={form.password}
                            onChange={handleChange}
                            className="auth-input"
                            placeholder="Enter your password"
                            required
                        />
                    </label>

                    <div className="auth-button-row">
                        <button type="submit" className="auth-submit-button">Log in</button>
                    </div>
                    <button
                        type="button"
                        className="auth-register-button"
                        onClick={() => navigate('/signup')}
                    >
                        Create an account
                    </button>
                </form>

                <div className="auth-image-card">
                    <img src={loginlogo} alt="CIT-U canteen" className="auth-image" />
                </div>
            </div>
        </div>
    );
}
