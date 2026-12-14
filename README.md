# 007X · Cross-chain recovery simulator

[<img src="https://github.com/qubi-protocol.png?size=48" alt="" width="22" height="22" align="absmiddle"> **qubi-protocol**](https://github.com/qubi-protocol) · [Protocol & SDK](https://github.com/qubi-protocol/007x) · [Express API](https://github.com/qubi-protocol/007x-backend) · **Simulator**

[![Verify 007x-frontend](https://github.com/qubi-protocol/007x-frontend/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/qubi-protocol/007x-frontend/actions/workflows/verify.yml)

[**Try Drew Raines’s two-click walkthrough**](https://007x-frontend.vercel.app/drew) · [Match the work to API Products](https://007x-frontend.vercel.app/drew#role) · [Read the design review](https://github.com/qubi-protocol/007x/blob/main/docs/design-review.md)

Select **Reconnect**. The original transfer went through on Base, but the final step on Arbitrum ran out of gas. Select **Check retry**. The receipt shows 250,000 simulated USDC delivered with one submission. The wallet only resumes tracking. The simulation models 0x retrying the destination call.

Choose **Check with API** to compare that step with the server. After delivery, choose **Audit report with qubi** to see whether the server detects a one-byte change to the encrypted copy.

Under **How my work fits**, choose a section of the role and open a requirement. Try **Build a trading API** for a live request, **Investigate a stuck transfer** for the event history, or **Understand EVM approvals and gas** for a clickable spending limit. The timing example measures one browser check. The bridge rollout and shared quota are proposals.

```mermaid
sequenceDiagram
    autonumber
    actor You
    participant App as Wallet demo
    participant SDK as Recovery rules
    participant API as Express API
    participant Q as qubi SDK
    You->>App: Reconnect
    App->>SDK: Follow the saved tracking number
    SDK-->>App: Last step ran out of gas
    App-->>You: 0x is retrying delivery
    You->>App: Check retry
    App->>SDK: Read the next saved event
    SDK-->>App: Delivered with one submission
    App-->>You: Show the simulated receipt
    opt Check with API at any step
        You->>App: Compare this step
        App->>API: Send events seen so far
        API-->>App: Return the server replay
        alt Same result
            App-->>You: Confirm the match
        else Different result
            App-->>You: Warn and keep the local result
        end
    end
    opt Audit after delivery
        You->>App: Check the report
        App->>API: Rebuild from simulated events
        API->>Q: Test the original and a changed copy
        Q-->>API: Original opens and the change fails
        API-->>App: Return the report and audit
        App-->>You: Enable download after verification
    end
```

**[Take the guided tour](https://007x-frontend.vercel.app/#tour) · [Open the incident desk](https://007x-frontend.vercel.app/#incident) · [Start a mission](https://007x-frontend.vercel.app/) · [Explore the API](https://007x-backend.vercel.app/)**

Your connection drops just after you send a transfer. Did the money arrive? In 007X, you can interrupt a simulated transfer, reload the page and follow the original transaction to its destination. All funds and transactions are fictional. No wallet, account or API key is needed.

[![The Missing Million mission selector with a simulated transfer from Base to Arbitrum](docs/mission.jpg)](https://007x-frontend.vercel.app/)

## If the retry fails

[Open the recovery desk](https://007x-frontend.vercel.app/recovery). Start with a permanent failure. Copy the 0x reference, open **API details**, and compare the provider reference with the separate request ID. Switch to [xBridge](https://007x-frontend.vercel.app/recovery?case=xbridge) to see why support can also be the right choice while an outcome is still open.

The [ten examples](app/recovery/cases.ts) all use simulations. The [browser tests](tests/recovery.spec.ts) cover stale responses, invalid results and support handoffs. The xBridge example checks the same transfer again after five seconds and then ten seconds. If the status persists, the transfer stays open and the support reference remains visible. Select a later delivery or failure to see how tracking ends.

## Check the live release

[Browser engine fingerprint](https://007x-frontend.vercel.app/drew#release) · [API fingerprint](https://007x-backend.vercel.app/health) · [Signed artifacts](https://github.com/qubi-protocol/007x/releases/tag/v0.1.3) · [Independent historical transfer](https://github.com/qubi-protocol/007x/blob/main/docs/evm-transfer.md)

The [release check](scripts/check-recovery.mjs) reads the browser's hash of the instantiated WebAssembly module and compares it with the API and the authenticated manifest. It requires the expected frontend commit and [pinned backend commit](release-api.json). Each response must come from that backend revision. It exercises the two-click flow, checks the ten live API answers, runs one real qubi audit, downloads the report and recalculates the digest. A separate plain diagnosis must agree.

```sh
npm ci
npx playwright install chromium
node scripts/verify-release.mjs vendor release.lock.json --installed
node scripts/check-recovery.mjs --frontend-revision "$(git rev-parse HEAD)" --backend-revision "$(node -p "require('./release-api.json').revision")"
```

For maintainers, [the paired release command](scripts/deploy-pair.mjs) is `node scripts/deploy-pair.mjs ../backend` from the frontend checkout. It requires authenticated GitHub and Vercel CLIs and two clean, linked main branches with dependencies installed. It checks the pins, deploys the API and browser, and then dispatches [the deployed check](.github/workflows/deployed.yml). A failed check exits nonzero. The workflow also listens for successful GitHub production deployment events and publishes the captured evidence in its summary and artifact.

## Walk through a failed delivery

The [incident desk](https://007x-frontend.vercel.app/#incident) opens on **Second Chance** at step 7. A transfer appears to have failed. Should the sender try again? Use the three step buttons to see what the tracker knew at each point.

1. **Step 3.** The connection drops. **Submissions** shows 1. The tracker has no receipt yet, so the outcome is unknown.
2. **Step 7.** Tracking has resumed. The call on Arbitrum ran out of gas, and a retry is already underway. Expand **Evidence** to see the event behind that diagnosis.
3. **Step 8.** The receipt shows **250,000 USDC delivered on Arbitrum**. The submission count stays at 1. The evidence still points to step 7 because that event explains why the retry happened.
4. Select **Audit report with qubi**. The browser sends only the simulated events through the selected step and their transfer identifiers. The server rebuilds the report, encrypts it, recovers the original bytes and checks that changing one encrypted byte causes rejection.
5. Once **Report verified** appears, open **View audit evidence** to see the report’s digital fingerprint. Select **Download report** to save `007x-retry-step-8-report.json`. The file contains the readable report and audit result. The check covers the report and cannot establish that funds moved on a blockchain.

If the optional audit is throttled or unavailable, the desk requests a diagnosis through `POST /v1/diagnose`. When the report and digest match the local replay, **Download plain diagnosis** saves the evidence without an audit result. The desk respects the server’s `Retry-After` delay. [Inspect the paired HTTP responses](https://github.com/qubi-protocol/007x-backend/blob/main/docs/diagnosis.json).

### How the incident desk checks your report

```mermaid
sequenceDiagram
  autonumber
  actor You
  participant Desk as Incident desk
  participant Local as Browser SDK
  participant API as Express API
  participant Server as Server SDK
  participant Qubi as qubi SDK
  You->>Desk: Select a step
  Desk->>Local: Investigate events through this step
  Local-->>Desk: Diagnosis, timings and any receipt
  Desk-->>You: Show evidence and next action
  You->>Desk: Audit report with qubi
  Desk->>Desk: Hash the local report
  Desk->>API: POST /v1/incidents with the journal
  API->>Server: Validate events and rebuild the report
  Server-->>API: Report for the same step
  alt Audit throttled or unavailable
    API-->>Desk: 429 with Retry-After or 503
    Desk->>API: POST /v1/diagnose with the same journal
    API-->>Desk: Report and SHA-256
    Desk->>Desk: Compare the full report and its digest
    Desk-->>You: Offer a plain download only on a match
  else Audit available
    API->>Qubi: Seal, audit, reopen and test a changed byte
    Qubi-->>API: Audit result and batch digest
    API-->>Desk: Rebuilt report, SHA-256 and audit result
    alt Reports and digests match and audit passes
      Desk-->>You: Report verified
      You->>Desk: Download report
      Desk-->>You: Plain JSON with audit evidence
    else A check fails
      Desk-->>You: Keep the local diagnosis and show the error
    end
  end
```

The [qubi audit](https://007x-frontend.vercel.app/#qubi) checks a complete sample journal. The [archived qubi V14 public replay result](https://007x-frontend.vercel.app/#proof) comes from a separate [research experiment](https://github.com/qubi-protocol/protocol/tree/main/research/v14). Neither simulator audit generates a public proof.

## Interrupt a transfer yourself

1. Open **The Missing Million** and select **Start mission**.
2. Press **Kill connection** while the transfer is in progress. This pauses the simulation’s status checks. Leave your device online.
3. Refresh the page and select **Reconnect**. Look for **Delivered**, **1** submission and **0** duplicates.
4. Select **Replay trace**. Move the slider back to the interruption and open **Inspect event evidence**. The receipt appears only once the transfer has settled.

Move the slider to the final event and select **Run qubi audit** to check the event journal from your own simulation.

## Three outcomes to investigate

| Mission | What happened? | What to look for |
| --- | --- | --- |
| **The Missing Million** | The tracker lost contact during a 1,000,000 USDC transfer from Base. | The original transaction delivers on Arbitrum. Reconnecting adds no second submission. |
| **Wrong Currency?** | The route exchanged 25 WETH for USDC before the bridge expired. | The refund returns 75,000 USDC on Base. The bridge returns the asset it received. |
| **Second Chance** | The destination call ran out of gas. | A retry is pending before 250,000 USDC arrives on Arbitrum. The user signs nothing else. |

Use **Export journal** to save a run before choosing **Back to missions**. Returning to the mission list clears the active run and keeps completion marks. Reload recovery depends on local browser storage.

## How the simulator works

The [Next.js app](app/page.tsx) runs the [007X TypeScript SDK and Rust engine](https://github.com/qubi-protocol/007x) in the browser. The [Express service](https://github.com/qubi-protocol/007x-backend) runs a second copy of the same engine. The simulator models [0x cross-chain status](https://docs.0x.org/cross-chain/cross-chain-api/key-concepts/tracking-transaction-status) and [recovery behavior](https://docs.0x.org/cross-chain/cross-chain-api/key-concepts/handling-failures-and-recovery) using scripted observations. It never sends a trade to 0x.

```mermaid
flowchart TB
  subgraph APP["1 · Next.js client"]
    direction TB
    Pick["Select a mission"]
    Start["Start a transfer"]
    Controls["Advance, disconnect or reconnect"]
    Desk["Incident desk · Choose scenario and step"]
    Start --> Controls
    EVM["Check sample ERC-20 allowance and gas"]
    Pick --> Start
    Start -.->|Separate example| EVM
  end

  subgraph SDK["2 · TypeScript SDK in the browser"]
    direction TB
    Saved[("Browser storage")]
    Create["Record one submission"]
    Append["Append status or connection event"]
    Restore["Validate saved events and identifiers"]
    Journal["Versioned transfer journal"]
    Export["Download journal.json"]
    Cursor["Select the latest event or scrub back"]
    Create --> Journal
    Append --> Journal
    Restore --> Journal
    Journal -->|Export| Export
    Journal --> Cursor
    Journal -->|Save| Saved
    Saved -->|Reload| Restore
  end
  APP -->|Mission events or built-in replay| SDK

  subgraph RUST["3 · Local evaluation and React rendering"]
    direction TB
    Check["Rust via WebAssembly checks order and submissions"]
    Decision{"What does the evidence show?"}
    Offline["Disconnected · Wait for reconnect"]
    Pending["In progress · Keep tracking"]
    Done["Delivered or refunded"]
    Receipt["SDK reads settled asset, chain and amount"]
    View["Update map, counters and event details"]
    Incident["Report cause, evidence, timings and next action"]
    Check --> Decision
    Decision --> Offline --> View
    Decision --> Pending --> View
    Decision --> Done --> Receipt --> View
    Decision --> Incident
  end
  SDK -->|Events through selected step| RUST

  subgraph VERIFY["4 · Browser journal checks"]
    direction LR
    Sample["Built-in replay from the qubi dialog"]
    Canonical["Serialize compact journal or incident report"]
    Hash["Compute SHA-256 locally"]
    Sample --> Canonical --> Hash
  end
  RUST -->|Completed run or selected incident step| VERIFY

  subgraph API["5 · Express service on Node.js 26"]
    direction LR
    subgraph CHECKS["Replay · automatic"]
      direction TB
      Inspect["POST /v1/inspect"]
      Replay["Validate and replay with the same Rust rules"]
      Report["Return decision, receipt and SHA-256"]
      Inspect --> Replay --> Report
    end
    subgraph PROTECT["qubi · on demand"]
      direction TB
      Audit["POST /v1/qubi"]
      Investigate["POST /v1/incidents"]
      Plain["POST /v1/diagnose"]
      Rebuild["Rebuild report from observed events"]
      Limit["Check audit budget"]
      Approve["Sign inventory with ML-DSA-65"]
      Seal["Seal for the ML-KEM-768 recipient"]
      Audit --> Limit
      Investigate --> Rebuild
      Plain --> Rebuild
      Rebuild -->|Plain| Diagnosis["Return full report and SHA-256"]
      Rebuild -->|Audit| Limit
      Limit -->|Slot available| Approve --> Seal
    end
    subgraph CHALLENGE["qubi · verification"]
      direction TB
      Open["Audit with recipient key and reopen"]
      Compare["Compare recovered bytes"]
      Tamper["Reject a one-byte ciphertext change"]
      Result["Return audit summary and digests"]
      Open --> Compare --> Tamper --> Result
    end
    CHECKS ~~~ PROTECT
    Seal --> Open
  end
  VERIFY -->|Send journal only| API

  subgraph REVIEW["6 · Browser comparison"]
    direction TB
    Verify["Match local decision, receipt and digest"]
    Confirm["Check journal or report digest and audit results"]
    Download["Download verified incident report as JSON"]
    Display["Show check details or a retry option"]
    Verify --> Display
    Confirm --> Display
    Confirm -->|Matching incident report| Download
  end
  API -->|Replay or audit result| REVIEW

  classDef layer fill:#f1f4fb,stroke:#93a4c3,color:#172544
  class APP,SDK,RUST,VERIFY,API,REVIEW layer
  classDef group fill:#ffffff,stroke:#b4bfd5,color:#273651
  class CHECKS,PROTECT,CHALLENGE group
  classDef evidence fill:#192942,stroke:#8db7de,color:#edf5ff
  classDef action fill:#332439,stroke:#ed8eb6,color:#fff0f8
  classDef outcome fill:#12332e,stroke:#62c9b2,color:#e2fff6
  class Saved,Journal,Cursor,Receipt,Canonical,Hash evidence
  class Pick,Controls,Desk,Decision,Inspect,Audit,Investigate action
  class Done,Report,Result,Display,Incident,Download outcome
```

### Follow one recovery

The journal identifies a transfer with `originChain`, `originTxHash` and `quoteId`. A disconnect changes what the client can observe. The engine preserves the last known transfer state.

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant App as Browser
  participant Store as Local storage
  participant SDK as SDK and Rust engine
  User->>App: Start mission
  App->>SDK: Create journal
  SDK-->>App: One origin submission
  App->>Store: Save identifiers and events
  User->>App: Kill connection
  App->>Store: Save disconnected event
  User->>App: Reload
  Store-->>App: Saved journal
  App->>SDK: Validate and restore
  SDK-->>App: Wait for reconnect
  User->>App: Reconnect
  App->>SDK: Resume the original transfer
  alt Delivery confirmed
    SDK-->>App: Destination receipt
  else Refund confirmed
    SDK-->>App: Recovered token, chain and amount
  end
```

### Inspect the timeline

Open **Console** to step through the selected mission’s built-in replay. Its eight events follow a fixed simulation clock. Interactive runs can have different event counts because you choose when to disconnect.

```mermaid
timeline
  title The Missing Million · Built-in replay
  Events 1–2 : 0s · Submission saved
             : 2s · Origin pending
  Events 3–4 : 4s · Connection lost
             : 6s · Tracking resumed
  Events 5–6 : 8s · Origin confirmed
             : 10s · Bridge pending
  Events 7–8 : 12s · Bridge pending
             : 14s · Delivery confirmed
```

Compare [event 3](https://007x-backend.vercel.app/v1/replay/million?step=3) with [event 8](https://007x-backend.vercel.app/v1/replay/million?step=8). The submission count stays at one. The first response has a null receipt. The last carries the destination amount and hash.

## Verify an exported run

**Export journal** saves the events from a mission. **Download report** in the [incident desk](app/Incident.tsx) saves a larger file containing the journal, diagnosis, metrics, decision, receipt and audit evidence. The [incident endpoint](https://github.com/qubi-protocol/007x-backend/blob/main/src/index.ts) accepts only the journal. Its SHA-256 digest covers the compact UTF-8 JSON of the rebuilt `report` object, excluding the request ID and audit result.

The browser automatically compares a completed simulation with the server replay. To repeat that check from the directory containing your exported `journal.json`, run the following command.

```sh
curl -fsS https://007x-backend.vercel.app/v1/inspect \
  -H 'Content-Type: application/json' --data-binary @journal.json
```

- **Replay.** The [browser verifier](app/Verify.tsx) compares the decision, receipt and SHA-256 digest of the reconstructed, compact journal. Use the [OpenAPI schema](https://007x-backend.vercel.app/openapi.json) or inspect the same file with the [CLI and MCP tools](https://github.com/qubi-protocol/007x/blob/main/docs/tools.md). The local mission still works if the service is unavailable.
- **qubi.** The [server audit](https://github.com/qubi-protocol/007x-backend/blob/main/src/qubi.ts) uses the [qubi research SDK](https://www.npmjs.com/package/@qubi-protocol/sdk/v/0.1.2) with ML-DSA-65 owner signatures and ML-KEM-768 recipient key encapsulation. The server receives the validated simulation in plaintext over HTTPS and generates fresh keys per request. The journal digest stays the same across audits. The encrypted batch digest changes. This local witness audit establishes no public zero-knowledge proof or on-chain settlement.
- **EVM evidence.** Expand [EVM evidence](app/EvmEvidence.tsx) beneath the journal. Compare an exact [ERC-20 approval](https://eips.ethereum.org/EIPS/eip-20) with an allowance one base unit above the limit. A separate synthetic receipt illustrates `gasUsed × effectiveGasPrice` for L2 execution, excluding [other Base fees](https://docs.base.org/base-chain/network-information/network-fees).

## How qubi public proof replay works

The [live audit](https://007x-frontend.vercel.app/#incident) calls the SDK in Express. The [public replay](https://007x-frontend.vercel.app/#proof) displays a separate result produced by [the pinned native verification script](scripts/replay-proof.mjs). Run <code>node scripts/replay-proof.mjs</code> from the frontend checkout with Node 26, Git, Rust and Cargo. See [the reproduction guide](https://github.com/qubi-protocol/007x/blob/main/docs/proof.md) for the scope and assumptions.

```mermaid
sequenceDiagram
    autonumber
    actor Reader as Reviewer
    participant Runner as Replay script
    participant Archive as Public V14 files
    participant Host as TypeScript host
    participant Rust as RISC Zero verifier
    Reader->>Runner: Reproduce the public replay
    Runner->>Archive: Check pinned revision and file hashes
    Archive-->>Runner: Public inputs, guest program and receipts
    Runner->>Host: Reconstruct the two statements
    Host->>Rust: Prepare pinned ML-KEM public key
    Rust-->>Host: Public preprocessing
    loop Generic and grouped receipts
        Host->>Host: Check enrollment and owner approval
        Host->>Rust: Compare receipt with delivery journal
        alt Original statement
            Rust->>Rust: Verify pinned guest and proof
            Rust-->>Host: Accept
        else Alternate statement
            Rust-->>Host: Reject journal mismatch
        end
    end
    Host-->>Runner: Two acceptances and two rejections
    Runner-->>Reader: Compare with published replay record
```

## Run locally

Use Node.js 26 and npm. The paired packages in `vendor/` come from [the protocol build](https://github.com/qubi-protocol/007x/blob/main/scripts/package-sdk.sh). The npm lockfile pins both archives.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The default verifier is the deployed API. For a local backend, set `NEXT_PUBLIC_API_URL=http://127.0.0.1:4100` before starting development or building for production. This URL is public. Keep credentials out of it.

```sh
npm run build
npx playwright install chromium
npm run test:e2e
```

[Playwright](playwright.config.ts) starts the production app on port 3045 and checks desktop and mobile flows. Set `BASE_URL` to test an existing deployment or `CHROMIUM_PATH` to select a browser binary. For Vercel, use the Next.js preset at the repository root. See [art direction](ARTWORK.md) for the illustration prompts.
