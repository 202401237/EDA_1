"""Export Shield's saved EDA evidence without reopening datasets or running models.

Run from any directory with Python 3.12: python scripts/extract_eda_evidence.py
Cell and output indices are zero-based. Notebook tables retain their printed precision.
"""

import base64
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import struct

ROOT = Path(__file__).resolve().parents[1]
FRONTEND = ROOT / "frontend"
NUMERICAL = "Age-band order, combined / medical / drug deductible, MOOP, actuarial value"
NULLABLE = "Combined / medical / drug deductible, actuarial value"
COST = "Combined / medical / drug deductible, MOOP, actuarial value"
RATE = "Monthly premium"
MONEY = "USD"
ERROR = "USD/month"
RATIO = "Ratio"
MIXED = "USD, ratio or age-band order by field"
DEV = "Development rates (training + validation, 237,915 rows)"
PLOT_DEV = "8,500 development rates sampled for plotting"
MASK = "Observed attributes of validation plans, artificially masked for reconstruction"
TEST = "46,869 held-out rates from 72 previously unseen plans"
VAL = "Held-out validation plans"
SAMPLE = "Selected whole-plan sample (308,703 rates)"
AGE = "Age bands"
DESIGN = "Plan type, metal, tobacco, HSA, network, deductible design"
DIMENSIONS = "State, state/rating area, issuer, design, out-of-service coverage, availability date"

