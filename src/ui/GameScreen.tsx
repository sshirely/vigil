import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { AudioEngine } from '../audio/AudioEngine'
import { stingerGain } from '../core/audioMap'
import { soundAllowed } from '../core/scarePolicy'
import type { HieroglyphId } from '../core/clue'
import { clueDisplayDone } from '../core/clueDisplay'
import { CONFIG } from '../core/config'
import type { GameStore } from '../game/store'
import { drawCrypt } from '../render/crypt'
import { useReducedMotion } from './useReducedMotion'
import { registerGameOverSounds } from '../audio/sounds/gameover'
import { registerAct2Sounds } from '../audio/sounds/act2'
import { LoopManager } from '../audio/loops'
import { registerAct1Sounds } from '../audio/sounds/act1'
import { registerAmbientSounds } from '../audio/sounds/ambient'
import { Act1Audio, INTRO_HEARTBEAT_LEVEL, isAct1AmbienceActive } from './act1Audio'
import type { Act2State } from '../core/act2'
import { drawPyramid, type ChamberKind } from '../render/pyramid'
import HieroglyphMatch from './Chambers/HieroglyphMatch'
import LightSequence from './Chambers/LightSequence'
import PedestalChoice from './Chambers/PedestalChoice'
import Ending from './Ending'
import FinalRoom from './FinalRoom'
import { Gauges, WrapGauge } from './Gauges'
import { screenAnnouncement, screenKey } from './a11y'
import { ACT2_LOOPS, act2GameOverCopy, act2LoopLevels, isAct2Active } from './finalRoomLogic'
import ClueDisplay from './ClueDisplay'
import GameOver from './GameOver'
import MuteButton from './MuteButton'
import { introOverlay } from './introOverlay'
import QuestionPanel from './QuestionPanel'
import WarningScreen from './WarningScreen'
import PackLoader from './PackLoader'
import defaultPackJson from '../data/defaultPack.json'
import type { QuizPack } from '../core/quiz'

const DEFAULT_PACK = defaultPackJson as unknown as QuizPack

/** How long the quip shows after an answer before the next question. */
export const ANSWER_BEAT_MS = 1200

export const QUIPS = {
  correct: ['A strip falls away. It hisses.', 'Correct. The wrappings loosen, for now.'],
  wrong: ['Wrong. The bandages tighten.', 'The mummy leans closer.'],
} as const

export function quipText(kind: 'correct' | 'wrong', index: number): string {
  const list = QUIPS[kind]
  return list[Math.abs(index) % list.length]
}

export { INTRO_HEARTBEAT_LEVEL }

/** Drives the Act 1 ambience (drone, wind, drips, heartbeat, ticking). Stops on sealed/survived/retry/unmount (Req 16.5). */
function useAct1Audio(game: GameStore, engine: AudioEngine | null, active: boolean): void {
  useEffect(() => {
    if (!engine || !active) return
    registerAct1Sounds()
    registerAmbientSounds()
    const audio = new Act1Audio(engine)
    audio.sync(game.getState().act1)
    const unsub = game.subscribe((s) => {
      if (s.act2) audio.stop()
      else audio.sync(s.act1)
    })
    return () => {
      unsub()
      audio.stop()
    }
  }, [game, engine, active])
}

/** True for the keys that skip the intro. Modified or repeated keys never skip. */
export function isIntroSkipKey(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'repeat'>): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return false
  return e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar'
}

/** Eye opening 0..1 over the intro: closed at 0 ms, fully open by the end. */
export function introEyesOpen(nowMs: number): number {
  return Math.min(1, Math.max(0, nowMs / CONFIG.INTRO_DURATION_MS))
}

function CryptCanvas({ game }: { game: GameStore }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let id = 0
    const frame = (t: number) => {
      const s = game.getState()
      drawCrypt(ctx, {
        wrap: s.act1.wrap,
        timeMs: t,
        eyesOpen: s.act1.phase === 'intro' ? introEyesOpen(s.act1.nowMs) : 1,
        reducedMotion: reduced,
        calmMode: s.calmMode,
      })
      id = requestAnimationFrame(frame)
    }
    id = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(id)
  }, [game, reduced])
  return (
    <canvas
      ref={ref}
      width={640}
      height={400}
      role="img"
      aria-label="A dark crypt with a mummy"
      className="mx-auto block h-auto w-full max-w-3xl"
    />
  )
}

/** Intro: crypt render, heartbeat, and a skip on Enter/Space. The timer lives in the game loop. */
function Intro({ game, clueId }: { game: GameStore; clueId: HieroglyphId }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isIntroSkipKey(e)) return
      e.preventDefault()
      game.dispatch({ type: 'start' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [game])
  return (
    <>
      <ClueDisplay clueId={clueId} />
      <button
        type="button"
        onClick={() => game.dispatch({ type: 'start' })}
        className="mx-auto mt-4 block min-h-[44px] min-w-[44px] rounded border border-amber-200 px-6 font-display text-amber-200 hover:bg-amber-200/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
      >
        Skip (Enter / Space)
      </button>
    </>
  )
}

