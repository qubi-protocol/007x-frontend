import { useEffect, useState } from 'react'
import {
  advance,
  describe,
  inspect,
  receipt,
  scenarios,
  disconnect,
  reconnect,
  type Journal,
} from '@qubi-protocol/007x'
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Unplug,
  Wifi,
  WifiOff,
} from 'lucide-react'
import RouteMap from './RouteMap'
import Verify from './Verify'
import EvmEvidence from './EvmEvidence'
import { Code } from './panels'

function download(j: Journal) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(j, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'journal.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function Mission({
  journal,
  update,
  back,
  saved,
  suspended,
}: {
  journal: Journal
  update: (j: Journal) => void
  back: () => void
  saved: boolean
  suspended: boolean
}) {
  const [paused, pause] = useState(false)
  const [cursor, seek] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const [expanded, expand] = useState(false)
  const { events } = journal
  const live = inspect(journal)
  const count = cursor ?? events.length
  const current = inspect(journal, count)
  const entry = events[count - 1]
  const s = scenarios.find((t) => t.id === journal.scenario)!
  const last = receipt(journal, count)
  const offline = live.state === 'disconnected'
  const data = describe(entry)
  const progress = events.slice(0, count).filter((e) => e.kind === 'status').length / 5
  useEffect(() => {
    if (suspended || paused || live.action !== 'poll' || cursor !== null) return
    const timer = setTimeout(() => update(advance(journal)), 2000)
    return () => clearTimeout(timer)
  }, [journal, live.action, update, suspended, paused, cursor])
  useEffect(() => {
    if (cursor === null || !playing || suspended) return
    const timer = setTimeout(() => {
      if (cursor + 1 >= events.length) {
        seek(null)
        setPlaying(false)
      } else seek(cursor + 1)
    }, 1250)
    return () => clearTimeout(timer)
  }, [cursor, playing, suspended, events.length])
  function showEvent(index: number) {
    setPlaying(false)
    seek(index === events.length ? null : index)
  }
  return (
    <main className="frame run">
      <div className="runbar">
        <button className="quiet" onClick={back}>
          <ArrowLeft size={17} /> Back to missions
        </button>
        <span className="micro">{s.title} / Simulation</span>
      </div>
      {!saved && <p role="alert">Storage unavailable. Export the journal before leaving this tab.</p>}
      <section className="dash">
        <div className="telemetry">
          <div className="map">
            <RouteMap
              progress={progress}
              offline={current.state === 'disconnected'}
              refund={journal.scenario === 'refund'}
            />
          </div>
          <div className="readout">
            <div className="micro">
              {cursor !== null
                ? 'Event replay'
                : live.terminal
                  ? 'Mission complete'
                  : offline
                    ? 'Signal lost'
                    : 'Transfer in progress'}
            </div>
            <h1 aria-live="polite">
              {last ? (current.state === 'delivered' ? 'Delivered' : 'Refunded') : data.title}
            </h1>
            <p>
              {last
                ? Number(last.amount).toLocaleString('en-US') +
                  ' ' +
                  last.token +
                  ' on ' +
                  last.chain +
                  '. '
                : ''}
              {data.detail}
            </p>
            <div className="buttons">
              {cursor !== null ? (
                <>
                  <button className="primary" onClick={() => showEvent(events.length)}>
                    <RotateCcw size={17} />
                    Latest event
                  </button>
                  {live.terminal && (
                    <button
                      className="circle"
                      aria-label={playing ? 'Pause replay' : 'Play replay'}
                      onClick={() => setPlaying(!playing)}
                    >
                      {playing ? <Pause /> : <Play />}
                    </button>
                  )}
                </>
              ) : offline ? (
                <button
                  className="primary"
                  onClick={() => {
                    pause(false)
                    update(reconnect(journal))
                  }}
                >
                  <Wifi size={18} />
                  Reconnect
                </button>
              ) : live.terminal ? (
                <button
                  className="primary"
                  onClick={() => {
                    expand(true)
                    seek(1)
                    setPlaying(true)
                  }}
                >
                  <Play size={17} />
                  Replay trace
                </button>
              ) : (
                <>
                  <button className="primary" onClick={() => update(disconnect(journal))}>
                    <Unplug size={18} />
                    Kill connection
                  </button>
                  <button
                    className="circle"
                    aria-label={paused ? 'Resume' : 'Pause'}
                    onClick={() => pause(!paused)}
                  >
                    {paused ? <Play /> : <Pause />}
                  </button>
                  <button
                    className="circle"
                    aria-label="Next event"
                    onClick={() => update(advance(journal))}
                  >
                    <SkipForward />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
        <div className="metrics">
          <div>
            <span>Origin</span>
            <strong>
              {Number(s.sellAmount).toLocaleString('en-US')} {s.sellToken}
            </strong>
          </div>
          <div>
            <span>Submissions</span>
            <strong>{current.submissions}</strong>
          </div>
          <div>
            <span>Duplicates</span>
            <strong>{Math.max(0, current.submissions - 1)}</strong>
          </div>
          <div>
            <span>Connection</span>
            <strong>
              {current.state === 'disconnected' ? (
                <>
                  <WifiOff />
                  Offline
                </>
              ) : (
                <>
                  <CheckCircle2 />
                  Online
                </>
              )}
            </strong>
          </div>
        </div>
      </section>
      {live.terminal && (
        <div hidden={cursor !== null} className="checks">
          <Verify journal={journal} />
        </div>
      )}
      <section className="record">
        <div className="runbar">
          <h2>Event journal</h2>
          <button className="quiet" onClick={() => download(journal)}>
            <Download size={15} />
            Export journal
          </button>
        </div>
        <div className="stepper">
          <label htmlFor="playhead">
            Event {count} / {events.length}
          </label>
          <input
            type="range"
            min={1}
            max={events.length}
            id="playhead"
            value={count}
            disabled={events.length === 1}
            onChange={(e) => showEvent(+e.target.value)}
          />
        </div>
        <div className="log">
          {events.map((e, i) => (
            <button key={i} aria-pressed={i === count - 1} onClick={() => showEvent(i + 1)}>
              <span>+{String(e.at / 1000).padStart(2, '0')}s</span>
              <strong>{describe(e).title}</strong>
              <code>{e.kind === 'status' ? (e.failure?.status ?? e.status) : e.kind}</code>
            </button>
          ))}
        </div>
        <button className="toggle" aria-expanded={expanded} onClick={() => expand(!expanded)}>
          {expanded ? 'Hide' : 'Inspect'} event evidence {expanded ? '−' : '+'}
        </button>
        {expanded && (
          <Code
            value={JSON.stringify(
              {
                originTxHash: journal.originTxHash,
                quoteId: journal.quoteId,
                event: entry,
                decision: current,
                receipt: last,
              },
              null,
              2,
            )}
          />
        )}
      </section>
      <div className="checks">
        <EvmEvidence scenario={s} />
      </div>
    </main>
  )
}