# Each entry identifies the plotted evidence, its population and units, and a
# web panel driven by numbers where the bundle contains a corresponding table.
FIGURES = [
    (15, 0, "sampling", "01_numerical_ecdf", "Catalogue and sample ECDFs", "ECDF", "Combined deductible, MOOP, actuarial value", "Sampled predictors from the eligible catalogue and selected plan sample", "USD and ratio", ""),
    (16, 0, "sampling", "02_category_proportions", "State, metal and tobacco shares", "Grouped bars", "State, metal, tobacco schedule", "Eligible catalogue and selected plan sample", "% of rates", "sampling-comparison"),
    (20, 0, "missing", "01_missing_count", "Missing values by count", "Horizontal bars", NULLABLE, DEV, "Rate rows", "missing-field"),
    (20, 2, "missing", "02_missing_percentage", "Missing values by share", "Horizontal bars", NULLABLE, DEV, "% of rates", "missing-field"),
    (21, 0, "missing", "03_missingno_matrix", "500-row missingness matrix", "Missingness matrix", "All development fields", "500 seeded development rates sorted by integrated deductible design", "Observed or blank", ""),
    (22, 0, "missing", "04_missingness_heatmap", "Binary missingness by rate", "Binary heatmap", NULLABLE, "Same 500 seeded development rates, sorted by deductible design", "Observed or blank", ""),
    (23, 0, "missing", "05_pattern_frequency", "Recurring blank patterns", "Bars", NULLABLE, DEV, "Rate rows", "missing-patterns"),
    (24, 0, "missing", "06_complete_vs_incomplete", "Complete and incomplete rates", "Bars", "All development fields", DEV, "Rate rows", "missing-patterns"),
    (25, 0, "missing", "07_missingness_by_groups", "Blanks by plan characteristics", "Grouped bars", f"{NULLABLE} by plan type, metal and deductible design", DEV, "% of rates", "design-missing"),
    (26, 0, "missing", "08_missingness_correlation", "Co-missingness correlations", "Diverging heatmap", NULLABLE, DEV, "Binary Pearson φ", "co-missing"),
    (32, 0, "imputation", "01_numeric_mae", "Numeric reconstruction MAE", "Grouped bars", COST, MASK, "USD and ratio", "imputation-results"),
    (32, 2, "imputation", "02_numeric_rmse", "Numeric reconstruction RMSE", "Grouped bars", COST, MASK, "USD and ratio", "imputation-results"),
    (33, 0, "imputation", "03_categorical_reconstruction", "Categorical accuracy and macro F1", "Grouped bars", "HSA eligibility, national network, plan type", MASK, "Share and macro F1", "categorical-reconstruction"),
    (34, 0, "imputation", "04_observed_vs_imputed", "Observed and reconstructed values", "Scatter", COST, MASK, "USD and ratio", ""),
    (35, 0, "imputation", "05_reconstructed_distributions", "Observed and reconstructed ECDFs", "ECDF", COST, MASK, "USD and ratio", ""),
    (36, 0, "imputation", "06_imputation_boxplots", "Imputation box plots", "Box plots", COST, MASK, "USD and ratio", ""),
    (37, 1, "imputation", "07_before_after_missingness", "Before and after treatment", "Grouped bars", COST, SAMPLE, "Rate rows", "imputation-treatment"),
    (40, 0, "outliers", "01_numerical_boxplots", "Numeric field box plots", "Box plots", NUMERICAL, DEV, MIXED, "distribution-box"),
    (41, 0, "outliers", "02_premium_boxplot", "Gross premium box plot", "Box plot", RATE, DEV, ERROR, "distribution-box"),
    (42, 0, "outliers", "03_premium_zscores", "Premium Z-scores", "Histogram", RATE, DEV, "Z-score", ""),
    (43, 0, "outliers", "04_iqr_thresholds", "IQR and MAD fences", "Histogram with thresholds", RATE, DEV, ERROR, "outlier-flags"),
    (44, 0, "outliers", "05_group_robust", "Robust flags by state and metal", "Horizontal bars", RATE, DEV, "% of rates flagged", ""),
    (45, 1, "outliers", "06_multivariate_anomalies", "Isolation Forest and LOF", "Scatter", f"{AGE}, {RATE}", "Seeded development subsample for multivariate anomaly flags", "Age-band order and USD/month", ""),
    (48, 0, "outliers", "07_histograms_and_kde", "Target transformations and density", "Histogram + KDE", RATE, "Training premiums in each transformation experiment", "USD/month or transformed scale", ""),
    (48, 2, "outliers", "08_normal_qq", "Target Q–Q plots", "Normal probability plots", RATE, "Training premiums in each transformation experiment", "Standardized quantiles", ""),
    (49, 0, "outliers", "09_treatment_boxplots", "Transformed target box plots", "Box plots", RATE, "Training premiums by target treatment", "USD/month or standardized position", ""),
    (50, 2, "outliers", "10_validation_treatment", "Target treatment benchmark", "Grouped bars", RATE, VAL, ERROR, "target-treatment"),
    (53, 0, "relationships", "01_numeric_histograms", "Numeric histograms and density", "Histogram + KDE", NUMERICAL, PLOT_DEV, MIXED, ""),
    (54, 0, "relationships", "02_numeric_ecdf", "Numeric empirical distributions", "ECDF", NUMERICAL, PLOT_DEV, MIXED, ""),
    (55, 0, "relationships", "03_premium_distribution", "Premium distribution", "Histogram, box plot and ECDF", RATE, "8,500 development rates for plots, all development rates for statistics", ERROR, "distribution-box"),
    (56, 0, "relationships", "04_design_counts", "Plan design counts", "Bars", DESIGN, PLOT_DEV, "Sampled rates", "category-counts"),
    (57, 0, "relationships", "05_category_proportions", "Geography and category shares", "Bars", DIMENSIONS, DEV, "% of rates", "category-counts"),
    (60, 0, "relationships", "01_numeric_scatter_and_fit", "Numeric fields versus premium", "Scatter + regression", f"{NUMERICAL} versus {RATE}", "2,450 seeded rates from the development plotting subsample", "Field units and USD/month", "premium-association"),
    (61, 0, "relationships", "02_category_boxplots", "Premium box plots by group", "Box plots", "State, metal, plan type, tobacco, HSA, network, integrated deductibles, issuer", PLOT_DEV, ERROR, ""),
    (62, 0, "relationships", "03_means_and_medians", "Mean and median premiums", "Grouped bars", DESIGN, PLOT_DEV, ERROR, ""),
    (63, 0, "relationships", "04_group_violins", "Premium violins by plan and tobacco", "Violin plots", "Plan type, tobacco status", PLOT_DEV, ERROR, ""),
    (66, 0, "relationships", "01_pearson_spearman", "Pearson and Spearman matrices", "Diverging heatmaps", f"{NUMERICAL}, {RATE}", DEV, "Pairwise correlation", "premium-association"),
    (67, 0, "relationships", "02_pairplot", "Pairwise distributions by plan type", "Pair plot", "Age, MOOP, actuarial value, premium, plan type", "650 complete cases from the development plotting subsample", MIXED, ""),
    (68, 0, "relationships", "03_age_rating_interactions", "Age × tobacco and age × metal", "Line plots", f"{AGE}, tobacco status, metal, {RATE}", DEV, ERROR, ""),
    (69, 0, "relationships", "04_state_metal_heatmap", "State × metal premium heatmap", "Sequential heatmap", f"State, metal, {RATE}", "12 most frequent development states", ERROR, "state-metal"),
    (70, 0, "relationships", "05_benefit_interactions", "Benefit design and cost interactions", "Line and scatter", "Plan type, deductible, actuarial value, premium", PLOT_DEV, MONEY, ""),
    (71, 2, "relationships", "06_vif_and_information", "Collinearity and mutual information", "Bars", NUMERICAL, "Training subsample, applicable observations by field", "VIF and MI (nats)", "mutual-information"),
    (74, 0, "inference", "01_matched_effect_intervals", "Matched premium contrasts", "Forest plot", "Age, tobacco status, metal", "Matched development rates summarized at issuer level", ERROR, "matched-effects"),
    (75, 0, "inference", "02_independent_reference_groups", "Issuer reference group comparisons", "Box plot and scatter", "Metal level, combined deductible and premium", "One reference plan per issuer at age 40", ERROR, ""),
    (76, 0, "inference", "03_adjusted_tests", "Holm-adjusted tests", "Horizontal bars", "Six primary hypotheses", "Matched issuer summaries or issuer reference plans by test", "−log₁₀ adjusted p", "holm-tests"),
    (86, 0, "models", "01_validation_scorecards", "Validation model rankings", "Horizontal bars", "Evaluated regressors", VAL, "MAE, RMSE in USD/month and R²", "model-rank"),
    (87, 0, "features", "01_ablation_comparison", "Raw and engineered features", "Horizontal bars", "Predictor configurations", VAL, ERROR, "ablation"),
    (88, 1, "models", "02_learning_curves", "Whole-plan learning curves", "Line plots", "Training rows and prediction error", "Nested whole training plans and fixed validation plans", ERROR, "learning-curves"),
    (91, 0, "features", "02_input_tradeoff", "Input count, error and profile support", "Line plots", "5, 8, 10 and 18 inputs", VAL, "USD/month and % supported", "input-tradeoff"),
    (94, 1, "features", "03_grouped_permutation", "Grouped permutation importance", "Horizontal bars", "Related predictor blocks", "3,400 validation rates", "Increase in MAE (USD/month)", "permutation"),
    (95, 0, "evaluation", "03_shap_summary", "Tree SHAP summary", "Beeswarm", "Full model predictors", "300 sampled validation rates", "Fitted response scale", ""),
    (99, 0, "evaluation", "04_final_test_diagnostics", "Actual, estimated and residual premiums", "Scatter and histogram", RATE, "6,500 held-out rates sampled from the full-model test set", ERROR, ""),
    (100, 3, "evaluation", "05_segment_errors", "Errors by premium, state and metal", "Horizontal bars", "Premium range, state, metal", TEST, ERROR, "segment-errors"),
    (101, 0, "evaluation", "06_conformal_evaluation", "Conformal coverage and interval width", "Grouped bars", "Full and reduced models, point and whole-plan intervals", TEST, "% covered and USD", "test-intervals"),
]

