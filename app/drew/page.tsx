import type { Metadata } from 'next'
import { ArrowUpRight, ArrowDown } from 'lucide-react'
import Brand from '../Brand'
import Recovery from './Recovery'
import Role from './Role'
import Release from './Release'
import styles from './case.module.css'

export const metadata: Metadata = {
  title: 'Drew Raines · 007X for API Products',
  description:
    'Follow one stalled transfer to its receipt in two clicks. See how I built the Rust engine, TypeScript SDK and recovery API.',
  openGraph: { images: ['/retry.webp'] },
}

export default function Drew() {
  return (
    <main className={styles.page}>
      <div className={styles.hero}>
        <div className={styles.wrap}>
          <div className={styles.bar}>
            <a href="/" aria-label="007X simulator">
              <Brand />
            </a>
            <a href="https://github.com/qubi-protocol/007x" target="_blank" rel="noreferrer">
              Source code <ArrowUpRight size={16} />
            </a>
          </div>
          <div className={styles.grid}>
            <div className={styles.intro}>
              <div className={styles.eyebrow}>
                <i /> 0x · API Products case study
              </div>
              <h1>
                Drew <em>Raines</em>
              </h1>
              <p>I built 007X to track a stalled transfer so the sender can avoid paying twice.</p>
              <div className={styles.byline}>30+ years building software · Rust & TypeScript</div>
              <div className={styles.jumps}>
                <a className={styles.jump} href="#role">
                  See how my work fits the role <ArrowDown size={16} aria-hidden="true" />
                </a>
                <a
                  className={styles.jump}
                  href="https://github.com/qubi-protocol/007x/blob/44d11bd39a84e1fa33c9e1e27783042402cef377/docs/release-review.md"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  See all 7 verified engineering checks <ArrowUpRight size={16} aria-hidden="true" />
                </a>
              </div>
            </div>
            <Recovery />
          </div>
        </div>
      </div>
      <div className={styles.wrap}>
        <section id="role" className={styles.work} aria-labelledby="role-heading">
          <div className={styles.about}>
            <div className={styles.eyebrow}>
              <i /> 0x · Senior Software Engineer, API Products
            </div>
            <h2 id="role-heading">How my work fits</h2>
            <p>Choose a requirement to see the work behind it.</p>
            <div className={styles.links}>
              <a href="#release">
                Trace the USDC payment <ArrowDown size={16} aria-hidden="true" />
              </a>
              <a href="/#tour">
                Take the full tour <ArrowUpRight size={16} />
              </a>
              <a href="/recovery">
                What if recovery fails? <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
          <Role />
        </section>
        <Release />
        <section className={styles.background} aria-label="Background and research">
          <div>
            <h2>From Solana to 0x</h2>
            <p>
              I met members of the 0x core team at NYC Blockchain Week in 2018. I later built Veyro’s SDK
              and CLI on Solana for delegated spending and safe retries. I applied those lessons to
              cross-chain transfers in 007X.
            </p>
            <a href="https://github.com/veyro-real/.github/blob/8f97e10afddb6210c2634938dcb7b6c75e70e281/profile/README.md">
              Read the Veyro design <ArrowUpRight size={16} />
            </a>
          </div>
          <div>
            <h2>Post-quantum checks with qubi</h2>
            <p>
              I integrated the qubi SDK to sign the list of files and protect the encryption key for each
              report. The server checks the original and a changed copy. My separate zero-knowledge
              research demo shows verification results for two archived proofs.
            </p>
            <div className={styles.links}>
              <a href="/#incident">
                Audit a report <ArrowUpRight size={16} />
              </a>
              <a href="/#proof">
                Compare archived proofs <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
        </section>
        <div className={styles.end}>007X · Simulated recovery and a read-only historical transfer · No wallet required</div>
      </div>
    </main>
  )
}
