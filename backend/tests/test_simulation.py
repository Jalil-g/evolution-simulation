import numpy as np
import pytest

from simulation import (
    VcfError,
    allele_frequencies,
    decode_upload,
    evolve,
    fitness,
    parse_vcf,
    sample_generations,
)

HEADER = "##fileformat=VCFv4.2\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\t{samples}\n"


def vcf(samples, rows, fmt="GT", alt="T"):
    out = HEADER.format(samples="\t".join(samples))
    for i, calls in enumerate(rows):
        out += f"1\t{100 + i}\trs{i}\tA\t{alt}\t.\tPASS\t.\t{fmt}\t" + "\t".join(calls) + "\n"
    return out


# ---- Parser: the F7 cases -----------------------------------------------------


def test_synthetic_ind_names():
    data = parse_vcf(vcf(["IND0", "IND1"], [["0|1", "1|1"], ["0|0", "0|1"]]))
    assert data.population_size == 2 and data.num_loci == 2
    assert data.genotypes[0, :, 0].tolist() == [0, 1]
    assert data.genotypes[1, :, 0].tolist() == [1, 1]
    assert data.genotypes[1, :, 1].tolist() == [0, 1]


def test_real_world_sample_names():
    data = parse_vcf(vcf(["HG00096", "NA12878", "NA12891"], [["0|1", "1|0", "0|0"]]))
    assert data.samples == ["HG00096", "NA12878", "NA12891"]
    assert allele_frequencies(data.genotypes).tolist() == pytest.approx([2 / 6])


def test_gt_with_extra_format_fields_any_order():
    data = parse_vcf(vcf(["a", "b"], [["35:0|1", "20:1|1"]], fmt="DP:GT"))
    assert data.genotypes[:, :, 0].tolist() == [[0, 1], [1, 1]]


def test_unphased_genotypes_accepted():
    data = parse_vcf(vcf(["a", "b"], [["0/1", "1/1"]]))
    assert allele_frequencies(data.genotypes).tolist() == pytest.approx([0.75])


def test_missing_genotype_drops_whole_site():
    data = parse_vcf(vcf(["a", "b"], [["./.", "0|1"], ["0|1", "1|1"]]))
    assert data.num_loci == 1
    assert data.sites_dropped == 1
    assert data.loci[0]["id"] == "rs1"
    # The remaining site stays aligned for every individual.
    assert data.genotypes[:, :, 0].tolist() == [[0, 1], [1, 1]]


def test_multiallelic_genotype_dropped():
    data = parse_vcf(vcf(["a", "b"], [["0|2", "0|0"], ["0|1", "0|0"]]))
    assert data.num_loci == 1 and data.sites_dropped == 1


def test_multiallelic_alt_dropped():
    text = vcf(["a", "b"], [["0|1", "0|0"]], alt="T,G") + "1\t200\trs9\tA\tT\t.\tPASS\t.\tGT\t0|1\t1|1\n"
    data = parse_vcf(text)
    assert [l["id"] for l in data.loci] == ["rs9"]


def test_haploid_genotype_dropped():
    data = parse_vcf(vcf(["a", "b"], [["1", "0|1"], ["0|1", "0|1"]]))
    assert data.num_loci == 1 and data.sites_dropped == 1


def test_one_individual_rejected():
    with pytest.raises(VcfError, match="at least 2 individuals"):
        parse_vcf(vcf(["only"], [["0|1"]]))


def test_no_sample_columns_rejected():
    text = "#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\n1\t1\t.\tA\tT\t.\t.\t.\n"
    with pytest.raises(VcfError, match="No sample columns"):
        parse_vcf(text)


def test_no_header_rejected():
    with pytest.raises(VcfError, match="#CHROM"):
        parse_vcf("hello\tworld\n")


def test_no_usable_sites_rejected():
    with pytest.raises(VcfError, match="No usable SNPs"):
        parse_vcf(vcf(["a", "b"], [["./.", "0|1"]]))


def test_empty_and_binary_uploads_rejected():
    with pytest.raises(VcfError, match="empty"):
        decode_upload(b"")
    with pytest.raises(VcfError, match="UTF-8"):
        decode_upload(b"\xff\xfe\x00bad")
    with pytest.raises(VcfError, match="gzip"):
        decode_upload(b"\x1f\x8b\x08\x00\xff\xff")


