"""HTTP and browser integration for the packaged 2026 PremiumService."""
from contextlib import asynccontextmanager
from datetime import date, timedelta
import json
import logging
import math
import os
from pathlib import Path
from typing import Literal

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from jsonschema import Draft202012Validator, FormatChecker
from pydantic import BaseModel, ConfigDict, Field, JsonValue

from artifacts.inference.premium_service import BASE, GEO, PERIOD, STATUS, PremiumService, age_label
from backend.simulation import SimulationLocations

ROOT = Path(__file__).resolve().parents[1]
COVERAGE = (
    "plan_type", "metal_level", "issuer_id", "hsa_eligible", "national_network",
    "design_type", "out_of_service_area", "integrated_deductible", "deductible_usd",
    "medical_deductible_usd", "drug_deductible_usd", "moop_usd", "actuarial_value",
)
MODES = ("reduced", "full", "lookup")
Mode = Literal["reduced", "full", "lookup"]
Tobacco = Literal["user", "non_user", "no_preference"]
START, END = date(2026, 1, 1), date(2026, 12, 31)
logger = logging.getLogger(__name__)


class InputRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    model: Mode = "reduced"
    inputs: dict[str, JsonValue]
    location_mode: Literal["us", "india"] = "us"
    simulation_location: str | None = Field(default=None, max_length=12)


def load_schema(artifacts, mode):
    path = (
        artifacts / "inference" / "lookup_schema.json"
        if mode == "lookup" else artifacts / f"{mode}_model" / "input_schema.json"
    )
    return json.loads(path.read_text(encoding="utf-8"))


def validate(validator, inputs, partial=False):
    if partial:
        schema = validator.schema["properties"]
        for field, value in inputs.items():
            if field not in schema:
                raise HTTPException(422, "The selected method does not accept one of these fields.")
            if field == "age":
                try:
                    if isinstance(value, (int, str)) and not isinstance(value, bool):
                        age_label(value)
                        continue
                except ValueError:
                    pass
            if not validator.evolve(schema=schema[field]).is_valid(value):
                raise HTTPException(422, f"Check the {field.replace('_', ' ')} field.")
        if any(inputs.get(field) is not None for field in deductibles_inapplicable(inputs)):
            raise HTTPException(422, "Use the deductible fields that apply to the selected plan design.")
        return

    normalized = dict(inputs)
    age = normalized.get("age")
    if isinstance(age, (int, str)) and not isinstance(age, bool):
        try:
            normalized["age"] = age_label(age)
        except ValueError:
            raise HTTPException(422, "Choose an age from the supported CMS bands.") from None
    error = next(validator.iter_errors(normalized), None)
    if error:
        field = next(iter(error.absolute_path), None)
        if field:
            message = f"Check the {field.replace('_', ' ')} field."
        elif error.validator == "required":
            missing = [key.replace("_", " ") for key in error.validator_value if key not in normalized]
            message = f"Complete the following fields: {', '.join(missing)}."
        else:
            message = "Check that the fields match the selected estimation method."
        raise HTTPException(422, message)


def date_ranges(frame):
    """Merge overlapping or adjacent CMS availability periods within plan year."""
    periods = frame[PERIOD].drop_duplicates().sort_values(PERIOD).itertuples(index=False, name=None)
    merged = []
    for start, end in periods:
        start, end = max(start.date(), START), min(end.date(), END)
        if start > end:
            continue
        if merged and start <= merged[-1][1] + timedelta(days=1):
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    return merged


def column_options(series):
    values = sorted(series.dropna().unique().tolist())
    if series.isna().any():
        values.append(None)
    return values


def deductibles_inapplicable(inputs):
    if inputs.get("integrated_deductible") == "Yes":
        return ["medical_deductible_usd", "drug_deductible_usd"]
    if inputs.get("integrated_deductible") == "No":
        return ["deductible_usd"]
    return []