TABLES = {
    "candidates": (13, 0), "candidateDistances": (13, 1), "partitions": (13, 3),
    "sampleSimilarity": (13, 5), "missing": (19, 0), "patterns": (19, 2),
    "missingAssociations": (28, 0), "designMissing": (28, 1), "imputation": (30, 4),
    "categoricalImputation": (31, 0), "treatment": (37, 0), "outliers": (39, 0),
    "outlierAgreement": (39, 1), "transform": (47, 0), "targetTreatment": (50, 1),
    "distributions": (52, 0), "categories": (52, 1), "associations": (59, 0),
    "groupPremium": (59, 1), "tobaccoByState": (64, 0), "vif": (71, 0),
    "information": (71, 1), "tests": (73, 0), "features": (78, 0),
    "models": (85, 11), "learning": (88, 0), "inputTradeoff": (90, 0),
    "scenarios": (93, 0), "permutation": (94, 0), "calibration": (97, 0),
    "premiumErrors": (100, 0), "stateErrors": (100, 1), "metalErrors": (100, 2),
}


class NotebookTable(HTMLParser):
    def __init__(self):
        super().__init__()
        self.columns = []
        self.rows = []
        self.section = None
        self.row = None
        self.cell = None

    def handle_starttag(self, tag, attrs):
        if tag in {"thead", "tbody"}:
            self.section = tag
        if tag == "tr":
            self.row = []
        if tag in {"td", "th"} and self.row is not None:
            self.cell = ""

    def handle_data(self, data):
        if self.cell is not None:
            self.cell += data

    def handle_endtag(self, tag):
        if tag in {"td", "th"} and self.cell is not None:
            self.row.append(self.cell.strip())
            self.cell = None
        if tag == "tr" and self.row is not None:
            (self.columns if self.section == "thead" else self.rows).append(self.row)
            self.row = None


