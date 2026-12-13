// ABOUTME: One sample screen on its own (#/sample/<game>/<sample>/<phone or tv>/<style>): the real phone or TV screen
// ABOUTME: at a made-up moment of a game, in the style named in the address. The Screens page shows these side by side.
import { MenuItems } from '../ui/FrameMenu'
import { PhoneFrame } from '../ui/PhoneFrame'
import { TvStage } from '../ui/TvStage'
import { useSamples, type SampleView } from './sampleGames'
import { useSampleAccess } from './useSampleAccess'
import '../ui/PhoneForm.css'

function Note({ text }: { text: string }) {
  return (
    <PhoneFrame label="Sample screen" cardTag="Screens">
      <p className="cue-card__text" role="status" data-testid="sample-note">
        {text}
      </p>
    </PhoneFrame>
  )
}

export function SampleScreen({ gameId, sampleId, view }: { gameId: string; sampleId: string; view: SampleView }) {
  const access = useSampleAccess()
  const samples = useSamples(gameId)

  if (access === 'checking' || (access === 'yes' && samples === null)) return <Note text="Loading..." />
  if (access === 'no') return <Note text="Sample screens are for admins." />

  const sample = samples?.find((s) => s.id === sampleId)
  const View = view === 'tv' ? sample?.Tv : sample?.Phone
  if (!sample || !View) return <Note text="No such sample screen." />

  if (view === 'tv') {
    return (
      <TvStage label={sample.name}>
        <View key={sample.id} />
      </TvStage>
    )
  }
  return (
    <PhoneFrame label={sample.name} cardTag="Solo play" fit>
      {/* A room's phone always has its menu, so the sample keeps the same top row. */}
      <MenuItems>
        <button type="button">Leave room</button>
      </MenuItems>
      <View key={sample.id} />
    </PhoneFrame>
  )
}
