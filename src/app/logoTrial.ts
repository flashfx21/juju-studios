// ABOUTME: Logo drafts on trial: ?logo=navy (or any draft's id) in the address shows that draft beside the name on the home screen.
// ABOUTME: The phone preview and the admin page's Logos tab set it. Without it the home screen has no logo.
import cream from './logo-trial/cabinet-cream.png'
import first from './logo-trial/cabinet-first-draft.png'
import gold from './logo-trial/cabinet-gold.png'
import navy from './logo-trial/cabinet-navy.png'
import orange from './logo-trial/cabinet-orange.png'
import wheelFirst from './logo-trial/wheel-first-draft.png'
import wheelNavyCream from './logo-trial/wheel-navy-cream.png'
import wheelNavyGold from './logo-trial/wheel-navy-gold.png'
import wheelOrangeCream from './logo-trial/wheel-orange-cream.png'
import wheelOrangeGold from './logo-trial/wheel-orange-gold.png'

/** Each draft's name in the address, what the site calls it, and its picture. */
export const LOGO_DRAFTS = [
  { id: 'navy', name: 'Cabinet A: navy', picture: navy },
  { id: 'cream', name: 'Cabinet B: cream', picture: cream },
  { id: 'orange', name: 'Cabinet C: orange', picture: orange },
  { id: 'gold', name: 'Cabinet D: gold', picture: gold },
  { id: 'first', name: 'Cabinet: first draft', picture: first },
  { id: 'wheel-navy-gold', name: 'Wheel A: navy and gold', picture: wheelNavyGold },
  { id: 'wheel-orange-gold', name: 'Wheel B: orange and gold', picture: wheelOrangeGold },
  { id: 'wheel-navy-cream', name: 'Wheel C: navy and cream', picture: wheelNavyCream },
  { id: 'wheel-orange-cream', name: 'Wheel D: orange and cream', picture: wheelOrangeCream },
  { id: 'wheel-first', name: 'Wheel: first draft', picture: wheelFirst },
]

/** The draft the address asks for, if any. */
export const LOGO_ON_TRIAL = LOGO_DRAFTS.find((draft) => draft.id === new URLSearchParams(window.location.search).get('logo'))?.picture

/** The home screen's address with a draft beside the name, or with none. */
export function homeWithLogo(id: string | null): string {
  return `${window.location.pathname}${id ? `?logo=${id}` : ''}#/`
}
