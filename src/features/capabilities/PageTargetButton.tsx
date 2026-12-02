import { useState } from 'react'
import { openPageTarget } from '../../platform/page-navigation.ts'
import type { CapabilityPageTarget } from '../../../packages/capability-contract/src/index.ts'
export function PageTargetButton({ result, zh }: { result: unknown; zh: boolean }) {
  const [error, setError] = useState('')
  if (!result || typeof result !== 'object' || !('reopen' in result) || !result.reopen || typeof result.reopen !== 'object') return null
  const target = result.reopen as CapabilityPageTarget
  if (typeof target.capabilityId !== 'string' || typeof target.page !== 'string') return null
  return <><button className="secondary-button" onClick={() => { setError(''); void openPageTarget(target).catch(reason => setError(String(reason))) }}>{zh ? '打开结果页面' : 'Open result page'}</button>{error && <p role="alert">{error}</p>}</>
}
