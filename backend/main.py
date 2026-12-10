"""FastAPI app: HTTP endpoints around the model in simulation.py."""

from __future__ import annotations

import os
from enum import Enum

import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from simulation import (
    MAX_CELLS,
    MAX_GENERATIONS,
    VcfData,
    VcfError,
    allele_frequencies,
    decode_upload,
    evolve,
    new_seed,
    parse_vcf,
)

MAX_UPLOAD_BYTES = 10 * 1024 * 1024


class Selection(str, Enum):
    neutral = "neutral"
    beneficial = "beneficial"
    deleterious = "deleterious"


app = FastAPI(title="DNA Evolution Simulator API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        o.strip()
        for o in os.environ.get("ALLOWED_ORIGINS", "http://localhost:5173").split(",")
        if o.strip()
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
    """Flatten FastAPI's validation errors into one readable `detail` string."""
    parts = []
    for err in exc.errors():
        name = next((str(p) for p in reversed(err.get("loc", ())) if p not in ("body", "form")), "")
        parts.append(f"{name}: {err.get('msg', 'invalid value')}" if name else err.get("msg", ""))
    return JSONResponse(status_code=422, content={"detail": "; ".join(parts) or "Invalid request."})


def _load_upload(file: UploadFile) -> VcfData:
    raw = file.file.read(MAX_UPLOAD_BYTES + 1)
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, f"The file is larger than {MAX_UPLOAD_BYTES // (1024 * 1024)} MB.")
    try:
        data = parse_vcf(decode_upload(raw))
    except VcfError as exc:
        raise HTTPException(400, str(exc)) from exc
    cells = data.population_size * data.num_loci
    if cells > MAX_CELLS:
        raise HTTPException(
            400,
            f"The file has {data.population_size:,} individuals x {data.num_loci:,} SNPs "
            f"= {cells:,} genotypes; the limit is {MAX_CELLS:,}.",
        )
    return data


def _file_summary(data: VcfData) -> dict:
    return {
        "population_size": data.population_size,
        "loci": data.loci,
        "sites_dropped": data.sites_dropped,
        "drop_reasons": data.drop_reasons,
    }


@app.get("/")
def root():
    return {"message": "DNA Evolution Simulator API is running.", "docs": "/docs"}


@app.post("/inspect_file")
def inspect_file(file: UploadFile = File(...)):
    """Parse a VCF without simulating: report individuals, usable SNPs and dropped sites."""
    data = _load_upload(file)
    initial = allele_frequencies(data.genotypes)
    return {
        "file": file.filename,
        **_file_summary(data),
        "initial_frequencies": np.round(initial, 4).tolist(),
    }


# Plain `def`, so FastAPI runs it in a worker thread and a long run does not
# block other requests.
@app.post("/simulate_file")
def simulate_file(
    file: UploadFile = File(...),
    generations: int = Form(10, ge=1, le=MAX_GENERATIONS),
    selection: Selection = Form(Selection.neutral),
    locus: int = Form(0, ge=0),
    seed: int | None = Form(None, ge=0, le=2**32 - 1),
):
    """Run the simulation on an uploaded VCF and return per-generation frequencies."""
    data = _load_upload(file)
    if locus >= data.num_loci:
        raise HTTPException(
            400,
            f"locus {locus} is out of range: the file has {data.num_loci} usable SNPs "
            f"(indices 0 to {data.num_loci - 1}).",
        )
    if seed is None:
        seed = new_seed()

    result = evolve(data.genotypes, generations, selection.value, locus, seed)
    final = result.trajectory[-1]

    return {
        "file": file.filename,
        "selection_model": selection.value,
        "selected_locus": locus if selection is not Selection.neutral else None,
        "generations": generations,
        "seed": seed,
        **_file_summary(data),
        "generation_index": result.generation_index,
        "trajectory": np.round(result.trajectory, 4).tolist(),
        "final_frequencies": np.round(final, 4).tolist(),
        "mean_frequency": round(float(final.mean()), 4),
    }
