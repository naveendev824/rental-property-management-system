import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/adminApi'
import { getApiError } from '../../api/client'
import {
  ErrorBanner,
  LoadingBlock,
  PageHeader,
  StatCard,
} from '../../components/common'

export function AdminDashboard() {
  const [statistics, setStatistics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadStatistics() {
    setLoading(true)
    setError('')
    try {
      const { data } = await adminApi.statistics()
      setStatistics(data)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadStatistics()
  }, [])

  return (
    <>
      <PageHeader
        eyebrow="SYSTEM OVERVIEW"
        title="A clear view of your community."
        description="Track accounts and properties across the whole platform."
      />
      <ErrorBanner message={error} onRetry={loadStatistics} />
      {loading ? <LoadingBlock label="Loading system statistics…" /> : (
        <>
          <section className="stats-grid">
            <StatCard label="Total users" value={statistics?.total_users ?? 0} note="Registered accounts" icon="users" />
            <StatCard label="Property owners" value={statistics?.total_owners ?? 0} note="Owner accounts" icon="building" tone="blue" />
            <StatCard label="Tenants" value={statistics?.total_tenants ?? 0} note="Tenant accounts" icon="file" tone="amber" />
            <StatCard label="Properties" value={statistics?.total_properties ?? 0} note="Across all owners" icon="home" tone="green" />
          </section>
          <section className="welcome-panel">
            <div className="welcome-art" aria-hidden="true">
              <span className="art-sun" />
              <span className="art-building art-building-one" />
              <span className="art-building art-building-two" />
              <span className="art-ground" />
            </div>
            <div className="welcome-content">
              <span className="eyebrow">YOUR ADMIN WORKSPACE</span>
              <h2>Built for a well-run community.</h2>
              <p>Manage account access and keep an eye on how your rental community is growing.</p>
              <Link className="text-link" to="/admin/users">Open user management <span>→</span></Link>
            </div>
          </section>
        </>
      )}
    </>
  )
}