def number(value):
    if value in {"", "NaN", "None", "inf", "-inf", "—"}:
        return None
    if value in {"True", "False"}:
        return value == "True"
    if re.fullmatch(r"[-+]?\d+", value):
        return int(value)
    if re.fullmatch(r"[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?", value):
        return float(value)
    return value


def table(output):
    parser = NotebookTable()
    parser.feed("".join(output["data"]["text/html"]))
    headers = [next((row[i] for row in parser.columns if row[i]), "label")
               for i in range(len(parser.columns[0]))]
    if len(set(headers)) != len(headers) or any(len(r) != len(headers) for r in parser.rows):
        raise ValueError(f"Unexpected notebook table layout: {headers}")
    return [dict(zip(headers, map(number, row), strict=True)) for row in parser.rows]


def annotated_matrices():
    """Transcribe printed labels from cells 66 and 69 at the figures' precision.

    Pearson and Spearman display 2 decimal places. The heatmap of state by metal
    prints whole U.S. dollars. Blank cells stay null. Negative displayed zero
    is represented as zero at the notebook's printed precision.
    """
    pearson = [
        [1.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.63],
        [1.00, None, None, 0.60, -0.86, -0.32],
        [1.00, -0.35, -0.02, 0.06, -0.04],
        [1.00, 0.77, -0.79, -0.29],
        [1.00, -0.74, -0.40],
        [1.00, 0.39],
        [1.00],
    ]
    spearman = [
        [1.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.78],
        [1.00, None, None, 0.57, -0.83, -0.30],
        [1.00, -0.39, -0.19, 0.22, -0.02],
        [1.00, 0.80, -0.74, -0.31],
        [1.00, -0.66, -0.27],
        [1.00, 0.33],
        [1.00],
    ]
    state_metal = {
        "AL": [None, None, None, 962, None, 724],
        "FL": [752, None, 774, 964, 2285, 904],
        "IA": [None, None, 424, 716, None, 589],
        "IN": [None, None, 535, None, None, 600],
        "MI": [None, 410, 560, 633, None, 701],
        "MO": [509, None, 630, 857, None, 825],
        "NC": [None, None, 636, 755, None, 846],
        "OH": [None, None, 537, 776, None, 642],
        "SC": [None, None, 573, 639, None, 671],
        "TX": [599, 630, 575, 731, None, 818],
        "WI": [632, 543, 598, 784, None, 742],
        "WV": [None, None, 826, 1089, None, 1135],
    }

    def symmetric(upper):
        return [[upper[min(row, col)][abs(row - col)] for col in range(len(upper))]
                for row in range(len(upper))]

    return dict(Pearson=symmetric(pearson), Spearman=symmetric(spearman),
                stateMetal=state_metal)


