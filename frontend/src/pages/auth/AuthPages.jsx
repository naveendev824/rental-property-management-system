import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { authApi } from '../../api/authApi'
import { getApiError } from '../../api/client'
import { Button, Field, FullPageLoader, Icon } from '../../components/common'
import { homeForRole, useAuth } from '../../context/AuthContext'

function AuthFrame({ children, footer }) {
  return (
    <div className="auth-page">
      <div className="auth-decoration auth-decoration-one" />
      <div className="auth-decoration auth-decoration-two" />
      <Link to="/" className="auth-brand">
        <span className="brand-mark"><span /></span>
        <span className="brand-copy"><strong>Haven</strong><small>PROPERTY CARE</small></span>
      </Link>
      <main className="auth-card">
        <div className="auth-card-top">
          <span className="auth-kicker"><Icon name="shield" size={14} /> A calmer way to manage</span>
          {children}
        </div>
        <div className="auth-card-footer">{footer}</div>
      </main>
      <p className="auth-caption">Thoughtful tools for the places people call home.</p>
    </div>
  )
}

export function LoginPage() {
  const { user, loading, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [values, setValues] = useState({ email: location.state?.email || '', password: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (loading) return <FullPageLoader />
  if (user) return <Navigate to={homeForRole(user.role)} replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const profile = await login(values)
      navigate(homeForRole(profile.role), { replace: true })
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthFrame footer={<>New to Haven? <Link to="/register">Create a tenant account <Icon name="arrow" size={14} /></Link></>}>
      <h1>Welcome back</h1>
      <p className="auth-subtitle">Sign in to pick up right where you left off.</p>
      <form className="auth-form" onSubmit={handleSubmit}>
        {location.state?.registered && (
          <div className="form-alert form-alert-success" role="status">
            Account created. You can now sign in.
          </div>
        )}
        {error && <div className="form-alert" role="alert">{error}</div>}
        <Field
          id="email"
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          value={values.email}
          onChange={(event) => setValues({ ...values, email: event.target.value })}
        />
        <Field
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          required
          value={values.password}
          onChange={(event) => setValues({ ...values, password: event.target.value })}
        />
        <Button type="submit" className="auth-submit" loading={submitting}>
          Sign in <Icon name="arrow" size={16} />
        </Button>
      </form>
      <p className="auth-note">Your account access is managed securely by your property administrator.</p>
    </AuthFrame>
  )
}

export function RegisterPage() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [values, setValues] = useState({ name: '', email: '', phone: '', password: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (loading) return <FullPageLoader />
  if (user) return <Navigate to={homeForRole(user.role)} replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await authApi.register(values)
      navigate('/login', { replace: true, state: { registered: true, email: values.email } })
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthFrame footer={<>Already have an account? <Link to="/login">Sign in <Icon name="arrow" size={14} /></Link></>}>
      <h1>Create your account</h1>
      <p className="auth-subtitle">Set up your tenant profile to view your rental details.</p>
      <form className="auth-form" onSubmit={handleSubmit}>
        {error && <div className="form-alert" role="alert">{error}</div>}
        <Field
          id="name"
          label="Full name"
          autoComplete="name"
          placeholder="Your name"
          required
          value={values.name}
          onChange={(event) => setValues({ ...values, name: event.target.value })}
        />
        <Field
          id="register-email"
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          value={values.email}
          onChange={(event) => setValues({ ...values, email: event.target.value })}
        />
        <Field
          id="phone"
          label="Phone number"
          type="tel"
          autoComplete="tel"
          placeholder="+91 98765 43210"
          required
          value={values.phone}
          onChange={(event) => setValues({ ...values, phone: event.target.value })}
        />
        <Field
          id="register-password"
          label="Password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          placeholder="At least 8 characters"
          required
          value={values.password}
          onChange={(event) => setValues({ ...values, password: event.target.value })}
        />
        <Button type="submit" className="auth-submit" loading={submitting}>
          Create tenant account <Icon name="arrow" size={16} />
        </Button>
      </form>
      <p className="auth-note">Owners are invited by an administrator. Registration creates a Tenant account.</p>
    </AuthFrame>
  )
}