class ProfileOptions:
    def __init__(self, service):
        self.service = service
        self.lookup_locations = service.lookup.groupby(GEO, sort=True, observed=True).indices
        self.lookup_states = sorted({state for state, _ in self.lookup_locations})
        self.columns = {field: column for column, field in service.fields.items()}

    def get(self, mode, profile):
        service = self.service
        lookup = mode == "lookup"
        options = {"age": list(service.metadata["age_bits"])}
        trained = self.lookup_locations if lookup else service.metadata["models"][mode]["trained_areas"]
        options["state_code"] = self.lookup_states if lookup else sorted({
            entry.split(" | ", 1)[0] for entry in trained
        })
        result = {"options": options, "date_ranges": [], "inapplicable": [], "ready": False, "message": None}
        state = profile.get("state_code")
        if not state:
            return result
        if state not in options["state_code"]:
            result["message"] = "This state is outside the selected method’s coverage."
            return result
        areas = ([area for region, area in self.lookup_locations if region == state]
                 if lookup else service.area_options(state, mode))
        options["rating_area"] = sorted(areas, key=lambda area: int(area.rsplit(" ", 1)[1]))
        area, age = profile.get("rating_area"), profile.get("age")
        if not area or age is None:
            return result
        if area not in areas:
            result["message"] = "This rating area is outside the selected method’s coverage."
            return result

        age = age_label(age)
        if lookup:
            candidates = service.lookup.iloc[self.lookup_locations.get((state, area), [])]
            candidates = candidates.loc[candidates["Age"].eq(age)]
        else:
            geo = service.profile.iloc[service.locations.get((state, area), [])]
            starts = geo["AvailableFrom"].unique()
            candidates = geo
            if len(starts):
                snapshots = [
                    service.observed_options(mode, state, area, age, start) for start in starts
                ]
                candidates = pd.concat(snapshots).drop_duplicates()

        result["date_ranges"] = date_ranges(candidates)
        if not result["date_ranges"]:
            result["message"] = "No 2026 profiles match this age and rating area."
            return result
        effective = profile.get("effective_date")
        if not effective:
            return result
        day = pd.Timestamp(effective)
        candidates = candidates.loc[candidates[PERIOD[0]].le(day) & candidates[PERIOD[1]].ge(day)]
        if candidates.empty:
            result["message"] = "Choose an effective date available for this age and rating area."
            return result

        statuses = set(candidates[STATUS])
        if lookup and "no_preference" in statuses:
            statuses.update(("user", "non_user"))
        options["tobacco_status"] = sorted(statuses)
        status = profile.get("tobacco_status")
        if not status:
            return result
        if status not in statuses:
            result["message"] = "Choose a tobacco rate available for this profile."
            return result

        if lookup:
            accepted = [status] if status == "no_preference" else [status, "no_preference"]
            rates = candidates.loc[candidates[STATUS].isin(accepted)]
            unique = rates.groupby("PlanId", observed=True)["MonthlyUSD"].nunique()
            options["plan_id"] = sorted(unique[unique.eq(1)].index.tolist())
            result["ready"] = profile.get("plan_id") in options["plan_id"]
            if not options["plan_id"]:
                result["message"] = "No unique published plan rate matches these inputs."
            return result

        candidates = candidates.loc[candidates[STATUS].eq(status)]
        omitted = deductibles_inapplicable(profile)
        result["inapplicable"] = omitted
        required = service.required(mode)
        for field in COVERAGE:
            if field not in required:
                continue
            series = candidates[self.columns[field]]
            if field in omitted:
                candidates = candidates.loc[series.isna()]
                continue
            options[field] = column_options(series)
            if field not in profile:
                if candidates.empty:
                    result["message"] = "No CMS plan matches that combination of coverage details."
                return result
            value = profile[field]
            if isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value):
                candidates = candidates.loc[np.isclose(series.to_numpy(float), value, rtol=0, atol=0.000001)]
            else:
                candidates = candidates.loc[series.isna() if value is None else series.eq(value)]
            if candidates.empty:
                result["message"] = "No CMS plan matches that combination of coverage details."
                return result

        result["ready"] = not candidates.empty
        return result


