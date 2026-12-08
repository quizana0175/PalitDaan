import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import loginlogo from '../assets/loginlogo.png';
import syslogo from '../assets/syslogo.png';
import { registerUser } from '../utils/auth';
import '../css/Auth.css';
import { checkPassword } from '../utils/password';

export default function SignUp() {
    const navigate = useNavigate();
    const [form, setForm] = useState({
        idNumber: '',
        email: '',
        firstName: '',
        lastName: '',
        password: '',
        confirmPassword: '',
    });
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const passwordChecks = checkPassword(form.password);
    const containsIdNumber = form.idNumber.trim() !== ''
        && form.password.toLowerCase().includes(form.idNumber.trim().toLowerCase());
    const passwordOk = passwordChecks.every((rule) => rule.met) && !containsIdNumber;
    const passwordsMatch = form.confirmPassword !== '' && form.password === form.confirmPassword;
    const canSubmit = passwordOk && passwordsMatch && !submitting;

    function handleChange(e) {
        setForm({ ...form, [e.target.name]: e.target.value });
        setError('');
    }

    async function handleSubmit(e) {
        e.preventDefault();
        if (!canSubmit) {
            return;
        }
        setSubmitting(true);
        const result = await registerUser(form);
        setSubmitting(false);

        if (!result.success) {
            setError(result.message);
            return;
        }

        if (result.message) {

            alert(result.message);

        }

        navigate('/login');
    }

    return (
        <div className="auth-page">
            <div className="auth-header">
                    <img src={syslogo} alt="Palit Daan Logo" className="auth-syslogo" />
                <h1 className="auth-heading">Sign up</h1>  
                <div className="auth-header-spacer" />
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
                        Email
                        <input
                            type="email"
                            name="email"
                            value={form.email}
                            onChange={handleChange}
                            className="auth-input"
                            placeholder="Enter email address"
                            required
                        />
                    </label>

                    <label className="auth-label">
                        First Name
                        <input
                            name="firstName"
                            value={form.firstName}
                            onChange={handleChange}
                            className="auth-input"
                            placeholder="Enter your first name"
                            required
                        />
                    </label>

                    <label className="auth-label">
                        Last Name
                        <input
                            name="lastName"
                            value={form.lastName}
                            onChange={handleChange}
                            className="auth-input"
                            placeholder="Enter your last name"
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
                            autoComplete="new-password"
                            maxLength={64}
                            aria-describedby="password-rules"
                            required
                        />
                    </label>

                    <ul id="password-rules" className="auth-rule-list" aria-live="polite">
                        {passwordChecks.map((rule) => (
                            <li key={rule.id} className={rule.met ? 'auth-rule met' : 'auth-rule'}>
                                {rule.met ? '✓' : '○'} {rule.label}
                            </li>
                        ))}
                        {containsIdNumber && (
                            <li className="auth-rule unmet">✗ Must not contain your ID number</li>
                        )}
                    </ul>

                    <label className="auth-label">
                        Confirm Password
                        <input
                            type="password"
                            name="confirmPassword"
                            value={form.confirmPassword}
                            onChange={handleChange}
                            className="auth-input"
                            placeholder="Confirm your password"
                            autoComplete="new-password"
                            maxLength={64}
                            required
                        />
                    </label>

                    {form.confirmPassword !== '' && (
                        <p className={passwordsMatch ? 'auth-rule met' : 'auth-rule unmet'} aria-live="polite">
                            {passwordsMatch ? '✓ Passwords match' : '✗ Passwords do not match'}
                        </p>
                    )}

                    <div className="auth-button-row">
                        <button
                            type="submit"
                            className="auth-submit-button"
                            disabled={!canSubmit}
                        >
                            {submitting ? 'Signing up…' : 'Sign up'}
                        </button>
                    </div>
                    <p className="auth-login-prompt">
                        Already have an account?{' '}
                        <Link to="/login" className="auth-login-link">Back to login</Link>
                    </p>
                </form>

                <div className="auth-image-card">
                    <img src={loginlogo} alt="CIT-U canteen" className="auth-image" />
                    <p className="auth-image-placeholder"></p>
                </div>
            </div>
        </div>
    );
}
