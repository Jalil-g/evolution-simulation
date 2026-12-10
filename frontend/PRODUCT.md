# Product

<!-- impeccable:product-schema 1 -->

> Written without an owner interview (none was available). Facts come from the
> repository and the revival spec; items marked *(inferred)* or *(open)* need the
> owner's confirmation.

## Platform

web

## Users

- Students and curious visitors learning population genetics who want to see drift and selection happen, rather than read about it *(inferred from the product copy)*.
- People evaluating the repository as a portfolio piece: they open the page once, run the sample, and judge whether it works *(inferred)*.

The job: take a small VCF of phased diploid genotypes (or the bundled sample), choose how many generations to run and how selection acts, and see how allele frequencies change across generations.

## Product Purpose

A DNA evolution simulator: upload a VCF, choose a selection model, and watch allele frequencies drift, fix or vanish across generations. Success is a first-time visitor going from landing to a readable frequency chart in under a minute, with the sample file if they have none of their own.

## Positioning

It runs a Wright-Fisher-style model on the visitor's own genotype data (a real VCF) rather than on abstract starting frequencies, and shows every SNP's trajectory, not only a final number.

## Operating Context

- Two parts: a FastAPI backend (`backend/`) that parses the VCF and runs the model, and this single-page frontend. The frontend calls `POST /inspect_file` when a file is chosen and `POST /simulate_file` to run.
- Runs locally (`uvicorn` + `npm run dev`). No public deployment exists yet *(open: Q3 in the spec)*.
- Runs take from milliseconds to a few seconds; the slowest allowed run (1,000 individuals x 1,000 SNPs x 2,000 generations) takes about 3.5 s.

## Capabilities and Constraints

- Inputs: VCF up to 10 MB, at least 2 individuals, biallelic SNPs; sites with missing, haploid or multi-allelic genotypes are dropped and counted; individuals x SNPs capped at 5 million.
- Generations 1 to 2,000. Selection models: `neutral`, `beneficial`, `deleterious`, acting on one chosen SNP. Optional seed for reproducible runs.
- Output: per-generation ALT allele frequency for every SNP (downsampled to at most 201 time points), loci ids and positions, seed used.
- Model simplifications to state honestly: constant population size, one crossover per gamete regardless of position, no mutation, no selfing.
- Fitness values are fixed (beneficial 1 / 1.5 / 2, deleterious 1 / 0.9 / 0.8) and not user-editable *(open: Q5)*.

## Brand Commitments

- Name: "DNA Evolution Simulator".
- Tagline in use: "Explore how allele frequencies drift, fix, or vanish across generations."
- A full-screen 3D DNA helix scene made in Spline (`prod.spline.design/bLeBntrIRFvpPDsE`) sits behind the interface. Ownership and export rights are unconfirmed *(open: Q4)*; keep it, credit Spline, and never let the app depend on it to work.
- Built on the Astryx design system (`@astryxdesign/core`, neutral theme) by owner request.

## Evidence on Hand

- `backend/examples/sample.vcf`: synthetic, 100 individuals x 50 SNPs; `snp_001` starts near 10%.
- No users, testimonials, metrics or citations exist. Do not invent any.

## Product Principles

1. The sample run is the front door: someone without a VCF must reach a result in one click.
2. Show the trajectory, not just the outcome; the chart is the product.
3. Say what the model leaves out. Honest simplification beats implied realism.
4. Errors name the problem in the file (which line, which rule), never a generic failure.
5. The 3D scene is atmosphere; the tool works and reads clearly without it.

## Accessibility & Inclusion

- WCAG 2.2 AA as the working bar *(inferred)*: keyboard-operable upload and controls, visible focus, text contrast over the 3D backdrop.
- Respect `prefers-reduced-motion` (no animated 3D scene).
- Usable at phone width (about 390 px).
