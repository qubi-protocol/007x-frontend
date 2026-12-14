export default function Brand() {
  return (
    <svg viewBox="0 0 162 48" aria-label="007X" role="img" className="brand">
      <g transform="translate(12 3) skewX(-15)" fill="currentColor" fillRule="evenodd">
        {[0, 38].map((x) => (
          <path
            key={x}
            transform={'translate(' + x + ')'}
            d="M10 0H28Q37 0 37 10V32Q37 42 27 42H10Q0 42 0 32V10Q0 0 10 0ZM16 10Q13 10 13 14V28Q13 32 16 32H21Q24 32 24 28V14Q24 10 21 10Z"
          />
        ))}
        <path d="M77 0H112V10L95 42H79L97 11H77ZM77 16H101V21H77Z" />
        <path
          fill="#ff548d"
          d="M111 0H127L133 12L141 0H157L140 21L153 42H136L130 30L121 42H105L122 21Z"
        />
      </g>
    </svg>
  )
}
export function Network({ chain }: { chain: string }) {
  return (
    <span className="network">
      {chain === 'Base' ? (
        <svg viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="12" fill="#235aff" />
          <path fill="#fff" d="M12 4a8 8 0 1 1-7.96 8.82H13v-1.64H4.04A8 8 0 0 1 12 4" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24">
          <path
            d="M12 1 22 6.6v10.8L12 23 2 17.4V6.6Z"
            fill="#213345"
            stroke="#93b5d7"
            strokeWidth="1.5"
          />
          <path d="m4.4 17 5-10h3l-5.7 11.5Zm3.2 2 6-12h3L10 20.4Z" fill="white" />
          <path d="m12.8 16.4 2 4 2.3-1.4-3-5.5Zm2-4 3.1 6 2.2-1.4-4-7.6Z" fill="#31a9f9" />
        </svg>
      )}
      {chain}
    </span>
  )
}
