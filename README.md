# crypto-lab-shor

## What It Is

Quantum computers already exist. Fault tolerance keeps errors in check during a calculation. A fault-tolerant quantum computer can still be too small or too slow for Q-Day, when it could compromise a deployed public-key system in a practical amount of time. A hardware release date gives us no date for that milestone.

Shor's algorithm (Peter Shor, 1994) is a quantum algorithm that factors integers in polynomial time O((log N)³) with conventional arithmetic circuits; its discrete-log algorithm also threatens ECC and classical Diffie-Hellman on a sufficiently large fault-tolerant quantum computer. This demo models the complete teaching pipeline — classical pre-checks, modular exponentiation period finding, a windowed Quantum Fourier Transform probability shape, continued fraction extraction, and GCD-based factor recovery — entirely in the browser with no backends. The QFT sampler covers all `r` peak neighbourhoods but keeps only offsets within ±4 and treats those neighbourhoods as equally likely; it is an explicitly bounded classical approximation: the demo holds no quantum state at any point, full or partial. Shor targets factoring and discrete logarithms. Generic symmetric-key search and hash preimage search have a different quantum analysis, including Grover's ideal query speedup; hash collisions are another distinct task.

Beyond executing the steps, the demo is built to teach the two leaps that make Shor click: **why knowing the period `r` factors `N`** (an always-visible explainer walks `aʳ ≡ 1 → (a^(r/2)−1)(a^(r/2)+1) ≡ 0 → gcd(a^(r/2)±1, N)`, with the actual numbers from your run substituted in), and **why the QFT concentrates probability at multiples of `Q/r`** (animated *phasor wheels* draw the rotating phase of each comb entry so you can watch them constructively add at `k·Q/r` and cancel elsewhere — the real interference `|Σ eⁱᶲ|²`, not a pre-plotted curve). Every quantum step is labelled **(classically simulated)** so a browser demo can teach a quantum algorithm without ever implying real quantum speedup.

A **Challenge** at the end of the page lets students write the classical half of the algorithm in Python: read 12 simulated measurements with continued fractions, say which of them reveal the period `r`, and factor `N`. The page measures how often their program wins.

## Exhibits

1. **Two "aha" explainers** (always visible) — *why the period factors N* and *why the QFT peaks at k·Q/r*; explainer 1 fills in the live `a, r, a^(r/2)`, and both gcds from your factorisation the moment factors are found.
2. **Algorithm step log** — every classical and (classically simulated) quantum step, with stage banners that pace the reveal: periodicity → QFT → recovery. The gcd "Factors found" step is highlighted as the conceptual payoff.
3. **Period table** — the bar chart of `f(x) = aˣ mod N` showing the repeating pattern of period `r`.
4. **Windowed QFT probability shape + phasor wheels** — bounded windows around `k·Q/r`, plus clock-hand phasors you can retune to an on-peak or off-peak frequency to *see* the interference that creates the peaks.
5. **Continued-fraction extraction** — captioned to explain that the noisy `m/Q` is turned back into the clean period `r`; the winning convergent row is linked by colour to the sampled QFT point.
6. **RSA Impact panel** — illustrative classical security-work and quantum logical-gate scales on a log₁₀ axis, explicitly using different cost units; dated physical resource estimates for real key sizes; and the separate assumptions behind other schemes.
7. **Challenge** — students write the continued-fraction step in Python and run it against fresh simulated measurements in the page (see below).

## When to Use It

- **Understanding why RSA and ECC are vulnerable** — the demo walks through the period-finding insight that connects modular arithmetic to quantum phase estimation, making the threat concrete rather than abstract.
- **Teaching the QFT-to-period pipeline** — students can see the QFT probability distribution peaks, the continued fraction convergents, and the a^r ≡ 1 (mod N) verification step by step.
- **Comparing classical vs. quantum factoring complexity** — GNFS has subexponential asymptotic cost and Shor has polynomial cost. The illustrative bars use different cost units and do not establish a physical speedup or runtime ratio.
- **Motivating post-quantum migration** — the dated resource table compares conditional RSA-2048 circuit estimates without assigning a Q-Day year.
- **Do NOT use this as a real factoring tool** — the browser simulation handles N < 10,000; real quantum advantage requires fault-tolerant quantum hardware that does not yet exist at the required scale.

