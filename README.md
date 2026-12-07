# Shield — Health Insurance Intelligence

**Exploratory Data Analysis · Statistical Inference · Machine Learning · Interactive Premium Prediction**

Shield is an end-to-end academic health insurance analytics and premium estimation project built using real, published 2026 U.S. Marketplace insurance data. It combines exploratory data analysis (EDA), statistical testing, feature engineering, machine learning, uncertainty estimation and an interactive web application.

The system estimates gross monthly individual medical insurance premiums using trained LightGBM regression models and offers a separate lookup of exact published CMS rates. It also includes an interactive India map for an educational location simulation.

> **Important:** The models were trained on U.S. insurance data, not Indian insurance data. India simulation uses fixed U.S. location aliases and returns USD amounts. It is not an Indian insurance quotation or a production underwriting system.

**Course:** IT462 — Exploratory Data Analysis | **Institution:** Dhirubhai Ambani University

**Repository:** [EDA_1](https://github.com/202401237/EDA_1) · [Shield project directory](https://github.com/202401237/EDA_1/tree/main/UBB/Health_Insurance_EDA_Final)

## Live Application Demo

**Website:** [Insurance Intelligence – Live Demo](https://shield-health-frontend-ol4s.vercel.app/)

Explore our interactive web application for insurance premium estimation, published-rate lookup, and data-driven decision support. The project provides insights relevant to risk assessment and underwriting analysis.

The application demonstrates the practical implementation of our Exploratory Data Analysis (EDA) and Machine Learning model.

> **Scope:** The current Shield application focuses on health insurance premium estimation. Customer churn evaluation is not an implemented feature of this application.

## Contents

- [Live Application Demo](#live-application-demo)
- [Objectives](#objectives)
- [Dataset](#dataset)
- [Methodology](#methodology)
- [Key findings](#key-findings)
- [Machine learning models](#machine-learning-models)
- [Model evaluation](#model-evaluation)
- [Website and prediction workflow](#website-and-prediction-workflow)
- [Technology stack](#technology-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [API reference](#api-reference)
- [Deployment](#deployment)
- [Limitations](#limitations)
- [Team](#team)

## Objectives

- Investigate the relationship between health insurance premiums and age, tobacco usage, geography and plan design using verified public data.
- Clean and reconcile large insurance datasets without removing legitimate high premiums or inventing missing information.
- Apply statistical and graphical EDA to identify important patterns and relationships.
- Compare regression algorithms and feature configurations on unseen insurance plans.
- Build a reduced-input model that balances usability and predictive performance.
- Provide a reproducible, interactive prediction system with explicit profile validation and uncertainty estimates.

## Dataset

The project uses the August 2026 release of the [CMS Exchange Public Use Files (PUFs)](https://www.cms.gov/marketplace/resources/data/public-use-files), published by the U.S. Centers for Medicare & Medicaid Services.

| Source file | Purpose |
| --- | --- |
| `rate-puf.csv` | Published rates by plan, rating area, age, tobacco schedule and effective period |
| `plan-attributes-puf.csv` | Market eligibility, plan design, metal level, deductibles and other coverage attributes |
| `business-rules-puf.csv` | Independent cross-check of market and dental classifications |

The prediction target is the **gross monthly individual medical premium in USD**, before subsidies. Each eligible observation represents a plan rate for a rating area, effective period, age band and tobacco status.

### Data preparation summary

| Stage | Number of rows |
| --- | ---: |
| Original Rate PUF | 2,235,761 |
| Eligible base individual-medical observations | 1,235,067 |
| Additional separately published tobacco rates | 1,097,469 |
| Final eligible rate catalogue | **2,332,536** |
| Whole-plan modelling sample | **308,703** |

The rate data are joined to plan attributes using validated many-to-one joins. Duplicate and conflicting rate keys are checked, and non-eligible plans are excluded. Valid separately published tobacco rates are expanded into their own observations; rates are not fabricated for missing categories.

## Methodology

```mermaid
flowchart TD
    A[CMS Public Use Files] --> B[Data audit and validated joins]
    B --> C[Eligibility filtering and rate normalization]
    C --> D[Whole-plan sampling and partitions]
    D --> E[Missingness, outliers and graphical EDA]
    E --> F[Statistical inference and feature engineering]
    F --> G[Regression comparison and validation]
    G --> H[Full and Reduced LightGBM]
    H --> I[Conformal calibration and unseen-plan testing]
    I --> J[Saved models and schemas]
    C --> K[Price-free profile inventory]
    C --> L[Published rate catalogue]
    J --> M[Premium Service / FastAPI]
    K --> M
    L --> M
    M --> N[React website and Jupyter demo]
```

### 1. Sampling and leakage prevention

The modelling sample is divided by **whole standard plans**, rather than randomly splitting individual rate rows. This prevents rates from the same plan's pricing curve appearing in both training and testing. The final test partition remains isolated during feature and model selection.

| Partition | Rows | Plans |
| --- | ---: | ---: |
| Training | 190,842 | 389 |
| Validation | 47,073 | 88 |
| Calibration | 23,919 | 45 |
| Final test | 46,869 | 72 |
| **Total** | **308,703** | **594** |

The final packaged estimators were refitted on the combined 237,915 training and validation rates. Calibration and final test groups remain separate. Random seed 42 is used in the analysis for reproducibility.

### 2. Missing-value analysis

- Examine missing-value counts, patterns and associations with plan design.
- Distinguish structural or inapplicable fields from genuinely missing values (MCAR, MAR and MNAR are considered as diagnostic concepts).
- Compare masked reconstruction approaches, including median, KNN and iterative random-forest methods, using validation data.
- Preserve applicable missing-value semantics in the final tree-model features instead of indiscriminately filling every blank.

### 3. Outlier detection and transformations

The EDA investigates IQR, standard and modified Z-scores, group-aware detection, Isolation Forest and Local Outlier Factor. It also compares log, Box–Cox, Yeo–Johnson, robust scaling and capping in sensitivity experiments. Verified high premiums are retained rather than deleted solely because they are unusual.

### 4. Graphical EDA and statistical inference

The notebook explores univariate distributions, bivariate associations and multivariate relationships through histograms, box plots, ECDFs, grouped comparisons and correlation analysis. It examines Pearson and Spearman associations, multicollinearity using VIF, mutual information, matched tobacco comparisons, issuer-level bootstrap intervals and hypothesis tests with Holm multiple-testing correction.

These analyses are descriptive evidence from an administrative rate catalogue, not proof of causality.

### 5. Feature engineering and model selection

- Use CMS age bands and federal age factors, including age-adjusted target normalization and restoration to USD.
- Represent geography with a state–rating-area composite and preserve effective-date availability.
- Respect integrated and separate deductible designs and their applicability.
- Compare linear/regularized regressions and tree-based models, including LightGBM and CatBoost, against simple baselines.
- Compare 5-, 8-, 10- and full-input configurations; select models using validation MAE with RMSE as a tie-breaker.
- Fit encoders and other learned preprocessing without using final test targets.

## Key findings

The executed EDA notebook reports the following results:

| Finding | Result |
| --- | ---: |
| Median monthly development premium | $771.47 |
| Spearman correlation: age and premium | 0.777 |
| Matched median tobacco increment at age 40 | $102.66 |
| Premium observations flagged by pooled IQR | 11,229 (4.72%) |
| Prespecified hypotheses rejected after correction | 4 of 6 |

The analysis identifies age and tobacco as particularly important predictive factors, while geography, metal level and plan design influence premium comparisons. Grouped permutation importance and SHAP are used to investigate model behaviour. Valid outliers are retained in the final dataset.

## Machine learning models

### Standard estimate — Reduced LightGBM

The standard calculator uses eight raw input fields (ten engineered predictor columns):

| Input | Description |
| --- | --- |
| `age` | Individual age or supported CMS age band |
| `tobacco_status` | Published tobacco rating category |
| `state_code` | U.S. state code |
| `rating_area` | Geographic insurance rating area |
| `effective_date` | Date within an available 2026 rate period |
| `plan_type` | Coverage/network plan type, such as HMO |
| `metal_level` | Plan metal tier |
| `deductible_usd` | Applicable deductible amount |

### Advanced estimate — Full LightGBM

The full model uses 18 raw inputs (20 engineered predictor columns). In addition to the eight standard fields, it includes issuer ID, HSA eligibility, national network, design type, out-of-service-area coverage, integrated deductible status, medical and drug deductibles, maximum out-of-pocket amount (MOOP) and actuarial value.

Both configurations use trained models and fitted preprocessing stored as Joblib artifacts. Prediction does not require retraining.

### Exact published rate lookup

The lookup mode is separate from machine learning. It uses a plan ID together with age, tobacco status, state, rating area and effective date to retrieve an unambiguous rate from the CMS catalogue. It is not an ML accuracy measurement or a fallback that silently replaces model estimates.

## Model evaluation

Final results below come from [`results/final_model_metrics.json`](results/final_model_metrics.json), on **46,869 rates from 72 unseen plans**. Dollar error metrics measure monthly premiums.

| Metric | Full LightGBM | Reduced LightGBM |
| --- | ---: | ---: |
| R² (higher is better) | **0.8936** | 0.8869 |
| MAE (lower is better) | **$123.43** | $126.64 |
| RMSE | **$187.37** | $193.25 |
| Median absolute error | **$73.41** | $80.10 |
| MAPE | 12.74% | **12.67%** |
| Plan-balanced MAE | **$93.91** | $97.96 |
| Supported test profiles | 79.11% | **100%** |

The full model has lower overall MAE and RMSE, while the reduced model requires fewer inputs and supports more profiles in this particular test set. The supported-only full-model MAE is $116.76. The 100% reduced-model support figure applies to this test set, not to every possible customer or location. R² is explained variance relative to a baseline, not a percentage of correct predictions.

### Prediction intervals

Split conformal calibration uses a separate set of 45 plans. The pointwise variant uses one randomly sampled rate per calibration plan; the whole-plan variant uses the maximum absolute error within each plan.

| Test coverage measure | Full | Reduced |
| --- | ---: | ---: |
| Pointwise interval — row coverage | 68.75% | 76.65% |
| Whole-plan interval — row coverage | 97.98% | 99.16% |
| Whole-plan interval — all rows in a plan | 87.50% | 91.67% |

The nominal calibration level is 90%. Actual pointwise coverage falls short, and whole-plan intervals are wider; neither should be treated as a guarantee for a new customer. The website's example ranges use the pointwise interval.

## Website and prediction workflow

Shield provides a responsive single-page premium calculator with an interactive location selector, dynamically filtered input options and monthly/annualized results.

1. Select U.S. Marketplace or India simulation mode.
2. Choose a location and the required available profile fields.
3. Select the standard or advanced estimate, or the U.S.-only published rate lookup.
4. The FastAPI backend validates the schema, supported model geography and applicable CMS profile.
5. The prediction service loads the fitted estimator or performs the separate catalogue lookup.
6. The UI displays the result in USD, including a calibrated monthly range for model estimates. Annualized premiums equal the unrounded monthly value multiplied by 12, then rounded.

The availability inventory contains 33,349 price-free profile records. Published prices are stored in a separate 2,332,536-row lookup catalogue. The availability inventory does not supply the target to the models.

### India map simulation

Users can select a state or union territory on the interactive map or through an accessible list. Keyboard navigation is also supported. The backend maps Indian locations to fixed U.S. demonstration aliases, for example:

| Indian location | U.S. alias |
| --- | --- |
| Gujarat | Texas (TX) |
| Maharashtra | Michigan (MI) |
| Punjab | Kansas (KS) |
| Rajasthan | Arizona (AZ) |
| Karnataka | North Carolina (NC) |

These aliases are demonstration choices, not an actuarially validated correspondence between insurance markets. All outputs remain U.S. dollars. Exact published rate lookup is available only for U.S. Marketplace mode.

### Example prediction

For a supported Florida profile (age 40, rating area 48, effective January 1, 2026, tobacco user), the packaged example produces:

| Method | Monthly premium | Annualized premium | Estimated monthly range |
| --- | ---: | ---: | --- |
| Reduced LightGBM | $913.86 | $10,966.31 | $740.22–$1,087.50 |
| Full LightGBM | $952.09 | $11,425.05 | $819.80–$1,084.37 |
| CMS published rate | $878.13 | $10,537.56 | Not applicable |

For the standard estimate use HMO, Silver and a $6,250 deductible; for the full estimator use the full profile in example 3 of [`artifacts/inference/examples.json`](artifacts/inference/examples.json). For lookup use plan `19898FL0340025`.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Data analysis | Python 3.12, NumPy, Pandas, SciPy, Statsmodels |
| Visualization | Matplotlib, Seaborn, Missingno |
| Machine learning | Scikit-learn, LightGBM, CatBoost, Optuna, SHAP |
| Model persistence and storage | Joblib, Apache Parquet, PyArrow, JSON |
| Backend | FastAPI, Uvicorn, JSON Schema |
| Frontend | React 19, TypeScript, Vite, CSS, Lucide React |
| Interactive analysis | Jupyter Notebook, ipywidgets |
| Version control | Git, GitHub, Git LFS |

## Project structure

```text
Health_Insurance_EDA_Final/
├── Health_Insurance_Complete_EDA.ipynb  # Full research and EDA workflow
├── Premium_Prediction_Demo.ipynb        # Standalone prediction demo
├── README.md
├── WEBSITE.md
├── requirements.txt
├── requirements-eda.txt
├── dataset/
│   └── raw/
│       ├── rate-puf.csv
│       ├── plan-attributes-puf.csv
│       └── business-rules-puf.csv
├── artifacts/
│   ├── full_model/
│   │   ├── model.joblib
│   │   └── input_schema.json
│   ├── reduced_model/
│   │   ├── model.joblib
│   │   └── input_schema.json
│   └── inference/
│       ├── premium_service.py
│       ├── prediction_widgets.py
│       ├── metadata.json
│       ├── calibration.json
│       ├── exact_rates.parquet
│       ├── profile_availability.parquet
│       ├── lookup_schema.json
│       └── examples.json
├── backend/
│   ├── app.py
│   ├── simulation.py
│   ├── simulation_locations.json
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── Calculator.tsx
│   │   ├── IndiaMap.tsx
│   │   ├── LocationSelector.tsx
│   │   └── india-boundaries.json
│   ├── public/
│   ├── package.json
│   └── vite.config.ts
├── results/
│   ├── final_model_metrics.json
│   └── statistical_tables/
└── screenshots/
```

## Getting started

### Prerequisites

- Git and Git LFS (install from [git-lfs.com](https://git-lfs.com/))
- 64-bit Python 3.12
- Node.js 22.12 or newer, with npm
- VS Code with Python and Jupyter extensions for notebooks (optional for the website)

### 1. Clone the repository

```powershell
git lfs install
git clone https://github.com/202401237/EDA_1.git
cd EDA_1
git lfs pull
cd UBB/Health_Insurance_EDA_Final
```

Git LFS is required to retrieve large tracked files instead of their pointer files. If you already have an extracted project ZIP, open the `Health_Insurance_EDA_Final` directory directly.

### 2. Start the backend (Windows PowerShell)

Run from the project directory:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -m uvicorn backend.app:app --host 127.0.0.1 --port 8000
```

- Health check: <http://127.0.0.1:8000/api/health>
- Interactive API documentation: <http://127.0.0.1:8000/docs>

On macOS/Linux, use `python3.12 -m venv .venv` and `.venv/bin/python` in place of the Windows-specific interpreter commands. LightGBM may require the platform OpenMP runtime. On Windows, install the x64 Microsoft Visual C++ Redistributable if LightGBM reports a missing DLL.

### 3. Start the frontend

Keep the backend running. Open a second terminal in the project directory:

```powershell
cd frontend
npm ci
npm run dev
```

Open <http://localhost:5173/>. Vite forwards local `/api` requests to the backend on port 8000.

For a production-style local build, run `npm run build` from `frontend/` and restart the backend. FastAPI serves the built application at <http://127.0.0.1:8000/> when `frontend/dist/` exists.

### 4. Run the standalone prediction notebook

From the project directory:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Open `Premium_Prediction_Demo.ipynb`, select the `.venv` Python kernel and click **Run All**. Select the model and supported inputs, then click **Predict Premium**. The saved artifacts are sufficient for this demo; raw CSV files and model retraining are not needed.

### 5. Reproduce the full EDA

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-eda.txt
```

Open `Health_Insurance_Complete_EDA.ipynb` using the same kernel and run its cells in order. Ensure all three raw source CSVs are present. The notebook retains historical executed outputs; regenerated final model metrics are provided separately in `results/`.

## API reference

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Check service status and available model modes |
| GET | `/api/schema?model=reduced` | Retrieve the input schema and required fields |
| POST | `/api/options` | Obtain valid options for the current partial profile |
| POST | `/api/predict` | Generate a full or reduced ML estimate |
| POST | `/api/lookup` | Retrieve a matching published CMS rate |

The backend performs schema validation and observed-profile checks. Unsupported combinations are reported rather than returning misleading estimates. See `/docs` for the interactive request schemas and [`WEBSITE.md`](WEBSITE.md) for further setup details.

## Deployment

The application supports same-origin deployment or separate frontend/backend hosting. For a split Render/Vercel setup, use the following configuration as a starting point (not a verified live deployment):

| Setting | Backend — Render | Frontend — Vercel |
| --- | --- | --- |
| Root directory | `UBB/Health_Insurance_EDA_Final` | `UBB/Health_Insurance_EDA_Final/frontend` |
| Runtime | Python 3.12 | Node.js 22.12+ |
| Build command | `pip install -r backend/requirements.txt` | `npm run build` |
| Start command / output | `uvicorn backend.app:app --host 0.0.0.0 --port $PORT` | `dist` |
| Environment variable | `INSUREIQ_CORS_ORIGINS` = actual frontend origin | `VITE_API_BASE_URL` = actual backend origin |

Ensure the backend receives the actual Git LFS artifact files, not pointer text. The backend requires the `artifacts/` directory and native LightGBM/PyArrow dependencies; raw dataset CSVs are not needed for inference. Start with one backend worker and provide sufficient memory for both models and the catalogue. Use `/api/health` and the example profile for smoke tests.

Other supported environment variables include `INSUREIQ_ARTIFACT_DIR`, `INSUREIQ_DEV_BACKEND` and `SHIELD_LOCATION_CONFIG`. No production URL is assumed here. Verify publication rights for the supplied hero illustration, or replace it with authorized artwork, before publishing the website or its screenshots.

## Limitations

- The training target is a published gross monthly U.S. individual medical premium for plan year 2026, not a subsidized payment, family invoice or personalized insurance quote.
- The India map is a simulation only; real Indian premium prediction needs appropriate Indian data and independent validation.
- Predictions are limited to supported geography, categories and observed plan profiles. Unseen issuers, locations and future years can have different error characteristics.
- The source catalogue has repeated and dependent rate observations and no enrollment weighting; descriptive findings should not be interpreted as population-level causal effects.
- Model estimates have nonzero prediction error and empirical interval coverage can differ from the nominal level.
- Exact lookup requires a valid plan ID and a unique matching published rate.

## Team

**IT462 — Exploratory Data Analysis, Dhirubhai Ambani University**

| Team member | Student ID | Role |
| --- | --- | --- |
| Jay Vaghela | 202401237 | Group Leader |
| Utsav Bechara | 202401021 | Team Member |
| Jenish Devganiya | 202403052 | Team Member |
| Sahil Gondaliya | 202401058 | Team Member |

## References and acknowledgements

- [CMS Exchange Public Use Files](https://www.cms.gov/marketplace/resources/data/public-use-files)
- [2026 Rate PUF data dictionary](https://www.cms.gov/files/document/rate-datadictionary-py26.pdf)
- [2026 Plan Attributes PUF data dictionary](https://www.cms.gov/files/document/planattributes-datadictionary-py26.pdf)
- [CMS federal age-factor guidance](https://www.cms.gov/CCIIO/Resources/Regulations-and-Guidance/Downloads/Final-Guidance-Regarding-Age-Curves-and-State-Reporting-12-16-16.pdf)
- [DataMeet state boundaries](https://projects.datameet.org/maps/states/) via [geoBoundaries India ADM1](https://www.geoboundaries.org/api/current/gbOpen/IND/ADM1/) (source identifier IND-ADM1-93758946), under [CC BY 2.5 India](https://creativecommons.org/licenses/by/2.5/in/).
- Font licenses are included in `frontend/public/licenses/`.

No project-wide open-source license is asserted here. Refer to the applicable dataset and third-party asset terms.

---

**Shield — From exploratory data analysis to an interactive, evidence-based insurance premium estimation system.**
