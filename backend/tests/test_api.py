from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import main
from main import app

SAMPLE = (Path(__file__).resolve().parents[1] / "examples" / "sample.vcf").read_bytes()
HEADER = "#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\t"

client = TestClient(app)


def post(content=SAMPLE, name="sample.vcf", path="/simulate_file", **form):
    data = {k: str(v) for k, v in form.items()}
    return client.post(path, files={"file": (name, content, "text/plain")}, data=data)


def tiny(samples, rows):
    text = HEADER + "\t".join(samples) + "\n"
    for i, calls in enumerate(rows):
        text += f"1\t{i + 1}\tv{i}\tA\tT\t.\t.\t.\tGT\t" + "\t".join(calls) + "\n"
    return text.encode()


def test_root():
    assert client.get("/").status_code == 200


def test_simulate_happy_path_matches_contract():
    r = post(generations=50, selection="beneficial", locus=0, seed=1234)
    assert r.status_code == 200, r.text
    body = r.json()
    for key in [
        "file", "selection_model", "selected_locus", "generations", "population_size", "seed",
        "loci", "generation_index", "trajectory", "final_frequencies", "mean_frequency",
        "sites_dropped",
    ]:
        assert key in body
    assert body["population_size"] == 100
    assert len(body["loci"]) == 50
    assert body["loci"][0] == {"index": 0, "id": "snp_001", "chrom": "1", "pos": body["loci"][0]["pos"]}
    assert body["generation_index"] == list(range(51))
    assert len(body["trajectory"]) == 51 and len(body["trajectory"][0]) == 50
    assert body["final_frequencies"] == body["trajectory"][-1]
    assert body["selected_locus"] == 0 and body["seed"] == 1234


def test_same_seed_same_output():
    a = post(generations=40, selection="neutral", seed=7).json()
    b = post(generations=40, selection="neutral", seed=7).json()
    assert a["trajectory"] == b["trajectory"]


def test_seed_is_generated_and_returned():
    body = post(generations=5).json()
    assert isinstance(body["seed"], int)


def test_long_run_is_downsampled():
    body = post(generations=2000, seed=1).json()
    assert len(body["generation_index"]) == 201
    assert body["generation_index"][-1] == 2000


def test_inspect_file():
    r = post(path="/inspect_file")
    assert r.status_code == 200
    body = r.json()
    assert body["population_size"] == 100 and len(body["loci"]) == 50
    assert len(body["initial_frequencies"]) == 50
    assert body["initial_frequencies"][0] < 0.2  # snp_001 starts rare


def test_dropped_sites_reported():
    content = tiny(["HG00096", "NA12878"], [["0|1:35", "1|1:20"], ["./.", "0|1"]])
    content = content.replace(b"GT\t0|1:35", b"GT:DP\t0|1:35")
    body = post(content, generations=3).json()
    assert body["sites_dropped"] == 1 and len(body["loci"]) == 1


@pytest.mark.parametrize(
    "form, status, fragment",
    [
        ({"generations": 0}, 422, "generations"),
        ({"generations": -5}, 422, "generations"),
        ({"generations": 2001}, 422, "generations"),
        ({"selection": "advantageous"}, 422, "selection"),
        ({"locus": -1}, 422, "locus"),
        ({"locus": 50}, 400, "out of range"),
        ({"seed": -3}, 422, "seed"),
    ],
)
def test_bad_parameters_rejected(form, status, fragment):
    r = post(**form)
    assert r.status_code == status
    assert isinstance(r.json()["detail"], str)
    assert fragment in r.json()["detail"]


@pytest.mark.parametrize(
    "content, fragment",
    [
        (b"", "empty"),
        (b"\xff\xfe\x00\x01binary", "UTF-8"),
        (tiny(["only_one"], [["0|1"]]), "at least 2 individuals"),
        (b"#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\n", "No sample columns"),
        (tiny(["a", "b"], [["./.", "0|1"]]), "No usable SNPs"),
        (b"just some text\n", "#CHROM"),
    ],
)
def test_bad_files_get_400(content, fragment):
    for path in ("/simulate_file", "/inspect_file"):
        r = post(content, path=path)
        assert r.status_code == 400, r.text
        assert fragment in r.json()["detail"]


def test_oversize_upload_gets_413(monkeypatch):
    monkeypatch.setattr(main, "MAX_UPLOAD_BYTES", 1000)
    r = post(SAMPLE)
    assert r.status_code == 413


def test_too_many_cells_rejected(monkeypatch):
    monkeypatch.setattr(main, "MAX_CELLS", 100)
    r = post(SAMPLE)
    assert r.status_code == 400 and "limit" in r.json()["detail"]


def test_missing_file_is_422():
    r = client.post("/simulate_file", data={"generations": "5"})
    assert r.status_code == 422 and "file" in r.json()["detail"]


def test_cors_preflight():
    r = client.options(
        "/simulate_file",
        headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST"},
    )
    assert r.status_code == 200
    assert r.headers["access-control-allow-origin"] == "http://localhost:5173"

