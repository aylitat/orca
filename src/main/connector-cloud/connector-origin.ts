import { cleanCloudServiceOrigin } from '../../shared/network/cloud-service-url'

// The connector's canonical host. The first-party hosts remain accepted so released desktops
// and older signed records keep working; self-hosted builds default to their own connector.
export const DEFAULT_CONNECTOR_ORIGIN = 'https://connector.hisdonkey.com'

export function resolveConnectorOrigin(env: NodeJS.ProcessEnv, packaged: boolean): string {
  return cleanCloudServiceOrigin(env.ORCA_CONNECTOR_URL, !packaged) ?? DEFAULT_CONNECTOR_ORIGIN
}