@asynccontextmanager
async def lifespan(app):
    artifacts = Path(os.getenv("INSUREIQ_ARTIFACT_DIR", ROOT / "artifacts")).resolve()
    service = PremiumService(artifacts)
    service.lookup = pd.read_parquet(service.inference / "exact_rates.parquet")
    schemas = {mode: load_schema(artifacts, mode) for mode in MODES}
    app.state.validators = {
        mode: Draft202012Validator(schema, format_checker=FormatChecker())
        for mode, schema in schemas.items()
    }
    app.state.schemas = schemas
    app.state.service = service
    app.state.profile_options = ProfileOptions(service)
    app.state.simulation_locations = SimulationLocations(
        os.getenv("SHIELD_LOCATION_CONFIG", Path(__file__).with_name("simulation_locations.json")),
        app.state.profile_options,
    )
    yield


app = FastAPI(title="Shield Premium API", lifespan=lifespan)
cors = [origin.strip() for origin in os.getenv("INSUREIQ_CORS_ORIGINS", "").split(",") if origin.strip()]
if cors:
    app.add_middleware(
        CORSMiddleware, allow_origins=cors, allow_methods=["GET", "POST"], allow_headers=["Content-Type"]
    )


@app.exception_handler(RequestValidationError)
async def invalid_body(request: Request, error: RequestValidationError):
    return JSONResponse(status_code=422, content={"detail": "Send a supported model and an input object."})


@app.exception_handler(Exception)
async def unexpected_error(request: Request, error: Exception):
    logger.error("Premium API request failed", exc_info=error)
    return JSONResponse(status_code=500, content={"detail": "The premium service is temporarily unavailable."})


@app.get("/api/health")
def health():
    return {"status": "ok", "plan_year": 2026, "models": list(MODES)}


@app.get("/api/schema")
def schema(model: Mode = "reduced"):
    return {
        "schema": app.state.schemas[model],
        "fields": BASE + ["plan_id"] if model == "lookup" else app.state.service.required(model),
    }


@app.post("/api/options")
def options(body: InputRequest):
    locations = app.state.simulation_locations
    inputs, _, location_message = locations.resolve(body, partial=True)
    validate(app.state.validators[body.model], inputs, partial=True)
    result = app.state.profile_options.get(body.model, inputs)
    if body.location_mode == "india":
        result["simulation_locations"] = locations.choices
        result["options"].pop("state_code")
        if location_message:
            result["message"] = location_message
    return result


@app.post("/api/predict")
def predict(body: InputRequest):
    if body.model == "lookup":
        raise HTTPException(422, "Use the published-rate endpoint for a plan lookup.")
    inputs, simulation, _ = app.state.simulation_locations.resolve(body)
    validate(app.state.validators[body.model], inputs)
    result = app.state.service.predict(inputs, body.model)
    if simulation is not None:
        result["simulation"] = simulation
    return result


class LookupInput(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    age: int | str
    tobacco_status: Tobacco
    state_code: str
    rating_area: str
    effective_date: str
    plan_id: str


@app.post("/api/lookup")
def lookup(body: LookupInput):
    inputs = body.model_dump()
    validate(app.state.validators["lookup"], inputs)
    return app.state.service.predict(inputs, "lookup")


dist = ROOT / "frontend" / "dist"
if dist.is_dir():
    app.mount("/assets", StaticFiles(directory=dist / "assets"), name="website-assets")
    app.mount("/images", StaticFiles(directory=dist / "images"), name="website-images")
    app.mount("/licenses", StaticFiles(directory=dist / "licenses"), name="font-licenses")

    @app.get("/", include_in_schema=False)
    def index():
        return FileResponse(dist / "index.html")
