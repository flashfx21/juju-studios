// ABOUTME: Logo drafts on trial: ?logo=navy (or cream, orange, gold, first) in the address shows that draft beside the name on the home screen.
// ABOUTME: The phone preview sets it. Without it the home screen has no logo.
import cream from './logo-trial/cabinet-cream.png'
import first from './logo-trial/cabinet-first-draft.png'
import gold from './logo-trial/cabinet-gold.png'
import navy from './logo-trial/cabinet-navy.png'
import orange from './logo-trial/cabinet-orange.png'

/** Each draft's name in the address, what the phone preview calls it, and its picture. */
export const LOGO_DRAFTS = [
  { id: 'navy', name: 'A Navy', picture: navy },
  { id: 'cream', name: 'B Cream', picture: cream },
  { id: 'orange', name: 'C Orange', picture: orange },
  { id: 'gold', name: 'D Gold', picture: gold },
  { id: 'first', name: 'First draft', picture: first },
]

/** The draft the address asks for, if any. */
export const LOGO_ON_TRIAL = LOGO_DRAFTS.find((draft) => draft.id === new URLSearchParams(window.location.search).get('logo'))?.picture