## Live Demo

**[systemslibrarian.github.io/crypto-lab-shor](https://systemslibrarian.github.io/crypto-lab-shor/)**

Enter any composite integer N (4–9999), pick a preset, or type your own. Press **Run Shor's Algorithm** to watch the four-stage pipeline execute with animated step logs, a period table bar chart, QFT probability distribution visualization, and continued fraction convergent table. The RSA Impact panel shows factoring complexity comparisons and quantum resource estimates for real-world key sizes.

## Challenge: Read the Measurements in Python

The [Challenge panel](https://systemslibrarian.github.io/crypto-lab-shor/#challenge) lets students
write and run Python in the page. It has one exercise, at advanced level.

Every game takes one of the preset numbers N (15, 21, 35, 77, 91, 143 or 221), a new base `a` and
12 new measurements from the same simulated QFT sampler that the exhibits use. The base always leads
to a factor: it shares no factor with N, its period `r` is even, and a^(r/2) ≢ −1 (mod N). At least
one of the 12 measurements reveals `r`.

| The program receives | It must return |
| --- | --- |
| `oracle.info()`: `N`, `a`, the register size `Q` = 2^(2L) and the 12 measurements | `return periods, p`: for each measurement the period it reveals, or 0, and one factor `p` of N |

A measurement reveals `r` by the lab's own rule: the first convergent denominator d of m/Q, from 2 up
to N, with a^d ≡ 1 (mod N). A game is won only when all of these are true:

1. Every measurement that reveals `r` has `r` in the list.
2. Every other measurement has 0.
3. 1 < p < N and p divides N.

N is so small that a loop finds `r`, and trial division finds the factors, without any measurement.
So the factor alone cannot show that a program read the measurements, and the game judges the list:
only a measurement tells which peak k·Q/r it belongs to. A measurement at or near the peak k reveals `r`
exactly when gcd(k, r) = 1, so one measurement reveals `r` with probability φ(r)/r, about 38% on
average over the games. The won-game text compares the measured count with φ(r)/r for that game.

A program can win every game without continued fractions: it finds `r` with a loop, computes
k = round(m·r/Q) for each measurement and tests gcd(k, r) = 1. It has to read the measurements, but it
needs `r` first, which is only possible for a tiny N. The panel says this openly. Python's
`Fraction(m, Q).limit_denominator(N)` gives the closest fraction instead of the first convergent that
passes, and loses about 3 games in 1,000.

The page counts wins over 10 to 20 fresh games and shows the success rate with a 95% interval. The
worked solution wins every game. The starter wins none. A program that finds `r` with a loop and writes
it for every measurement wins only when all 12 reveal `r`: at most about 1 game in 4,000. An exception, a
wrong return type or a timeout stops the run as an error and is never counted as a win. The result is
about this lab's classical simulation, not about a quantum computer.

The rules of the game are in `src/challenge/measurement-readout.ts`. They use the lab's own
`continuedFractionConvergents`, `modPow`, `classicalOrderFind` and `sampleQFTMeasurement`. Python runs
in the browser with Pyodide, which is served from this site and is loaded only after the first run.

**Python kit.** The panel links to `shor-python-kit.zip`, which plays the same game on your own
computer. It needs Python 3.10 or newer and nothing else. Its source is in [`python/`](python/), with
its own [README](python/README.md).

## What Can Go Wrong

- Period finding fails when the recovered period `r` is odd or yields a^(r/2) ≡ -1 (mod N) — those cases produce only trivial factors and force a restart with a new base. A random base `a` that happens to share a factor with N is the opposite: gcd(a, N) is already a non-trivial factor, so the run succeeds there and then with no quantum step at all (the step log calls it "Lucky GCD").
- The QFT measurement is probabilistic: a run can land on a peak that does not reveal the true period, so several runs may be needed.
- Continued-fraction convergents can return a divisor of the period rather than the period itself, which is why the a^r ≡ 1 (mod N) check is required before trusting a result.
- The simulation never holds a quantum state at all: it finds the period by direct classical search and then samples the bounded closed-form QFT peak model described above, which is why it only reaches small N (the demo caps at N < 10,000) — it is not a quantum computer.
- Misreading the threat scope: on a large fault-tolerant quantum computer, Shor would solve factoring and discrete log (RSA, ECC, classical DH). Grover is a separate algorithm; its ideal key-search or preimage query count is not a practical attack runtime, and collision search requires its own analysis.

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
npm test           # Python kit, arithmetic, Shor engine and Challenge unit tests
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

## Build & Verify

```bash
npm test                          # the Python kit tests, then the unit tests
npm run build                     # reading-list check, type check and production build
npm run test:e2e                  # browser and accessibility tests on that build
npm run test:challenge-mutations  # proves that the Challenge tests notice each deliberate mistake
```

- **16 unit tests** for the arithmetic and the Shor engine (`node --test`), and **12 Vitest tests**
  for the Challenge. They include the Qiskit Textbook example for N = 15 and a = 7.
- **14 tests for the Python kit**, which has its own separate Python version of the game.
- **42 browser tests**. The Challenge tests run real Python in the page, and the accessibility
  gate checks the panel after a finished run and after an error.
- **50 deliberate mistakes** in the rules of the Challenge, applied one at a time. Each one changes
  the production build and makes a named test fail. The measured hashes are in
  `mutation-evidence-challenge.json`.

`python/fixtures/measurement-readout.json` holds the games that the page and the kit must both judge
in the same way. Its values were computed with sympy, not with this lab's code.

---

*Part of the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*

## Explanation sources reviewed 12 December 2026

- [NIST SP 800-57 Part 1 Rev. 5, Table 2](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-57pt1r5.pdf) assigns RSA-2048 nominal 112-bit classical security strength. The chart rounds the corresponding work scale to 10³⁴; it is not an exact CPU-operation count.
- [Gidney–Ekerå's 2019 preprint / 2021 publication](https://arxiv.org/abs/1905.09749) gives an abstract Toffoli count of `0.3 n³ + 0.0005 n³ log₂(n)`, approximately 2.6 × 10⁹ at n = 2048. The chart shows the 10⁹ scale. Those gates exclude distillation, routing and error-correction overhead, so dividing the classical and quantum bar values does not give a runtime speedup. The physical resource tables below remain separate.
- [Shor's original factoring and discrete-log algorithms](https://arxiv.org/abs/quant-ph/9508027) explain the polynomial-time quantum threat. Protocol consequences and resource costs depend on the actual scheme and circuit, not on comparing key lengths alone.
- [NIST's PQC FAQ](https://csrc.nist.gov/projects/post-quantum-cryptography/faqs) distinguishes Grover's query model from physical cost and parallelism. [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final), [FIPS 204](https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.204.pdf) and [FIPS 205](https://csrc.nist.gov/pubs/fips/205/final) define ML-KEM, ML-DSA and SLH-DSA under their respective assumptions.
- [CIRG's 30 November 2026 assessment](https://cirg.org/statements/1/) says the reported structured-lattice quantum attack has asymptotic significance but costs more than earlier attacks at current standardized ML-KEM and ML-DSA parameters. This is not a blanket proof of security.
- [Shor–Preskill's BB84 proof](https://arxiv.org/abs/quant-ph/0003004) concerns the specified physical and protocol model. QKD still requires classical authentication and appropriate implementation.
- Secondary reading: the supplied CEO Economy explanations of [RSA](https://ceoeconomy.com/article/rsa-encryption-explained-how-it-works-quantum-ai-threat) and [AES and SHA-2](https://ceoeconomy.com/article/aes-sha-symmetric-encryption-hashing-explained-quantum-grover), both 10 December 2026. The primary sources above support the precise claims.

The whole-page text snapshot in `e2e/claims-baseline.json` was deliberately recaptured after these explanation changes. The pre-edit render matched both previous pinned hashes; the gate still checks the full visible and hidden text with only the existing P-224 resource block excluded. The cryptographic engine, bar widths and dated resource-table values were not changed.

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

## Further reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Original Shor algorithm paper.** Peter W. Shor. Polynomial-Time Algorithms for Prime Factorization and Discrete Logarithms on a Quantum Computer. SIAM Journal on Computing 26(5):1484–1509, 1997. [doi:10.1137/S0097539795293172](https://doi.org/10.1137/S0097539795293172). Gives randomized polynomial-time quantum algorithms for factoring integers and for discrete logarithms; its factoring algorithm is the one this lab simulates classically for small N.
- **Continued fractions and the chance of finding the period.** Johanna Barzen and Frank Leymann. Continued Fractions and Probability Estimations in Shor’s Algorithm: A Detailed and Self-Contained Treatise. AppliedMath 2(3):393–432, 2022. [doi:10.3390/appliedmath2030023](https://doi.org/10.3390/appliedmath2030023). Proves the continued-fraction results behind the classical part of Shor’s algorithm in full and estimates the probability that a convergent gives the period, the step that the convergents table shows and the Challenge asks you to write.
- **RSA-2048 resource estimate, 2021.** Craig Gidney and Martin Ekerå. How to factor 2048 bit RSA integers in 8 hours using 20 million noisy qubits. Quantum 5:433, 2021. [doi:10.22331/q-2021-04-15-433](https://doi.org/10.22331/q-2021-04-15-433). Estimates the cost of factoring 2048-bit RSA integers, and of discrete logarithms in finite fields, under stated surface-code assumptions; it is the source of the RSA Impact panel’s Toffoli count and of its 20-million-qubit, 8-hour row.
- **RSA-2048 resource estimate, 2025.** Craig Gidney. How to factor 2048 bit RSA integers with less than a million noisy qubits. arXiv preprint 2505.15917, 2025. [doi:10.48550/arxiv.2505.15917](https://doi.org/10.48550/arxiv.2505.15917). Cuts the 2021 estimate to less than a million noisy qubits and less than a week under the same hardware assumptions, the RSA Impact panel’s 2025 row; it is a preprint.
- **Comparison of quantum factoring and discrete-log algorithms.** Martin Ekerå and Joel Gärtner. A high-level comparison of state-of-the-art quantum algorithms for breaking asymmetric cryptography. IACR Communications in Cryptology 2(1), 2025. [doi:10.62056/ayzojb0kr](https://doi.org/10.62056/ayzojb0kr). Compares Regev’s newer factoring algorithm with the existing state-of-the-art quantum algorithms for factoring and discrete logarithms at cryptographically relevant sizes, and finds that it does not yet gain an overall advantage over them, the Shor-type algorithms this lab teaches.
- **Post-quantum KEM context.** National Institute of Standards and Technology (US). Module-lattice-based key-encapsulation mechanism standard. FIPS 203, National Institute of Standards and Technology (U.S.), 2024. [doi:10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203). The defining ML-KEM standard for the lab’s separate post-quantum migration context.
- **Post-quantum signature context.** National Institute of Standards and Technology (US). Module-lattice-based digital signature standard. 2024. [doi:10.6028/NIST.FIPS.204](https://doi.org/10.6028/NIST.FIPS.204). The defining ML-DSA standard for the lab’s separate post-quantum migration context.

<!-- END GENERATED FURTHER READING -->

The page and this list share `src/reading.json`. Run `npm run reading:write` in the application directory after editing it; the build runs `npm run reading:check`. [The verification record](docs/doi-verification.json) records bibliographic metadata and editions. Existing cryptographic code and dated research claims are unchanged.

## Related demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Grover](https://systemslibrarian.github.io/crypto-lab-grover/)
- [RSA Forge](https://systemslibrarian.github.io/crypto-lab-rsa-forge/)
- [Harvest Vault](https://systemslibrarian.github.io/crypto-lab-harvest-vault/)
- [PQ Families](https://systemslibrarian.github.io/crypto-lab-pq-families/)
- [BB84](https://systemslibrarian.github.io/crypto-lab-bb84/)

<!-- END GENERATED RELATED DEMOS -->
