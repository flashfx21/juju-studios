// ABOUTME: Watches sign-in and the signed-in player's saved profile once for the whole app, and shares them as useMe().
// ABOUTME: Also watches whether the player is an admin, may host rooms, or is a playtester (games in testing), and records their sign-in email for admins.
import { useEffect, useState, type ReactNode } from 'react'
import { watchFlag } from '../engine/net/admin'
import { watchSignedInPlayer, type SignedInPlayer } from '../engine/net/auth'
import { rememberEmail } from '../engine/net/emails'
import { watchProfile, type Profile } from '../engine/net/profiles'
import { MeContext, type Me } from './useMe'

/**
 * The phone preview's "as a player" view: an admin sees the site as someone with no admin rights would.
 * It only ever takes rights away on screen; the database still decides what anyone may do.
 */
const VIEW_AS_PLAYER = new URLSearchParams(window.location.search).has('as-player')

export function MeProvider({ children }: { children: ReactNode }) {
  const [player, setPlayer] = useState<SignedInPlayer | null | undefined>(undefined)
  const [profile, setProfile] = useState<{ uid: string; value: Profile | null } | undefined>(undefined)
  const [flags, setFlags] = useState({ uid: '', isAdmin: false, host: false, playtester: false })

  useEffect(() => watchSignedInPlayer(setPlayer), [])

  // An admin can only email a sign-in link to an address the player has signed in with, so each sign-in records it.
  useEffect(() => {
    if (!player?.email) return
    rememberEmail(player.uid, player.email).catch((error) => console.error('Recording the sign-in email failed', error))
  }, [player])

  useEffect(() => {
    if (!player) return
    const uid = player.uid
    return watchProfile(
      uid,
      (value) => setProfile({ uid, value }),
      (error) => {
        console.error('Reading the profile failed', error)
        setProfile({ uid, value: null })
      },
    )
  }, [player])

  useEffect(() => {
    if (!player) return
    const uid = player.uid
    // Flags left from another player on this device never carry over.
    const mine = (f: typeof flags) => (f.uid === uid ? f : { uid, isAdmin: false, host: false, playtester: false })
    const stops = [
      watchFlag('admins', uid, (on) => setFlags((f) => ({ ...mine(f), isAdmin: on }))),
      watchFlag('hosts', uid, (on) => setFlags((f) => ({ ...mine(f), host: on }))),
      watchFlag('playtesters', uid, (on) => setFlags((f) => ({ ...mine(f), playtester: on }))),
    ]
    return () => stops.forEach((stop) => stop())
  }, [player])

  let me: Me
  if (player === undefined) me = { kind: 'checking' }
  else if (player === null) me = { kind: 'signed-out' }
  else {
    const mine = flags.uid === player.uid
    const isAdmin = mine && flags.isAdmin && !VIEW_AS_PLAYER
    me = {
      kind: 'signed-in',
      player,
      profile: profile?.uid === player.uid ? profile.value : undefined,
      isAdmin,
      canHost: mine && (isAdmin || flags.host),
      canPlaytest: mine && (isAdmin || flags.playtester),
    }
  }

  return <MeContext.Provider value={me}>{children}</MeContext.Provider>
}
