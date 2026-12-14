'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Activity,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  CircleHelp,
  Compass,
  Grid2X2,
  Play,
  SquareTerminal,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { scenarios, createJournal, restore, inspect, type Journal } from '@qubi-protocol/007x'
import Brand, { Network } from './Brand'
import { Drawer, type Panel } from './panels'
import Mission from './Mission'

const titles = [
  ['The Missing', 'Million'],
  ['Wrong', 'Currency?'],
  ['Second', 'Chance'],
]
const goals = [
  'Cut the connection on a $1M transfer. Recover it without sending a second transaction.',
  'Track a failed bridge back to Base. Find out why a transfer in WETH comes back in USDC.',
  'The destination call runs out of gas. Follow the retry without signing a second time.',
]
const taglines = ['Connection loss', 'Bridge refund', 'Destination retry']
const key = '007x-run-1'
function linkedPanel(): Panel | null {
  if (location.hash === '#incident') return 'Incident desk'
  if (location.hash === '#qubi') return 'qubi audit'
  if (location.hash === '#proof') return 'Public proof'
  if (location.hash === '#tour' || location.hash === '#approval') return 'Guided tour'
  return null
}
const pad = (n: number) => String(n).padStart(2, '0')

export default function Home() {
  const [active, select] = useState(0)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [run, setRun] = useState<Journal | null>(null)
  const [saved, setSaved] = useState(true)
  const [sound, setSound] = useState(false)
  const [intro, showIntro] = useState(false)
  const audio = useRef<AudioContext | null>(null)
  const [done, setDone] = useState<string[]>([])
  const selected = scenarios[active]
  function closePanel() {
    if (linkedPanel()) {
      history.replaceState(history.state, '', location.pathname + location.search)
    }
    setPanel(null)
  }
  const start = () => {
    setRun(createJournal(selected.id))
    setPanel(null)
    window.scrollTo(0, 0)
  }
  const playTone = (f: number) => {
    const ctx = audio.current
    if (!ctx) return
    const vol = ctx.createGain(),
      osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.value = f
    osc.connect(vol)
    vol.connect(ctx.destination)
    vol.gain.setValueAtTime(0.075, ctx.currentTime)
    vol.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.42)
    osc.start()
    osc.stop(ctx.currentTime + 0.44)
  }
  function toggleSound() {
    if (!sound) {
      audio.current ??= new AudioContext()
      void audio.current.resume()
      playTone(440)
    }
    setSound(!sound)
  }
  useEffect(() => {
    function syncPanel() {
      const linked = linkedPanel()
      if (linked) {
        showIntro(false)
        setPanel(linked)
      } else {
        setPanel((current) =>
          current && ['qubi audit', 'Incident desk', 'Guided tour', 'Public proof'].includes(current)
            ? null
            : current,
        )
      }
    }
    syncPanel()
    window.addEventListener('hashchange', syncPanel)
    return () => window.removeEventListener('hashchange', syncPanel)
  }, [])
  useEffect(() => {
    try {
      const stored = localStorage.getItem(key)
      if (stored) {
        const journal = restore(stored)
        select(scenarios.findIndex((s) => s.id === journal.scenario))
        setRun(journal)
      }
      setDone(scenarios.filter((s) => localStorage.getItem('007x-done-' + s.id) === '1').map((s) => s.id))
      if (
        !stored &&
        !linkedPanel() &&
        !sessionStorage.getItem('007x-intro') &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        sessionStorage.setItem('007x-intro', '1')
        showIntro(true)
        const timer = setTimeout(() => showIntro(false), 4500)
        return () => clearTimeout(timer)
      }
    } catch {
      setSaved(false)
    }
  }, [])
  useEffect(() => {
    if (!run) return
    const d = inspect(run)
    if (sound)
      playTone(d.terminal ? 880 : d.state === 'disconnected' ? 115 : 320 + run.events.length * 28)
    try {
      localStorage.setItem(key, JSON.stringify(run))
      if (d.terminal) {
        localStorage.setItem('007x-done-' + run.scenario, '1')
        setDone((old) => (old.includes(run.scenario) ? old : [...old, run.scenario]))
      }
      setSaved(true)
    } catch {
      setSaved(false)
    }
  }, [run, sound])
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (intro) {
        if (['Escape', 'Enter', ' '].includes(e.key)) {
          e.preventDefault()
          showIntro(false)
        }
        return
      }
      if (run || panel || e.metaKey || e.altKey || e.ctrlKey) return
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
        select((x) => (x + (e.key === 'ArrowRight' ? 1 : 2)) % 3)
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [intro, run, panel])
  function back() {
    try {
      localStorage.removeItem(key)
    } catch {
      setSaved(false)
    }
    setRun(null)
    window.scrollTo(0, 0)
  }
  const change = (i: number) => {
    select((i + 3) % 3)
    if (sound) playTone(320)
  }
  return (
    <>
      {intro && (
        <div className="intro" role="dialog" aria-label="007X intro">
          <div className="introArt" />
          <div className="introTitle">
            <small>QUBI PROTOCOL PRESENTS</small>
            <Brand />
            <span>Cross-chain recovery</span>
          </div>
          <button className="skip" onClick={() => showIntro(false)}>
            Skip intro <ChevronsRight size={17} />
          </button>
          <div className="clock" />
        </div>
      )}
      <div inert={intro} className={'shell ' + selected.id + (run ? ' working' : '')}>
        <div className="scene" key={selected.id}>
          <img src={'/' + selected.id + '.webp'} alt="" fetchPriority="high" />
        </div>
        <header>
          <div className="frame header">
            <a className="identity" href="/drew" aria-label="Drew Raines, API Products case study">
              <Brand />
            </a>
            <nav aria-label="Main">
              <button
                className="current"
                onClick={() =>
                  run
                    ? back()
                    : document.getElementById('missions')?.scrollIntoView({ behavior: 'smooth' })
                }
              >
                Missions
              </button>
              <button onClick={() => setPanel('Protocol')}>Protocol</button>
              <button aria-label="SDK & CLI" onClick={() => setPanel('SDK & CLI')}>
                SDK<span className="cliLabel"> & CLI</span>
              </button>
              <button
                className="incidentLink"
                aria-label="Incident desk"
                title="Investigate a stuck transfer"
                onClick={() => setPanel('Incident desk')}
              >
                <Activity size={17} aria-hidden="true" />
                <span>Incidents</span>
              </button>
              <button className="qubi" onClick={() => setPanel('qubi audit')}>
                qubi
              </button>
            </nav>
            <div className="right">
              <button
                className="sound"
                title={sound ? 'Mute effects' : 'Enable sound effects'}
                aria-label="Sound effects"
                aria-pressed={sound}
                onClick={toggleSound}
              >
                {sound ? <Volume2 /> : <VolumeX />}
              </button>
              <button className="console" aria-label="Console" onClick={() => setPanel('Console')}>
                <SquareTerminal size={18} />
                <span>Console</span>
              </button>
            </div>
          </div>
        </header>
        {run ? (
          <Mission journal={run} update={setRun} back={back} saved={saved} suspended={!!panel} />
        ) : (
          <main className="frame landing">
            <section className="hero" key={selected.id}>
              <a className="makerLink" href="/drew">
                Built by Drew Raines <span>· Two-click demo</span> <ArrowRight size={15} />
              </a>
              <button
                className="kicker missionInfo"
                aria-label="Mission brief"
                onClick={() => setPanel('Mission brief')}
              >
                <i className="slashes" />
                Mission {pad(active + 1)}
                <span className="line" />
                <span>{taglines[active]}</span>
                <CircleHelp size={15} />
              </button>
              <h1>
                <span>{titles[active][0]}</span> <em>{titles[active][1]}</em>
              </h1>
              <p>{goals[active]}</p>
              <div className="route">
                <Network chain={selected.origin} />
                <ArrowRight size={17} />
                <Network chain={selected.destination} />
                <b />
                {Number(selected.sellAmount).toLocaleString('en-US')} {selected.sellToken}
              </div>
              <div className="actions">
                <button className="primary" onClick={start}>
                  <Play fill="currentColor" size={17} /> Start mission
                </button>
                <button className="ghost" onClick={() => setPanel('Guided tour')}>
                  <Compass size={18} />
                  Guided tour
                </button>
              </div>
            </section>
            <section id="missions" aria-label="Choose a mission">
              <div className="selector">
                <h2>
                  <Grid2X2 size={16} />
                  Mission select
                </h2>
                <div className="rule" />
                <div className="picker">
                  <span>
                    {pad(active + 1)} <b>/ 03</b>
                  </span>
                  <button
                    aria-label="Previous mission"
                    className="circle"
                    onClick={() => change(active - 1)}
                  >
                    <ChevronLeft />
                  </button>
                  <button aria-label="Next mission" className="circle" onClick={() => change(active + 1)}>
                    <ChevronRight />
                  </button>
                </div>
              </div>
              <div className="cards">
                {scenarios.map((s, i) => (
                  <button
                    key={s.id}
                    className="card"
                    aria-pressed={i === active}
                    onClick={() => change(i)}
                  >
                    <img src={'/' + s.id + '.webp'} alt="" />
                    <div className="cardText">
                      <div className="num">
                        Mission {pad(i + 1)}
                        {done.includes(s.id) && <Check aria-label="Completed" size={14} />}
                      </div>
                      <strong>{s.title}</strong>
                    </div>
                    {i === active && (
                      <div className="playing">
                        <i />
                        <i />
                        <i />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </section>
          </main>
        )}
        {!run && (
          <footer className="frame">
            <span>
              <i />
              Simulation only
            </span>
            <button onClick={() => setPanel('Protocol')}>
              0x Cross-Chain API <span>·</span> Rust + TypeScript <CircleHelp size={14} />
            </button>
          </footer>
        )}
        {panel && <Drawer panel={panel} scenario={selected} close={closePanel} start={start} />}
      </div>
    </>
  )
}
