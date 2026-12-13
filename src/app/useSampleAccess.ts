// ABOUTME: Who may open the Screens page and its sample screens: admins on the live site, anyone on a development server.
// ABOUTME: Samples are made-up games drawn on this device, so nothing here reads or writes the database.
import { useMe } from './useMe'

export type SampleAccess = 'checking' | 'yes' | 'no'

export function useSampleAccess(): SampleAccess {
  const me = useMe()
  if (import.meta.env.DEV) return 'yes'
  if (me.kind === 'checking') return 'checking'
  return me.kind === 'signed-in' && me.isAdmin ? 'yes' : 'no'
}
