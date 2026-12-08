# crypto-lab-shor

## What It Is

Shor's algorithm (Peter Shor, 1994) is a quantum algorithm that factors integers in polynomial time O((log N)³), so RSA, ECC, and all discrete-logarithm-based cryptosystems would be vulnerable to a sufficiently large fault-tolerant quantum computer. This demo models the complete teaching pipeline — classical pre-checks, modular exponentiation period finding, a windowed Quantum Fourier Transform probability shape, continued fraction extraction, and GCD-based factor recovery — entirely in the browser with no backends. The QFT sampler covers all `r` peak neighbourhoods but keeps only offsets within ±4 and treats those neighbourhoods as equally likely; it is an explicitly bounded classical approximation: the demo holds no quantum state at any point, full or partial. The security model it threatens is asymmetric public-key cryptography; it does not threaten symmetric ciphers or hash functions beyond Grover's quadratic speedup.

Beyond executing the steps, the demo is built to teach the two leaps that make Shor click: **why knowing the period `r` factors `N`** (an always-visible explainer walks `aʳ ≡ 1 → (a^(r/2)−1)(a^(r/2)+1) ≡ 0 → gcd(a^(r/2)±1, N)`, with the actual numbers from your run substituted in), and **why the QFT concentrates probability at multiples of `Q/r`** (animated *phasor wheels* draw the rotating phase of each comb entry so you can watch them constructively add at `k·Q/r` and cancel elsewhere — the real interference `|Σ eⁱᶲ|²`, not a pre-plotted curve). Every quantum step is labelled **(classically simulated)** so a browser demo can teach a quantum algorithm without ever implying real quantum speedup.

## Exhibits

1. **Two "aha" explainers** (always visible) — *why the period factors N* and *why the QFT peaks at k·Q/r*; explainer 1 fills in the live `a, r, a^(r/2)`, and both gcds from your factorisation the moment factors are found.
2. **Algorithm step log** — every classical and (classically simulated) quantum step, with stage banners that pace the reveal: periodicity → QFT → recovery. The gcd "Factors found" step is highlighted as the conceptual payoff.
3. **Period table** — the bar chart of `f(x) = aˣ mod N` showing the repeating pattern of period `r`.
4. **Windowed QFT probability shape + phasor wheels** — bounded windows around `k·Q/r`, plus clock-hand phasors you can retune to an on-peak or off-peak frequency to *see* the interference that creates the peaks.
5. **Continued-fraction extraction** — captioned to explain that the noisy `m/Q` is turned back into the clean period `r`; the winning convergent row is linked by colour to the sampled QFT point.
6. **RSA Impact panel** — classical-vs-quantum complexity on a true log₁₀ axis, quantum resource estimates for real key sizes, and what survives Shor.

## When to Use It

- **Understanding why RSA and ECC are vulnerable** — the demo walks through the period-finding insight that connects modular arithmetic to quantum phase estimation, making the threat concrete rather than abstract.
- **Teaching the QFT-to-period pipeline** — students can see the QFT probability distribution peaks, the continued fraction convergents, and the a^r ≡ 1 (mod N) verification step by step.
- **Comparing classical vs. quantum factoring complexity** — the built-in RSA Impact panel shows the exponential-to-polynomial gap between GNFS and Shor for real key sizes.
- **Motivating post-quantum migration** — the dated resource table compares conditional RSA-2048 circuit estimates without assigning a Q-Day year.
- **Do NOT use this as a real factoring tool** — the browser simulation handles N < 10,000; real quantum advantage requires fault-tolerant quantum hardware that does not yet exist at the required scale.

## Live Demo

