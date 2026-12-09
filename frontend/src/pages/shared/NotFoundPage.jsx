import { Link } from 'react-router-dom'
import { Button, Icon } from '../../components/common'

export function NotFoundPage() {
  return (
    <div className="not-found-page">
      <span className="not-found-code">404</span>
      <h1>This page wandered off.</h1>
      <p>The address may have changed, or you may not have access to this part of Haven.</p>
      <Link to="/"><Button><Icon name="arrow" size={16} /> Back to your workspace</Button></Link>
    </div>
  )
}