def test_missing_id_gets_chrom_pos_label():
    text = HEADER.format(samples="a\tb") + "2\t555\t.\tA\tT\t.\t.\t.\tGT\t0|1\t0|0\n"
    assert parse_vcf(text).loci[0] == {"index": 0, "id": "2:555", "chrom": "2", "pos": 555}


def test_crlf_line_endings():
    text = vcf(["a", "b"], [["0|1", "1|1"]]).replace("\n", "\r\n")
    assert parse_vcf(text).num_loci == 1


# ---- Fitness ----------------------------------------------------------------


def _pop(dosages):
    """Population whose locus 0 has the given ALT dosages (0, 1 or 2)."""
    pop = np.zeros((len(dosages), 2, 3), dtype=np.int8)
    for i, d in enumerate(dosages):
        pop[i, 0, 0] = d >= 1
        pop[i, 1, 0] = d == 2
    return pop


def test_fitness_models():
    pop = _pop([0, 1, 2])
    assert fitness(pop, "neutral").tolist() == [1.0, 1.0, 1.0]
    assert fitness(pop, "beneficial").tolist() == [1.0, 1.5, 2.0]
    assert fitness(pop, "deleterious").tolist() == [1.0, 0.9, 0.8]
    # A different locus with no ALT alleles gives baseline fitness.
    assert fitness(pop, "beneficial", locus=2).tolist() == [1.0, 1.0, 1.0]


# ---- Evolve -----------------------------------------------------------------


def _random_pop(n, L, p, seed=0):
    rng = np.random.default_rng(seed)
    return (rng.random((n, 2, L)) < p).astype(np.int8)


def test_seeded_runs_are_identical():
    pop = _random_pop(40, 20, 0.4)
    a = evolve(pop, 60, "beneficial", locus=3, seed=123)
    b = evolve(pop, 60, "beneficial", locus=3, seed=123)
    c = evolve(pop, 60, "beneficial", locus=3, seed=124)
    assert np.array_equal(a.trajectory, b.trajectory)
    assert not np.array_equal(a.trajectory, c.trajectory)


def test_trajectory_shape_and_downsampling():
    pop = _random_pop(10, 5, 0.5)
    short = evolve(pop, 30, seed=1)
    assert short.generation_index == list(range(31))
    assert short.trajectory.shape == (31, 5)
    assert np.allclose(short.trajectory[0], allele_frequencies(pop))

    long = evolve(pop, 2000, seed=1)
    assert long.generation_index[0] == 0 and long.generation_index[-1] == 2000
    assert len(long.generation_index) == 201
    assert long.trajectory.shape == (201, 5)
    assert np.allclose(long.trajectory[-1], allele_frequencies(long.final_population))


def test_sample_generations_is_sorted_and_unique():
    g = sample_generations(1999)
    assert g[0] == 0 and g[-1] == 1999 and np.all(np.diff(g) > 0)


def test_population_stays_valid():
    pop = _random_pop(30, 8, 0.5)
    res = evolve(pop, 25, "deleterious", seed=9)
    final = res.final_population
    assert final.shape == pop.shape and final.dtype == np.int8
    assert set(np.unique(final)) <= {0, 1}
    assert np.all((res.trajectory >= 0) & (res.trajectory <= 1))


def test_fixed_alleles_stay_fixed_without_mutation():
    pop = _random_pop(20, 4, 0.5)
    pop[:, :, 1] = 1
    pop[:, :, 2] = 0
    res = evolve(pop, 50, seed=3)
    assert np.all(res.trajectory[:, 1] == 1.0)
    assert np.all(res.trajectory[:, 2] == 0.0)


def test_selection_direction():
    """F14: beneficial drives the selected allele up, deleterious drives it down."""
    finals = {"neutral": [], "beneficial": [], "deleterious": []}
    for rep in range(30):
        pop = _random_pop(50, 10, 0.2, seed=rep)
        pop[:, :, 0] = (np.random.default_rng(1000 + rep).random((50, 2)) < 0.2).astype(np.int8)
        for model in finals:
            res = evolve(pop, 30, model, locus=0, seed=rep)
            finals[model].append(res.trajectory[-1, 0])
    assert np.mean(finals["beneficial"]) > 0.9
    assert np.mean(finals["deleterious"]) < 0.08
    assert 0.05 < np.mean(finals["neutral"]) < 0.4