/** Act 1 to Act 2 transition: shows the clue; Continue unlocks after CLUE_MIN_DISPLAY_MS (Req 10.4). */
function Transition({ clueId, onContinue }: { clueId: HieroglyphId; onContinue?: () => void }) {
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    const t0 = performance.now()
    const id = window.setInterval(() => {
      const e = performance.now() - t0
      setElapsed(e)
      if (clueDisplayDone(e)) window.clearInterval(id)
    }, 100)
    return () => window.clearInterval(id)
  }, [])
  const ready = clueDisplayDone(elapsed)
  return (
    <div role="status" className="mx-auto max-w-xl px-4 py-6 text-center">
      <p className="font-display text-xl text-amber-200">the mummy is sealed in the coffin...</p>
      <ClueDisplay clueId={clueId} />
      <button
        type="button"
        disabled={!ready}
        onClick={onContinue}
        className="min-h-[44px] min-w-[44px] rounded border border-amber-200 px-6 font-display text-amber-200 hover:bg-amber-200/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 disabled:opacity-40"
      >
        Continue
      </button>
    </div>
  )
}

const CHAMBER_KIND: Partial<Record<Act2State['phase'], ChamberKind>> = {
  chamber1: 'cards',
  chamber2: 'lights',
  chamber3: 'pedestals',
  finalRoom: 'final',
  exitRun: 'final',
}

function PyramidCanvas({ game }: { game: GameStore }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let id = 0
    const frame = (t: number) => {
      const s = game.getState()
      if (s.act2) {
        drawPyramid(ctx, {
          ghost: s.act2.ghost,
          water: s.act2.water,
          timeMs: t,
          chamber: CHAMBER_KIND[s.act2.phase] ?? 'final',
          reducedMotion: reduced,
          calmMode: s.calmMode,
          width: canvas.width,
          height: canvas.height,
        })
      }
      id = requestAnimationFrame(frame)
    }
    id = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(id)
  }, [game, reduced])
  return (
    <canvas
      ref={ref}
      width={640}
      height={400}
      role="img"
      aria-label="A torch-lit pyramid chamber"
      className="mx-auto block h-auto w-full max-w-3xl"
    />
  )
}

/** Drives the Act 2 ambience loops from the meters. Stops everything when inactive or unmounted (Req 16.5). */
function useAct2Audio(game: GameStore, engine: AudioEngine | null, active: boolean): void {
  useEffect(() => {
    if (!engine || !active) return
    registerAct2Sounds()
    const loops = new LoopManager(engine)
    const s0 = game.getState().act2
    const l0 = act2LoopLevels(s0?.ghost ?? 0, s0?.water ?? 0)
    for (const name of ACT2_LOOPS) loops.startLoop(name, l0[name])
    const unsub = game.subscribe((s) => {
      if (!s.act2) return
      const l = act2LoopLevels(s.act2.ghost, s.act2.water)
      for (const name of ACT2_LOOPS) loops.setLoopLevel(name, l[name])
    })
    return () => {
      unsub()
      loops.stopAll()
    }
  }, [game, engine, active])
}

/** Act 2 screen: pyramid background, gauges, and the current chamber. */
function Act2Screen({ game, act2, engine, calmMode, onRetry }: {
  game: GameStore
  act2: Act2State
  engine: AudioEngine | null
  calmMode: boolean
  onRetry: () => void
}) {
  useAct2Audio(game, engine, isAct2Active(act2.phase))
  if (act2.phase === 'caught' || act2.phase === 'drowned') {
    const copy = act2GameOverCopy(act2.phase)
    return (
      <GameOver
        key={act2.phase}
        calmMode={calmMode}
        engine={engine}
        onRetry={onRetry}
        title={copy.title}
        message={copy.message}
      />
    )
  }
  if (act2.phase === 'escaped') return <Ending game={game} onRetry={onRetry} />
  return (
    <>
      <PyramidCanvas game={game} />
      <div className="mx-auto flex max-w-3xl justify-center py-2">
        <Gauges ghost={act2.ghost} water={act2.water} />
      </div>
      {act2.phase === 'chamber1' ? (
        <HieroglyphMatch state={act2.hieroglyph} onFlip={(cardId) => game.dispatch({ type: 'flipCard', cardId })} />
      ) : act2.phase === 'chamber2' ? (
        <LightSequence state={act2.sequence} onPad={(pad) => game.dispatch({ type: 'pressPad', pad })} />
      ) : act2.phase === 'chamber3' ? (
        <PedestalChoice state={act2.pedestal} onChoose={(id) => game.dispatch({ type: 'choosePedestal', id })} />
      ) : (
        <FinalRoom
          state={act2}
          onPlaceCoffin={(id) => game.dispatch({ type: 'placeCoffin', id })}
          onStep={() => game.dispatch({ type: 'step' })}
        />
      )}
    </>
  )
}

/** Screen shell for The Wrapping: warning, then intro, then questions. MuteButton stays mounted throughout. */
export interface GameAssets {
  manifest: unknown
  /** Ids of images that loaded in time; use with resolveSlot(manifest, loadedIds, slot). */
  loadedIds: ReadonlySet<string>
}

