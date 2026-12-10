"""Population-genetics core: VCF parsing, fitness models and the evolve loop.

Pure functions and NumPy only; nothing here imports FastAPI.

Model (Wright-Fisher style):
- constant population size N, diploid, L biallelic SNPs;
- each generation, N offspring are produced; each offspring's two parents are
  drawn with probability proportional to fitness, without selfing;
- each parent contributes one gamete made with exactly one crossover between
  its two chromosomes (positions and chromosomes in the VCF are ignored);
- no mutation, no migration.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

# ---- Limits -----------------------------------------------------------------

MAX_GENERATIONS = 2000
MAX_CELLS = 5_000_000  # individuals x SNPs
MAX_TIME_POINTS = 200  # trajectory is downsampled to at most this many + 1 points

# Fitness by genotype (number of ALT alleles: 0, 1, 2) at the selected locus.
SELECTION_MODELS: dict[str, tuple[float, float, float]] = {
    "neutral": (1.0, 1.0, 1.0),
    "beneficial": (1.0, 1.5, 2.0),
    "deleterious": (1.0, 0.9, 0.8),
}


class VcfError(ValueError):
    """The uploaded file cannot be used; the message is shown to the user."""


@dataclass
class VcfData:
    samples: list[str]
    loci: list[dict]
    genotypes: np.ndarray  # int8, shape (N, 2, L), values 0 (REF) or 1 (ALT)
    sites_dropped: int = 0
    drop_reasons: dict[str, int] = field(default_factory=dict)

    @property
    def population_size(self) -> int:
        return self.genotypes.shape[0]

    @property
    def num_loci(self) -> int:
        return self.genotypes.shape[2]


# ---- Parsing ----------------------------------------------------------------

_ALLELES = {"0": 0, "1": 1}


def _parse_gt(gt: str) -> tuple[int, int] | None:
    """Return (a, b) for a diploid biallelic genotype such as '0|1' or '1/1'.

    Returns None for missing ('./.'), haploid ('1') or multi-allelic ('0|2') calls.
    """
    sep = "|" if "|" in gt else "/"
    parts = gt.split(sep)
    if len(parts) != 2:
        return None
    a, b = _ALLELES.get(parts[0]), _ALLELES.get(parts[1])
    if a is None or b is None:
        return None
    return a, b


def decode_upload(raw: bytes) -> str:
    if not raw.strip():
        raise VcfError("The file is empty.")
    try:
        return raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        if raw[:2] == b"\x1f\x8b":
            raise VcfError("The file looks gzip-compressed. Upload an uncompressed .vcf file.")
        raise VcfError("The file is not UTF-8 text. Upload a plain-text VCF file.")


def parse_vcf(text: str) -> VcfData:
    """Parse a VCF with phased or unphased diploid genotypes.

    Every column after FORMAT is a sample. The GT sub-field is located by its
    position in FORMAT. A site is dropped (for everyone) when it is not
    biallelic, has no GT field, or any sample has a missing, haploid or
    multi-allelic genotype.
    """
    header: list[str] | None = None
    samples: list[str] = []
    loci: list[dict] = []
    columns: list[np.ndarray] = []
    reasons: dict[str, int] = {}

    def drop(reason: str) -> None:
        reasons[reason] = reasons.get(reason, 0) + 1

    for lineno, line in enumerate(text.splitlines(), start=1):
        if not line.strip() or line.startswith("##"):
            continue
        if line.startswith("#"):
            header = line.lstrip("#").rstrip("\r").split("\t")
            if len(header) < 8 or header[0].upper() != "CHROM":
                raise VcfError(
                    f"Line {lineno}: the header line must start with #CHROM and be tab-separated."
                )
            samples = header[9:] if len(header) > 9 and header[8].upper() == "FORMAT" else []
            if not samples:
                raise VcfError(
                    "No sample columns found. A VCF needs a FORMAT column followed by one column per individual."
                )
            if len(samples) < 2:
                raise VcfError(
                    "Only one individual found. The simulation needs at least 2 individuals to breed."
                )
            continue
        if header is None:
            raise VcfError(
                f"Line {lineno}: data appears before the #CHROM header line. Is this a VCF file?"
            )

        fields = line.rstrip("\r").split("\t")
        if len(fields) != len(header):
            drop("wrong number of columns")
            continue
        chrom, pos, vid, _ref, alt = fields[:5]
        if "," in alt:
            drop("more than one ALT allele")
            continue
        fmt = fields[8].split(":")
        if "GT" not in fmt:
            drop("no GT field")
            continue
        gt_idx = fmt.index("GT")

        calls = np.empty(2 * len(samples), dtype=np.int8)
        ok = True
        for i, value in enumerate(fields[9:]):
            sub = value.split(":")
            parsed = _parse_gt(sub[gt_idx]) if gt_idx < len(sub) else None
            if parsed is None:
                ok = False
                break
            calls[2 * i], calls[2 * i + 1] = parsed
        if not ok:
            drop("missing, haploid or multi-allelic genotype")
            continue

        try:
            pos_int: int | None = int(pos)
        except ValueError:
            pos_int = None
        label = vid if vid and vid != "." else f"{chrom}:{pos}"
        loci.append({"index": len(loci), "id": label, "chrom": chrom, "pos": pos_int})
        columns.append(calls)

    if header is None:
        raise VcfError("No #CHROM header line found. Is this a VCF file?")
    if not columns:
        detail = "; ".join(f"{n} with {r}" for r, n in reasons.items())
        raise VcfError(
            "No usable SNPs: every site was dropped"
            + (f" ({detail})." if detail else " (the file has no data lines).")
        )

    # (L, 2N) -> (N, 2, L)
    matrix = np.stack(columns)  # (L, 2N)
    genotypes = matrix.T.reshape(len(samples), 2, len(columns)).copy()
    return VcfData(
        samples=samples,
        loci=loci,
        genotypes=genotypes,
        sites_dropped=sum(reasons.values()),
        drop_reasons=reasons,
    )


# ---- Model ------------------------------------------------------------------


def fitness(pop: np.ndarray, model: str, locus: int = 0) -> np.ndarray:
    """Fitness of every individual: shape (N,), from the genotype at `locus`."""
    if model == "neutral":
        return np.ones(pop.shape[0])
    table = np.asarray(SELECTION_MODELS[model], dtype=float)
    dosage = pop[:, 0, locus].astype(np.intp) + pop[:, 1, locus]
    return table[dosage]


def allele_frequencies(pop: np.ndarray) -> np.ndarray:
    """ALT allele frequency per locus: shape (L,)."""
    return pop.sum(axis=(0, 1), dtype=np.int64) / (2 * pop.shape[0])


def _sample_parents(rng: np.random.Generator, w: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Draw N (mother, father) pairs proportional to fitness, never selfing.

    The second parent is redrawn from the same distribution until it differs
    from the first, which is the same as renormalising without the first.
    """
    n = w.shape[0]
    p = w / w.sum()
    p1 = rng.choice(n, size=n, p=p)
    p2 = rng.choice(n, size=n, p=p)
    clash = np.flatnonzero(p1 == p2)
    while clash.size:
        p2[clash] = rng.choice(n, size=clash.size, p=p)
        clash = clash[p1[clash] == p2[clash]]
    return p1, p2


