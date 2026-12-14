import type { OrcaCloudAuthConfig } from '../../../orca-profiles/cloud-auth/profile-cloud-auth-config'
import { ensureActiveOrcaProfile } from '../../../orca-profiles/profile-index-store'
import { readFreshOrcaCloudSession } from '../../../orca-profiles/cloud-session/profile-cloud-session-refresh'
import { relayAuthConfigAt } from '../session-lifecycle/relay-renewal-origin'
import type { RelayAuthContext } from './relay-auth-identity'
import { relayDebugLog } from './relay-debug-log'

export async function readRelayAuthContext(
  authConfig: OrcaCloudAuthConfig,
  userDataPath: string,
  // A director-provided origin for the session refresh (relay token renewal); see RelayRenewalOrigin.
  authOrigin?: string
): Promise<RelayAuthContext | null> {
  const active = ensureActiveOrcaProfile(userDataPath)
  if (!active.profile.cloud) {
    relayDebugLog('context=null reason=profile-not-cloud-linked')
    return null
  }
  const session = await readFreshOrcaCloudSession(
    authOrigin ? relayAuthConfigAt(authConfig, authOrigin) : authConfig,
    active,
    userDataPath
  )
  if (session.status !== 'found') {
    relayDebugLog(`context=null reason=session-status:${session.status}`)
    return null
  }
  // Refresh/org selection can change linkage; derive identity from post-refresh profile state.
  const refreshed = ensureActiveOrcaProfile(userDataPath)
  const cloud = refreshed.profile.cloud
  if (!cloud || refreshed.profile.id !== active.profile.id) {
    relayDebugLog('context=null reason=profile-changed-after-refresh')
    return null
  }
  relayDebugLog(
    `context=ok entitled=${session.session.capabilities.flags['relay.use'] === true} user=${cloud.userId} prof=${cloud.cloudProfileId} org=${cloud.activeOrgId ?? ''}`
  )
  return {
    identity: {
      userId: cloud.userId,
      profileId: cloud.cloudProfileId,
      organizationId: cloud.activeOrgId ?? ''
    },
    accessToken: session.session.accessToken,
    relayEntitled: session.session.capabilities.flags['relay.use'] === true
  }
}