export function GameScreen({
  game,
  onContinue,
  assets,
}: {
  game: GameStore
  onContinue?: () => void
  assets?: GameAssets
}) {
  const engineRef = useRef<AudioEngine | null>(null)
  const [engine, setEngine] = useState<AudioEngine | null>(null)
  const [entered, setEntered] = useState(false)
  const getEngine = useCallback(() => engineRef.current, [])
  const act1 = useSyncExternalStore(
    game.subscribe,
    () => game.getState().act1,
    () => game.getState().act1,
  )
  const muted = useSyncExternalStore(
    game.subscribe,
    () => game.getState().muted,
    () => game.getState().muted,
  )
  const act2 = useSyncExternalStore(
    game.subscribe,
    () => game.getState().act2,
    () => game.getState().act2,
  )
  useEffect(() => () => game.stop(), [game])
  useAct1Audio(game, engine, entered && !act2 && isAct1AmbienceActive(act1.phase))

  const [quipKind, setQuipKind] = useState<'correct' | 'wrong' | null>(null)

  const onEnter = useCallback(
    ({ engine: e }: { engine: AudioEngine }) => {
      registerAct1Sounds()
      registerAmbientSounds()
      registerGameOverSounds()
      registerAct2Sounds()
      game.setPorts({
        audio: {
          play: (sound) => {
            const calm = game.getState().calmMode
            if (!soundAllowed(sound, calm)) return
            e.play(sound, sound === 'stinger' ? stingerGain(calm) : 1)
          },
        },
        narration: { quip: setQuipKind },
      })
      e.setMute(game.getState().muted)
      engineRef.current = e
      setEngine(e)
      setEntered(true)
      game.start()
    },
    [game],
  )
  // Show the quip for a beat after an answer, then move on.
  const waitingNext = act1.phase === 'question' && act1.answeredCurrent
  useEffect(() => {
    if (!waitingNext) return
    const id = window.setTimeout(() => {
      setQuipKind(null)
      game.dispatch({ type: 'next' })
    }, ANSWER_BEAT_MS)
    return () => window.clearTimeout(id)
  }, [waitingNext, act1.currentIndex, game])
  const onRetry = useCallback(() => {
    setQuipKind(null)
    game.retry()
  }, [game])
  const calmMode = useSyncExternalStore(
    game.subscribe,
    () => game.getState().calmMode,
    () => game.getState().calmMode,
  )

  const onTransitionContinue = useCallback(() => {
    game.startAct2()
    onContinue?.()
  }, [game, onContinue])

  const overlay = introOverlay(assets)

  const onAnswer = useCallback((index: number) => game.dispatch({ type: 'answer', index }), [game])

  // Req 17.5: on a screen change, announce it politely and move focus to the new screen.
  const mainRef = useRef<HTMLElement>(null)
  const currentScreen = entered ? screenKey({ act1Phase: act1.phase, act2Phase: act2?.phase }) : ''
  useEffect(() => {
    if (currentScreen) mainRef.current?.focus({ preventScroll: true })
  }, [currentScreen])

  return (
    <div className="min-h-full w-full overflow-x-hidden bg-[#0b0a14] font-body text-stone-200">
      <MuteButton store={game} getEngine={getEngine} />
      <p role="status" aria-live="polite" className="sr-only">
        {screenAnnouncement(currentScreen)}
      </p>
      {!entered ? (
        <>
          <WarningScreen store={game} onEnter={onEnter} />
          <div className="bg-[#0b0a14] px-4 pb-8">
            <PackLoader game={game} defaultPack={DEFAULT_PACK} onPackChanged={() => game.retry()} />
          </div>
        </>
      ) : act2 ? (
        <main ref={mainRef} tabIndex={-1} aria-label="The Wrapping" className="outline-none">
          <Act2Screen game={game} act2={act2} engine={engine} calmMode={calmMode} onRetry={onRetry} />
        </main>
      ) : (
        <main ref={mainRef} tabIndex={-1} aria-label="The Wrapping" className="outline-none">
          {overlay && act1.phase === 'intro' ? (
            <div className="relative mx-auto w-full max-w-3xl">
              <CryptCanvas game={game} />
              <img
                src={overlay.url}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
              />
            </div>
          ) : (
            <CryptCanvas game={game} />
          )}
          {act1.phase === 'intro' ? (
            <Intro game={game} clueId={act1.clueId} />
          ) : act1.phase === 'sealed' ? (
            <GameOver calmMode={calmMode} engine={engine} onRetry={onRetry} />
          ) : act1.phase === 'survived' ? (
            <Transition clueId={act1.clueId} onContinue={onTransitionContinue} />
          ) : (
            <>
            <div className="mx-auto flex max-w-3xl justify-center py-2">
              <WrapGauge wrap={act1.wrap} />
            </div>
            <QuestionPanel
              state={act1}
              onAnswer={onAnswer}
              muted={muted}
              quip={act1.answeredCurrent && quipKind ? quipText(quipKind, act1.currentIndex) : null}
            />
            </>
          )}
        </main>
      )}
    </div>
  )
}

export default GameScreen