def _gametes(rng: np.random.Generator, pop: np.ndarray, parents: np.ndarray) -> np.ndarray:
    """One recombinant gamete per parent: one crossover after a random locus k.

    The gamete takes loci 0..k from one chromosome (chosen at random) and
    k+1..L-1 from the other.
    """
    n, L = parents.shape[0], pop.shape[2]
    first = rng.integers(0, 2, size=n)
    k = rng.integers(0, L, size=n)
    take_first = np.arange(L) <= k[:, None]  # (n, L)
    a = pop[parents, first]
    b = pop[parents, 1 - first]
    return np.where(take_first, a, b)


def sample_generations(generations: int, max_points: int = MAX_TIME_POINTS) -> np.ndarray:
    """Generations (0..G inclusive) at which frequencies are recorded."""
    if generations <= max_points:
        return np.arange(generations + 1)
    return np.unique(np.linspace(0, generations, max_points + 1).round().astype(int))


@dataclass
class SimulationResult:
    generation_index: list[int]
    trajectory: np.ndarray  # (T, L)
    final_population: np.ndarray


def evolve(
    pop: np.ndarray,
    generations: int,
    model: str = "neutral",
    locus: int = 0,
    seed: int | None = None,
    max_points: int = MAX_TIME_POINTS,
) -> SimulationResult:
    """Run the model for `generations` and record allele frequencies."""
    if model not in SELECTION_MODELS:
        raise ValueError(f"unknown selection model {model!r}")
    rng = np.random.default_rng(seed)
    pop = np.ascontiguousarray(pop, dtype=np.int8)
    record = sample_generations(generations, max_points)
    record_set = set(record.tolist())

    frames = [allele_frequencies(pop)]
    for gen in range(1, generations + 1):
        w = fitness(pop, model, locus)
        mothers, fathers = _sample_parents(rng, w)
        pop = np.stack([_gametes(rng, pop, mothers), _gametes(rng, pop, fathers)], axis=1)
        if gen in record_set:
            frames.append(allele_frequencies(pop))

    return SimulationResult(
        generation_index=record.tolist(),
        trajectory=np.vstack(frames),
        final_population=pop,
    )


def new_seed() -> int:
    """A fresh random seed that fits in 32 bits, so it can be shown and reused."""
    return int(np.random.SeedSequence().generate_state(1)[0])
