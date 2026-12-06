"""Resolve explicitly selected Indian demonstration aliases before inference."""
import json
from pathlib import Path

from fastapi import HTTPException


class SimulationLocations:
    def __init__(self, config_path, profile_options):
        config = json.loads(Path(config_path).read_text(encoding="utf-8"))
        self.locations = config["locations"]
        self.us_names = config["us_state_names"]
        if self.locations["OTHER"]["us_state"] is not None:
            raise ValueError("Other / Unsupported Location must have no simulation alias.")
        self.choices = [
            {"id": key, "name": location["name"], "supported": location["us_state"] is not None}
            for key, location in self.locations.items()
        ]
        self.choices.sort(key=lambda item: (item["id"] == "OTHER", item["name"]))
        for mode in ("reduced", "full"):
            trained = profile_options.get(mode, {})["options"]["state_code"]
            for key, location in self.locations.items():
                state = location["us_state"]
                if state is not None and (state not in trained or state not in self.us_names):
                    raise ValueError(f"Simulation location {key} has an invalid alias for {mode}: {state}")

    def resolve(self, request, *, partial=False):
        inputs = request.inputs
        key = request.simulation_location
        if request.location_mode == "us":
            if key is not None:
                raise HTTPException(422, "Switch to India simulation to use an Indian location.")
            return inputs, None, None

        if request.model == "lookup":
            raise HTTPException(422, "Published rate lookup is available in U.S. Marketplace mode.")
        if "state_code" in inputs:
            raise HTTPException(422, "Select an Indian location to resolve its U.S. simulation state.")

        if key is None and partial:
            return inputs, None, None
        location = self.locations.get(key)
        if location is None:
            raise HTTPException(422, "Select a valid state or union territory for the simulation.")
        state = location["us_state"]
        if state is None:
            message = "This location has no simulation mapping. Select a mapped Indian location or switch to U.S. Marketplace mode."
            if partial:
                return inputs, None, message
            raise HTTPException(422, message)
        return {**inputs, "state_code": state}, {
            "india_location": location["name"],
            "us_state_code": state,
            "us_state_name": self.us_names[state],
            "mapping_basis": "illustrative_alias",
        }, None
