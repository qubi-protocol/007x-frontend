'use client'

import { useEffect, useId, useRef } from 'react'

const route =
  'M120 191 L167 176 C204 164 198 133 233 117 C276 97 315 118 344 153 C377 193 423 203 467 174 C514 143 529 94 584 95 C613 96 627 108 662 96'

// Each outline doubles as its district's coast and its street-grid clipping path.
const districts = [
  'M-10 -10 H329 L316 13 263 33 269 49 255 55 259 66 243 72 251 97 272 91 281 117 271 139 289 161 280 170 261 155 251 164 269 193 247 202 240 193 217 200 225 224 242 218 245 229 261 224 270 245 258 250 280 310 H-10Z',
  'M613 -10 L600 29 585 26 571 56 580 65 558 94 574 103 559 130 542 122 531 146 517 150 512 177 529 183 526 200 504 197 491 222 512 232 492 253 518 267 518 282 488 310 H623 Q642 267 662 232 L674 216 673 196 Q687 163 708 126 L719 86 763 -10Z',
  'M788 149 L810 146 V310 H680 L714 261 732 254 746 228 766 215 754 198 764 184 778 192 796 167 779 161Z',
]

const islands = [
  'M301 59 L370 41 386 56 363 71 326 80 305 77Z',
  'M395 42 L446 43 466 60 455 76 425 75 397 61Z',
  'M487 54 L527 63 534 80 509 84 476 72Z',
  'M312 262 L345 228 386 226 414 244 386 254 365 266 355 283 323 278Z',
  'M426 231 L457 217 479 232 468 249 443 262 415 257Z',
  'M305 191 L337 193 352 210 317 216 291 219Z',
]

const roads = [
  'M-8 69 L154 18 183 -12 M-9 129 L217 57 267 41 M57 -6 L129 221 166 313 M-8 270 L71 241 112 238 241 189 M-7 169 L176 110 250 89 M6 314 L264 231 M0 297 L70 268 208 225 199 181 M113 -16 L156 99 193 145 M165 311 L136 219 71 239',
  'M706 -8 Q657 83 641 130 T581 244 L555 313 M637 -6 L584 103 565 155 526 233 536 262 497 308 M739 -10 L698 81 679 128 Q620 225 594 314 M581 29 L732 78 M587 81 L704 130 M544 150 L675 202 M512 202 L649 256 M523 257 L621 296',
  'M800 173 Q766 238 692 311 M814 204 L775 244 751 288 753 310 M742 243 L816 286',
]

const highways = [
  'M-16 36 C38 26 85 13 152 39 S218 73 287 66 Q389 32 486 66 T590 70 Q641 57 681 -8',
  'M-9 221 Q69 181 79 119 C88 68 62 52 133 -10 M-9 267 Q57 240 125 261 C212 286 241 242 283 247 S357 224 396 245 Q430 270 472 240 T561 233 C660 266 685 118 811 89',
  'M598 310 C612 244 643 213 674 152 Q703 94 738 -4 M198 -10 Q235 71 223 128 C218 155 211 160 230 211 L267 310',
]

