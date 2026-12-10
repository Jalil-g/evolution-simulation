# DNA Evolution Simulator

Upload a VCF of phased diploid genotypes, choose how many generations to run and how selection acts, and watch every SNP's allele frequency drift, fix or vanish. A FastAPI backend runs a Wright-Fisher-style simulation with NumPy; a React frontend built on the [Astryx](https://github.com/meta/astryx) design system shows the trajectories over a 3D DNA scene.

![The simulator after a 200-generation run on the sample file: the run form on the left, and on the right a chart of 50 SNP frequency trajectories with the selected SNP rising to fixation, outcome counts and a table of every SNP](docs/screenshot.png)

## The model

- Constant population of N diploid individuals read from the VCF, each with L biallelic SNPs.
- Each generation, N offspring are produced. Both parents are drawn in proportion to fitness, and an individual never mates with itself.
- Each parent passes on one gamete made with exactly one crossover at a random point. Chromosomes and positions in the VCF are ignored for recombination.
- Selection acts on one chosen SNP. Fitness by number of ALT copies (0 / 1 / 2): neutral 1 / 1 / 1, beneficial 1 / 1.5 / 2, deleterious 1 / 0.9 / 0.8.
- No mutation and no migration, so an allele that reaches 0% or 100% stays there.
- Runs are reproducible: the same file, settings and seed give the same result.

## Run it locally

Prerequisites: Python 3.11 or newer, Node 20 or newer.

Backend (from `backend/`):

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload          # http://127.0.0.1:8000, API docs at /docs
```

Frontend (from `frontend/`, in a second terminal):

```bash
npm ci
npm run dev                         # http://localhost:5173
```

Open http://localhost:5173, press **Try the sample file**, then **Run**.

Configuration, both optional:

| Variable | Where | Default | Purpose |
|---|---|---|---|
| `VITE_API_URL` | frontend (`frontend/.env`, see `.env.example`) | `http://127.0.0.1:8000` | Where the frontend sends requests |
| `ALLOWED_ORIGINS` | backend environment | `http://localhost:5173` | Comma-separated origins allowed by CORS |

## Input files

- Plain-text VCF (not gzipped), up to 10 MB.
- Every column after `FORMAT` is an individual; at least 2 are needed. Sample names can be anything.
- Genotypes are read from the `GT` field wherever it sits in `FORMAT` (`GT:DP` and similar are fine), phased (`0|1`) or unphased (`0/1`). Unphased calls are used as if phased.
- A site is skipped for everyone when it has more than one ALT allele, or when any individual's call is missing (`./.`), haploid or multi-allelic. The app reports how many sites were skipped.
- Individuals times SNPs is capped at 5 million.

[`backend/examples/sample.vcf`](backend/examples/sample.vcf) is a synthetic file with 100 individuals and 50 SNPs. `snp_001` starts rare, so selection on it is easy to see. `backend/examples/make_sample.py` regenerates it.

## API

`POST /simulate_file`, multipart form:

| Field | Type | Notes |
|---|---|---|
| `file` | file | the VCF |
| `generations` | int | 1 to 2000, default 10 |
| `selection` | string | `neutral`, `beneficial` or `deleterious`; default `neutral` |
| `locus` | int | index of the SNP under selection among the usable SNPs, default 0; ignored for neutral |
| `seed` | int | optional, 0 to 2³²−1; a random one is chosen and returned if omitted |

Response (200):

```json
{
  "file": "sample.vcf",
  "selection_model": "beneficial",
  "selected_locus": 0,
  "generations": 50,
  "seed": 1234,
  "population_size": 100,
  "loci": [{"index": 0, "id": "snp_001", "chrom": "1", "pos": 15607}],
  "sites_dropped": 0,
  "drop_reasons": {},
  "generation_index": [0, 1, 2],
  "trajectory": [[0.13, 0.27], [0.15, 0.26], [0.19, 0.27]],
  "final_frequencies": [0.19, 0.27],
  "mean_frequency": 0.23
}
```

`trajectory[t][j]` is the ALT allele frequency of SNP `j` at generation `generation_index[t]`. Long runs are downsampled to at most 201 time points. SNPs without an ID are labelled `chrom:pos`.

`POST /inspect_file` takes the same `file` field, parses it without simulating, and returns `population_size`, `loci`, `sites_dropped`, `drop_reasons` and `initial_frequencies`.

Errors carry a readable `{"detail": "..."}`: 400 for an unusable file or out-of-range locus, 413 for a file over 10 MB, 422 for invalid form fields.

A run with 1,000 individuals, 1,000 SNPs and 2,000 generations takes about 3.5 seconds on an Apple M-series laptop.

## Tests

```bash
cd backend
pip install -r requirements-dev.txt
pytest
```

```bash
cd frontend
npm run lint
npm run build
```

CI runs both on every push and pull request (`.github/workflows/ci.yml`).

## Project layout

```
backend/
  main.py           FastAPI app: endpoints, validation, CORS
  simulation.py     VCF parser, fitness models and the vectorised evolve loop
  tests/            pytest suite
  examples/         sample.vcf and its generator
frontend/
  src/App.jsx       page state: file check, run, results
  src/components/   RunPanel, Results, TrajectoryChart, SceneBackdrop
  src/api.js        fetch client for the backend
  PRODUCT.md        product context; DESIGN.md records the visual system
```

## Credits

The 3D DNA scene is made with [Spline](https://spline.design) and loaded from `prod.spline.design` at run time. It is skipped when the visitor prefers reduced motion, on narrow screens, and without WebGL. The interface uses [Astryx](https://github.com/meta/astryx) components with its neutral theme.

## License

No license has been chosen yet.