**[systemslibrarian.github.io/crypto-lab-shor](https://systemslibrarian.github.io/crypto-lab-shor/)**

Enter any composite integer N (4–9999), pick a preset, or type your own. Press **Run Shor's Algorithm** to watch the four-stage pipeline execute with animated step logs, a period table bar chart, QFT probability distribution visualization, and continued fraction convergent table. The RSA Impact panel shows factoring complexity comparisons and quantum resource estimates for real-world key sizes.

## What Can Go Wrong

- Period finding fails when the recovered period `r` is odd or yields a^(r/2) ≡ -1 (mod N) — those cases produce only trivial factors and force a restart with a new base. A random base `a` that happens to share a factor with N is the opposite: gcd(a, N) is already a non-trivial factor, so the run succeeds there and then with no quantum step at all (the step log calls it "Lucky GCD").
- The QFT measurement is probabilistic: a run can land on a peak that does not reveal the true period, so several runs may be needed.
- Continued-fraction convergents can return a divisor of the period rather than the period itself, which is why the a^r ≡ 1 (mod N) check is required before trusting a result.
- The simulation never holds a quantum state at all: it finds the period by direct classical search and then samples the bounded closed-form QFT peak model described above, which is why it only reaches small N (the demo caps at N < 10,000) — it is not a quantum computer.
- Misreading the threat scope: on a large fault-tolerant quantum computer, Shor would solve factoring and discrete log (RSA, ECC, classical DH), but it does not threaten symmetric ciphers or hashes beyond Grover's quadratic speedup.

## Real-World Usage

- It is the central reason NIST standardized post-quantum schemes (FIPS 203/204/205) to replace RSA and ECC.
- It motivates "harvest now, decrypt later" risk modeling, where traffic captured today could be decrypted once a large fault-tolerant quantum computer exists.
- It is the benchmark target for quantum hardware and resource-estimation research (logical qubit counts and error-correction overhead to factor RSA-2048).
- It informs cryptographic-agility and key-rotation planning for systems with long confidentiality lifetimes.

## How to Run Locally

```bash
git clone https://github.com/systemslibrarian/crypto-lab-shor
cd crypto-lab-shor
npm install
npm run dev
npm test           # arithmetic + Shor engine unit tests
npm run test:e2e   # Playwright: functional claims + WCAG 2.1 AA gate
```

`npm run test:e2e` (and `test:a11y`, the same run) builds first and serves the production
bundle, so what is driven is what ships.

**Functional browser gate:** `e2e/claims.spec.ts` drives the built page and asserts the
numbers each panel puts on screen — checked against each other and against the modular
arithmetic redone inside the test, not against constants. The factors in the result banner
must multiply to N and must be the two gcds the live explainer derived, whose `a^(r/2)` is
recomputed from the base and period it names; the period chart's bars must genuinely be
`a^x mod N` and must repeat with exactly the period its heading claims, with r the *least*
such period; the QFT peaks must sit at `k·Q/r` with exactly one bar marked as the
measurement everything else names; the phasors must sum to the full hand count on-peak and
collapse off it; and the convergent the table crowns must be the first denominator that
really satisfies `a^r ≡ 1 (mod N)`. Every non-quantum path is asserted to reach its state
*and* name its cause — even N, perfect powers, primes, out-of-range input, and each retry
reason. Uncaught page exceptions fail the run.

## Related Demos

- [crypto-lab-grover](https://systemslibrarian.github.io/crypto-lab-grover/) — the other landmark quantum attack, applying amplitude amplification to symmetric key search.
- [crypto-lab-rsa-forge](https://systemslibrarian.github.io/crypto-lab-rsa-forge/) — the RSA primitive Shor would threaten on a large fault-tolerant quantum computer, shown with its classical attacks.
- [crypto-lab-harvest-vault](https://systemslibrarian.github.io/crypto-lab-harvest-vault/) — harvest-now-decrypt-later and Q-Day timelines that follow directly from Shor.
- [crypto-lab-pq-families](https://systemslibrarian.github.io/crypto-lab-pq-families/) — the post-quantum families standardized to resist Shor.
- [crypto-lab-bb84](https://systemslibrarian.github.io/crypto-lab-bb84/) — quantum key distribution, the quantum side of the post-quantum story.

---

*Part of the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*

## Source-specific resource accounting

[Gidney, 21 May 2025, §3.2](https://arxiv.org/html/2505.15917v1#S3.SS2) estimates RSA-2048 factoring using 1,409 active logical qubits, 1,537 including idle hot patches, and 897,864 physical qubits before safety slack (approximately one million with slack), in less than one week. Assumptions: nearest-neighbor connectivity, 0.1% uniform gate error, 1 μs surface-code cycles and 10 μs reaction time. The separate [Gidney–Ekerå 2019 estimate](https://arxiv.org/abs/1905.09749), published 2021, uses 20 million noisy qubits for eight hours. Neither is an executed attack or a calendar forecast. Unsourced scaling rows and fixed threat-year ranges have been removed rather than treated as measurements.

[Pappalardo et al., *Shor's algorithm compiled on cat qubits*, ePrint 2026/2665](https://eprint.iacr.org/2026/2665), published 28 October 2026, is a preprint with a different physical architecture. It estimates RSA-2048 factoring in 3.14 days using about 23,000 superconducting cat qubits, assuming 1 μs error-correction cycles, 10 μs reaction time, phase-flip probability 5 × 10⁻⁴ and no bit flips in that configuration. The authors estimate about 45,000 cat qubits if they add a layer that tolerates a one-hour bit-flip time. This is a modeled resource budget, not an executed attack. Cat-qubit and surface-code estimates do not describe interchangeable hardware.

The [neutral-atom experiment](https://www.nature.com/articles/s41586-025-09848-5), online 10 November 2025, January 2026 issue, reports an up-to-96-logical-qubit postselected distance-4 cluster experiment; its non-postselected surface-code QEC is a distinct experiment. That count is not a cryptanalytic machine or directly comparable to a factoring resource budget.

### Elliptic-curve (ECDLP) estimates — P-224

**Research update — 8 December 2026** (*preprint · modeled fault-tolerant resource estimate*): [Kim, Jang, Wang, Srivastava, Baksi, Song, Seo and Chattopadhyay, ePrint 2026/106](https://eprint.iacr.org/2026/106) (revision of 6 December 2026) design low-Toffoli-depth point-addition circuits for Shor's algorithm on the NIST P-curves and Ed25519 and model their fault-tolerant cost. The table gives the paper's Table 5 figures for P-224 under its stated assumptions, including a 10⁻³ physical error rate and 10 μs reaction time. These are modeled estimates for hypothetical hardware, not an executed attack, and they are kept separate from the RSA-2048 figures above; none of them is derived from an RSA estimate. This lab runs Shor's algorithm only on a toy RSA modulus (N up to 9999) and runs no elliptic-curve attack. For secp256k1 resource estimates, see [Point Ledger](https://systemslibrarian.github.io/crypto-lab-point-ledger/).

| P-224 point addition | Fault-tolerant scheme | Physical qubits | Runtime, 1 μs code cycle | Runtime, 1 ms code cycle |
|---|---|---|---|---|
| In-place (affine) | Surface code, 15-to-1 distillation | 8,298,265 | 5.2 minutes | 3.6 days |
| In-place (affine) | Surface code, cultivation + 8T-to-CCZ | 5,581,250 | 1.5 hours | 2.0 months |
| In-place (affine) | QLDPC code | 452,550 | 8.3 hours | 11.6 months |
| Out-of-place (projective) | Surface code, 15-to-1 distillation | 23,712,137 | 3.0 minutes | 2.1 days |
| Out-of-place (projective) | Surface code, cultivation + 8T-to-CCZ | 27,656,512 | 1.1 hours | 1.5 months |
| Out-of-place (projective) | QLDPC code | 2,070,930 | 5.8 hours | 8.0 months |
