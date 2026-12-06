# Health Insurance premium prediction

Use **64-bit Python 3.12** and the Python and Jupyter extensions for VS Code. The download contains both fitted LightGBM models, their feature encoders, the plan profile inventory, the separate published rate catalogue and the original 2026 CMS source files.

## Run on Windows

Save the ZIP in Downloads and run these commands in PowerShell. If the extensions are already installed, you can skip the two extension commands.

```powershell
Set-Location "$HOME\Downloads"
Expand-Archive -LiteralPath .\Health_Insurance_EDA_Final.zip -DestinationPath .
Set-Location .\Health_Insurance_EDA_Final
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r .\requirements.txt
code --install-extension ms-python.python
code --install-extension ms-toolsai.jupyter
code .
```

Open `Premium_Prediction_Demo.ipynb`. In **Select Kernel**, choose the Python environment at `.venv\Scripts\python.exe`. Select **Run All** to display the form and worked examples. Click **Predict Premium** after choosing the inputs. You can also edit the dictionary in the last cell and run that cell on its own.

The reduced model starts with eight inputs. The full model uses additional plan design fields. If a combination is unavailable, use the form to find a supported profile. **No separate tobacco rate** is a CMS schedule under which both tobacco statuses share the same rate. All dollar amounts are USD. Annualized premiums multiply the unrounded monthly prediction by 12. The monthly prediction interval was calibrated on a separate set of plans.

The **Exact published rate lookup** cell requires a plan ID and returns the CMS catalogue amount. The two model options estimate the premium from the fitted trees.

If importing LightGBM reports a missing Windows DLL, install the [Microsoft Visual C++ Redistributable for x64](https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist) and restart VS Code.

## Analysis and data

`Health_Insurance_Complete_EDA.ipynb` retains the historical analysis and successful outputs. Use `requirements-eda.txt` if you want to install the additional dependencies for the analysis. Running the demo uses only the files in `artifacts/`. The three source CSVs in `dataset/raw/` are there for the analysis.

The full configuration and the eight-input reduced configuration were refitted on the same 237,915 development rates using the original whole-plan split, feature engineering and LightGBM settings. The fitted models and category encoders are in the two `model.joblib` files. `artifacts/inference/metadata.json` records the data checksums, feature lists and fitted configurations. `results/final_model_metrics.json` records the regenerated models’ test metrics and interval coverage.

The data come from the August 2026 release of the [CMS 2026 Exchange Public Use Files](https://www.cms.gov/marketplace/resources/data/public-use-files).
