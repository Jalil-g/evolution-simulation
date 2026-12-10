"""Regenerate examples/sample.vcf: a small synthetic, phased VCF.

100 individuals x 50 SNPs on one chromosome. SNP 0 (snp_001) starts rare
(about 10% ALT) so a beneficial or deleterious run on it is easy to see; the
other SNPs start at frequencies spread between 0.15 and 0.85.

    python examples/make_sample.py > examples/sample.vcf
"""

import random

N_SAMPLES, N_SNPS, SEED = 100, 50, 20251021

rng = random.Random(SEED)
samples = [f"sample_{i:03d}" for i in range(1, N_SAMPLES + 1)]
print("##fileformat=VCFv4.2")
print("##source=evolution-simulation examples/make_sample.py (synthetic data)")
print("##contig=<ID=1,length=1000000>")
print('##FORMAT=<ID=GT,Number=1,Type=String,Description="Genotype">')
print('##FORMAT=<ID=DP,Number=1,Type=Integer,Description="Read depth">')
print("\t".join(["#CHROM", "POS", "ID", "REF", "ALT", "QUAL", "FILTER", "INFO", "FORMAT", *samples]))
for j in range(N_SNPS):
    p = 0.10 if j == 0 else rng.uniform(0.15, 0.85)
    ref, alt = rng.sample("ACGT", 2)
    calls = []
    for _ in samples:
        a, b = int(rng.random() < p), int(rng.random() < p)
        calls.append(f"{a}|{b}:{rng.randint(12, 40)}")
    pos = 10_000 + j * 15_000 + rng.randint(0, 9_000)
    print("\t".join(["1", str(pos), f"snp_{j + 1:03d}", ref, alt, "50", "PASS", ".", "GT:DP", *calls]))