function usePosition(progress: number, offline: boolean, refund: boolean) {
  const path = useRef<SVGPathElement>(null)
  const marker = useRef<SVGGElement>(null)
  const trace = useRef<SVGPathElement>(null)
  const position = useRef<number | null>(null)
  const t = Math.max(0, Math.min(1, progress))
  const returning = refund && t >= 0.75
  const target = returning ? 3 * (1 - t) : t

  useEffect(() => {
    const curve = path.current,
      pin = marker.current,
      trail = trace.current
    if (!curve || !pin || !trail) return
    const length = curve.getTotalLength()
    const start = position.current ?? target
    const duration =
      offline || start === target || window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 0
        : 580
    const begin = performance.now()
    let frame: number
    function draw(now: number) {
      const phase = duration ? Math.min(1, Math.max(0, now - begin) / duration) : 1
      const fraction = start + (target - start) * (phase * phase * (3 - 2 * phase))
      position.current = fraction
      const at = fraction * length
      const p = curve!.getPointAtLength(at)
      const before = curve!.getPointAtLength(Math.max(0, at - 1))
      const after = curve!.getPointAtLength(Math.min(length, at + 1))
      const angle = (Math.atan2(after.y - before.y, after.x - before.x) * 180) / Math.PI
      pin!.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${angle + (returning ? 180 : 0)})`)
      trail!.setAttribute('stroke-dashoffset', String(1 - fraction))
      if (phase < 1) frame = requestAnimationFrame(draw)
    }
    draw(begin)
    return () => cancelAnimationFrame(frame)
  }, [target, returning, offline])
  return { path, marker, trace, returning }
}

export default function RouteMap({
  progress,
  offline,
  refund,
}: {
  progress: number
  offline: boolean
  refund: boolean
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const url = (key: string) => `url(#${id}-${key})`
  const { path, marker, trace, returning } = usePosition(progress, offline, refund)
  const pin = offline ? '#c9c2dc' : returning ? '#75ffea' : '#ffe476'
  const line = offline ? '#9b849e' : '#ff427c'

  return (
    <svg
      viewBox="0 0 800 300"
      role="img"
      aria-label={`Simulated route from Base to Arbitrum. ${offline ? 'Connection lost.' : returning ? 'Refund returning to Base.' : `${Math.round(progress * 100)}% through replay.`}`}
      style={{ display: 'block', width: '100%', height: 'auto', background: '#0d192e' }}
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <defs>
        <linearGradient id={id + '-sea'} x2="0.25" y2="1">
          <stop stopColor="#06465c" />
          <stop offset=".5" stopColor="#073849" />
          <stop offset="1" stopColor="#052638" />
        </linearGradient>
        <radialGradient id={id + '-shade'} r=".74">
          <stop offset=".45" stopColor="#0d0829" stopOpacity="0" />
          <stop offset="1" stopColor="#0a031b" stopOpacity=".72" />
        </radialGradient>
        <filter id={id + '-glow'} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <pattern
          id={id + '-streets'}
          width="80"
          height="53"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-18)"
        >
          <rect width="80" height="53" fill="#1a1a3e" />
          <path d="M2 2H20V10H2Z M36 3H51V20H36Z M3 29H25V45H3Z M56 28H76V36H56Z" fill="#2a254e" />
          <path
            d="M0 0H80 M0 0V53 M32 0V53 M54 0V53 M0 24H80 M0 12H32 M54 39H80 M20 24V53 M70 0V24"
            stroke="#494374"
            strokeWidth="1.6"
          />
          <path
            d="M5 6h9 M64 28h4 M7 32v5 M29 25h8"
            stroke="#cf74af"
            strokeOpacity=".45"
            strokeWidth="1.4"
          />
          <path d="M39 44h6 M58 6h4 M22 4v5" stroke="#6fa2c8" strokeOpacity=".63" strokeWidth="1.3" />
        </pattern>
        <pattern id={id + '-beach'} href={'#' + id + '-streets'} patternTransform="rotate(24)" />
        <pattern id={id + '-water'} width="57" height="41" patternUnits="userSpaceOnUse">
          <path d="M3 6h11 M29 32h6 M42 17h10" stroke="#56bdd2" strokeOpacity=".17" />
        </pattern>
        <pattern id={id + '-grid'} width="80" height="75" patternUnits="userSpaceOnUse">
          <path d="M0 75V0H80" stroke="#9ccbec" strokeOpacity=".2" strokeWidth="1.5" />
          <path d="M0 5V0H5 M80 70V75H75" stroke="#94cde4" strokeOpacity=".45" />
        </pattern>
        {districts.map((d, i) => (
          <clipPath key={i} id={id + '-land' + i}>
            <path d={d} />
          </clipPath>
        ))}
      </defs>

      <rect width="800" height="300" fill={url('sea')} />
      <rect width="800" height="300" fill={url('water')} />
      {[...districts, ...islands].map((d, i) => (
        <g key={i}>
          <path d={d} stroke="#1495a0" strokeOpacity=".16" strokeWidth="18" />
          <path d={d} stroke="#2697ab" strokeOpacity=".42" strokeWidth="6" />
          <path
            d={d}
            fill={url(i === 1 || i === 2 ? 'beach' : 'streets')}
            stroke="#539db0"
            strokeWidth="1.3"
          />
        </g>
      ))}
      {roads.map((d, i) => (
        <g key={i} clipPath={url('land' + i)}>
          <path d={d} stroke="#211736" strokeWidth="6" />
          <path d={d} stroke="#7b6496" strokeWidth="2.3" />
        </g>
      ))}
      <path
        d="M278 87l-7 -24m17 19-6 -21m18 17-6 -20M276 235l-5 -11m14 10-5 -13m14 11-4 -13m14 10-5 -13M526 280l-22 -10m9 17-19 -8"
        stroke="#716094"
        strokeWidth="3"
      />
      {highways.map((d, i) => (
        <g key={i}>
          <path d={d} stroke="#131633" strokeWidth="9" />
          <path d={d} stroke="#9280ac" strokeWidth="5.4" />
          <path d={d} stroke="#423864" strokeWidth="2.3" />
        </g>
      ))}
      <path
        d="M273 147Q317 151 336 170T419 216M480 118L549 69 M561 212L576 156 606 135"
        stroke="#65c6dc"
        strokeDasharray="2 7"
        strokeOpacity=".45"
      />
      <rect width="800" height="300" fill={url('grid')} />
      <rect width="800" height="300" fill={url('shade')} />
      <g fill="#d0f5fc" opacity=".62" fontFamily="var(--mono), monospace" fontSize="12" letterSpacing="3">
        <text x="397" y="110" textAnchor="middle" transform="rotate(9 397 110)">
          BISCAYNE BAY
        </text>
        <text x="753" y="33" textAnchor="middle" fontSize="15">
          N
        </text>
        <path d="M752 42L760 65 752 60 744 65Z" />
      </g>

      <path ref={path} d={route} stroke="#0f0924" strokeWidth="17" />
      <path d={route} stroke={line} strokeWidth="13" opacity=".82" filter={url('glow')} />
      <path d={route} stroke={line} strokeWidth="4.5" strokeOpacity=".55" />
      <path
        ref={trace}
        d={route}
        pathLength="1"
        strokeDasharray="1 1"
        strokeDashoffset="1"
        stroke={line}
        strokeWidth="9"
      />
      <path d={route} stroke={pin} strokeWidth="3.5" strokeDasharray="10 9" />
      {[
        [120, 191],
        [662, 96],
      ].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <circle r="21" stroke="#d9eeff" strokeWidth="1.5" opacity=".65" />
          <circle r="15" fill="#160f2e" stroke="white" strokeWidth="3" />
          <circle r="8" fill={i === 0 ? '#4189ff' : '#55d4ff'} />
        </g>
      ))}
      <g
        fill="#fffdf7"
        stroke="#100c27"
        strokeWidth="9"
        paintOrder="stroke"
        fontFamily="var(--display), sans-serif"
        fontSize="38"
        textAnchor="middle"
      >
        <text x="112" y="155">
          BASE
        </text>
        <text x="661" y="164">
          ARBITRUM
        </text>
      </g>
      <g ref={marker} transform="translate(120 191)">
        <circle r="20" fill={pin} opacity=".7" filter={url('glow')} />
        <path d="M19 0L-13 -12 -8 0 -13 12Z" stroke="#1a0e2b" strokeWidth="7" fill={pin} />
        <path d="M19 0L-13 -12 -8 0 -13 12Z" stroke="white" strokeWidth="2" />
      </g>
    </svg>
  )
}
