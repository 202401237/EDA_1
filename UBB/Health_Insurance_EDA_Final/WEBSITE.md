# Shield

Shield is a single-page calculator for individual 2026 U.S. Marketplace premiums. The React frontend calls FastAPI, which loads the packaged LightGBM models and CMS rate catalogue through the original `PremiumService`. The India simulation uses those same models and returns U.S. dollars.

## Start locally in Windows PowerShell

Extract the ZIP, open the `Health_Insurance_EDA_Final` folder in VS Code, and run these commands from that folder. Use 64-bit Python 3.12. The bundled production build allows this quick start with Python alone.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r .\backend\requirements.txt
.\.venv\Scripts\python.exe -m uvicorn backend.app:app --host 127.0.0.1 --port 8000
```

Open **http://127.0.0.1:8000/**. The API health check is at **http://127.0.0.1:8000/api/health**.

## Edit the frontend

Keep the Python server running. In a second PowerShell terminal at the project root, use Node.js 22.12 or newer and run:

```powershell
Set-Location .\frontend
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1
```

Open **http://127.0.0.1:5173/**. Vite forwards API calls to port 8000. Run `npm.cmd run build` in `frontend` to rebuild the bundled site. Restart FastAPI after the first build so it can mount the output.

## Reproduce the example

Select **U.S. Marketplace**, open the location control, and confirm **Florida (FL)**. Choose age **40**, rating area **48**, effective date **January 1, 2026**, and **Tobacco user**. For the standard estimate, choose **HMO**, **Silver**, and **$6,250**. For the published rate lookup, select plan **19898FL0340025**. The original inputs for all three methods are under example 3 in `artifacts/inference/examples.json`.

| Method | Monthly | Annualized | Estimated monthly range |
|---|---:|---:|---:|
| Standard, Reduced LightGBM | $913.86 | $10,966.31 | $740.22–$1,087.50 |
| Full LightGBM | $952.09 | $11,425.05 | $819.80–$1,084.37 |
| CMS published rate | $878.13 | $10,537.56 | — |

Annualized results come from the original service, which multiplies the unrounded monthly value by 12 and then rounds. The prediction intervals use the existing calibration and their coverage varies across plans.

## India location simulation

In **India simulation**, open the map, select a state or union territory, and confirm. **Choose from a list** offers the same locations and makes small territories easier to select. The map also supports arrow-key navigation and Enter or Space. Select **Other / Unsupported Location** if the map does not apply. Published rate lookups are available under **U.S. Marketplace**.

The simulation resolves each location through `backend/simulation_locations.json` before the existing options and prediction services run. Every configured code must exist in both fitted models. Availability follows the mapped U.S. rating areas and observed plan profiles. For example, select **Gujarat**, then use example 1's Texas profile from `artifacts/inference/examples.json`. The result identifies **Texas (TX)** and returns the same USD model amount as that U.S. profile.

The alias review used geography, economic profiles and demographic context to pick readable examples from the model's available locations. It establishes no link between those characteristics and comparable insurance pricing. The full table contains fixed demonstration aliases, including entries chosen simply to exercise different supported rating areas.

| Selected location | Demonstration alias | Context reviewed |
|---|---|---|
| Gujarat | Texas (TX) | Coastal industry and refining. [IBEF Gujarat](https://www.ibef.org/states/gujarat) · [U.S. EIA Texas](https://www.eia.gov/states/TX/analysis) |
| Maharashtra | Michigan (MI) | Both have automotive activity. The wider economies differ. [IBEF Maharashtra](https://www.ibef.org/states/maharashtra) · [Michigan Economic Development Corporation](https://www.michiganbusiness.org/industries/mobility-and-automotive-manufacturing/) |
| Punjab | Kansas (KS) | Wheat is an important crop in both regions. [IBEF Punjab](https://www.ibef.org/states/punjab) · [USDA Kansas](https://www.nass.usda.gov/Quick_Stats/Ag_Overview/stateOverview.php?state=KANSAS) |
| Rajasthan | Arizona (AZ) | Both include arid landscapes. [IBEF Rajasthan](https://www.ibef.org/states/rajasthan) · [U.S. State Climate Summaries](https://statesummaries.ncics.org/chapter/az/) |
| Delhi | Texas (TX) | Delhi is heavily urban. Texas is a supported demonstration code, with no population-density match claimed. [Economic Survey of Delhi](https://delhiplanning.delhi.gov.in/sites/default/files/Planning/ch._14_housing_and_urban_development.pdf#page=2) · [U.S. Census QuickFacts](https://www.census.gov/quickfacts/TX) |
| Karnataka | North Carolina (NC) | Both include established technology clusters. [IBEF Karnataka](https://www.ibef.org/states/karnataka) · [North Carolina Commerce](https://www.commerce.nc.gov/business/key-industries-north-carolina/information-technology) |

The SVG uses generalized [DataMeet boundaries](https://projects.datameet.org/maps/states/) distributed as [geoBoundaries India ADM1, IND-ADM1-93758946](https://www.geoboundaries.org/api/current/gbOpen/IND/ADM1/) under [CC BY 2.5 India](https://creativecommons.org/licenses/by/2.5/in/). The source polygons were reprojected, simplified for on-screen use and converted into SVG paths. The supplied map boundaries are suitable for location selection at national scale.

## Prepare a deployment

Verify permission to publish the supplied watercolor first, or replace it with an authorized equivalent. The local artwork is `frontend/public/images/hero-illustration.webp`. Rebuild after replacing it. Treat the included screenshots as local review material while artwork permission is pending.

Deploy with a Python 3.12 host that supports the pinned native LightGBM and PyArrow packages. On Linux, install the platform OpenMP runtime required by LightGBM. Start with one worker and size memory for both fitted models and the rate catalogue per worker.

1. Build from `frontend/` with `npm ci` and `npm run build`.
2. Copy `frontend/dist/`, `backend/`, the root `requirements.txt`, and `artifacts/` to the application host. Keep the folder layout. The `dataset/raw/` files support the original EDA notebook and are unnecessary for website inference.
3. Install `python -m pip install -r backend/requirements.txt` and run `python -m uvicorn backend.app:app --host 0.0.0.0 --port 8000` from the project root. Route HTTPS traffic through the platform proxy and use `/api/health` for health checks.
4. Smoke-test the example profile through the deployed page. The API routes and frontend can share an origin, so the default setup needs no cross-origin configuration.

| Optional environment variable | Purpose |
|---|---|
| `INSUREIQ_ARTIFACT_DIR` | Absolute path to a different artifacts directory on the Python host. |
| `INSUREIQ_CORS_ORIGINS` | Explicit comma-separated frontend origins when the frontend and API are hosted separately. |
| `VITE_API_BASE_URL` | Backend origin set before building a separately hosted frontend. Leave unset for same-origin hosting. |
| `INSUREIQ_DEV_BACKEND` | Vite proxy target for local development. Defaults to `http://127.0.0.1:8000`. |
| `SHIELD_LOCATION_CONFIG` | Optional JSON file for the India-to-U.S. demonstration aliases. Defaults to `backend/simulation_locations.json`. |

The unmodified notebook instructions are in `README.md`. The font licenses are included in `frontend/public/licenses/`.
