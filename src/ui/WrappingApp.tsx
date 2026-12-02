import { useMemo, useState } from 'react'
import assets from '../data/assets.json'
import { manifestEntries } from '../render/imageLoader'
import LoadingScreen from './LoadingScreen'
import type { QuizPack } from '../core/quiz'
import pack from '../data/defaultPack.json'
import { createGameStore } from '../game/store'
import GameScreen from './GameScreen'

/** True when the URL selects The Wrapping (`?game=wrapping` or `#wrapping`). */
export function isWrappingRoute(loc: Pick<Location, 'search' | 'hash'>): boolean {
  return new URLSearchParams(loc.search).get('game') === 'wrapping' || loc.hash === '#wrapping'
}

export function WrappingApp() {
  const game = useMemo(
    () => createGameStore({ pack: pack as unknown as QuizPack, seed: (Math.random() * 2 ** 32) >>> 0 }),
    [],
  )
  const hasImages = useMemo(() => manifestEntries(assets).length > 0, [])
  // With no images the loading screen is skipped entirely (Req 18.1).
  const [loadedIds, setLoadedIds] = useState<ReadonlySet<string> | null>(hasImages ? null : new Set())
  if (loadedIds === null) return <LoadingScreen manifest={assets} onDone={setLoadedIds} />
  return <GameScreen game={game} assets={{ manifest: assets, loadedIds }} />
}

export default WrappingApp
