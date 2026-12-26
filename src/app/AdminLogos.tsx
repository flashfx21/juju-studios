// ABOUTME: The admin page's Logos tab: every logo draft on the game show background, large and at small-icon size.
// ABOUTME: Each draft links to the home screen with that draft beside the name.
import { homeWithLogo, LOGO_DRAFTS, LOGO_ON_TRIAL } from './logoTrial'

export function LogosPanel() {
  return (
    <>
      <p className="admin-note">Logo drafts, each shown large and small on the game show background. Try one on the home screen to see it beside the name.</p>
      <ul className="admin-logos" data-testid="admin-logos">
        {LOGO_DRAFTS.map((draft) => (
          <li key={draft.id} className="admin-logo" data-testid={`admin-logo-${draft.id}`}>
            <div className="admin-logo__swatch">
              <img className="admin-logo__large" src={draft.picture} alt="" />
              <img className="admin-logo__small" src={draft.picture} alt="" />
            </div>
            <h3 className="admin-logo__name">{draft.name}</h3>
            <a className="admin-button admin-link" href={homeWithLogo(draft.id)} aria-label={`Try on home screen: ${draft.name}`} data-testid={`admin-logo-try-${draft.id}`}>
              Try on home screen
            </a>
          </li>
        ))}
      </ul>
      {LOGO_ON_TRIAL && (
        <a className="admin-button admin-link" href={homeWithLogo(null)} data-testid="admin-logo-clear">
          Home screen with no logo
        </a>
      )}
    </>
  )
}