def main():
    notebook = json.loads((ROOT / "Health_Insurance_Complete_EDA.ipynb").read_text(encoding="utf-8"))
    cells = notebook["cells"]
    for path in sorted([*ROOT.glob("dataset/raw/*.csv"), *ROOT.glob("results/statistical_tables/*.csv")]):
        with path.open("rb") as stream:
            if stream.readline(100).startswith(b"version https://git-lfs.github.com/spec/v1"):
                print(f"LFS pointer: {path.relative_to(ROOT)}")
    actual = {(i, j) for i, cell in enumerate(cells) for j, out in enumerate(cell.get("outputs", []))
              if "image/png" in out.get("data", {})}
    expected = {(i, j) for i, j, *_ in FIGURES}
    if actual != expected or len(FIGURES) != len(expected):
        raise ValueError(f"Figure inventory mismatch: extra {actual - expected}, missing {expected - actual}")

    output = FRONTEND / "public" / "eda" / "notebook"
    output.mkdir(parents=True, exist_ok=True)
    inventory = []
    for cell, index, phase, name, title, chart, fields, population, unit, panel in FIGURES:
        png = base64.b64decode(cells[cell]["outputs"][index]["data"]["image/png"])
        width, height = struct.unpack(">II", png[16:24])
        filename = f"{phase}-{name}.png"
        (output / filename).write_bytes(png)
        commentary = cells[cell]["outputs"][index + 1]["data"]["text/markdown"]
        caption = "".join(commentary).replace("**Interpretation.** ", "").strip()
        inventory.append(dict(cell=cell, output=index, phase=phase, name=name, title=title,
                              chart=chart, fields=fields, population=population, unit=unit, panel=panel,
                              source="Related saved table + original figure" if panel else "Original figure",
                              width=width, height=height, filename=filename, caption=caption))

    data = {key: table(cells[cell]["outputs"][index]) for key, (cell, index) in TABLES.items()}
    data["tableSources"] = {key: {"cell": cell, "output": index} for key, (cell, index) in TABLES.items()}
    data["figures"] = inventory
    data["annotatedMatrices"] = annotated_matrices()
    # Where both sources have a number, check the printed correlation precision.
    for coefficient in ("Pearson", "Spearman"):
        matrix = data["annotatedMatrices"][coefficient]
        for i, row in enumerate(data["associations"]):
            assert round(row[coefficient], 2) == matrix[i][-1]
    data["final"] = json.loads((ROOT / "results" / "final_model_metrics.json").read_text())
    audit = "".join(cells[10]["outputs"][1]["text"])
    match = re.search(r"Original rows: ([\d,]+) \| eligible base rows: ([\d,]+) \| valid separate tobacco rates: ([\d,]+) \| normalized rates: ([\d,]+)", audit)
    raw, base, tobacco, normalized = [int(value.replace(",", "")) for value in match.groups()]
    assert base + tobacco == normalized == data["final"]["exact_catalogue_rows"]
    data["catalogue"] = dict(raw=raw, base=base, tobacco=tobacco, normalized=normalized)
    (FRONTEND / "src" / "eda" / "evidence.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Exported {len(inventory)} original figures and {len(TABLES)} notebook tables.")


if __name__ == "__main__":
    main()
