# DischargeFlow AI — Model Evaluation Report

- **Model Version:** `v1.20261201.1609`
- **Trained At (UTC):** `2026-12-01T16:09:44.173630+00:00`
- **Dataset Rows:** `1800` (`1440` train / `360` test)
- **Split Strategy:** `chronological_80_20` (chronological split prevents data leakage)

## Classification Models (Delay Risk > 90 min SLA)
| Model | ROC-AUC | F1 | Precision | Recall |
|---|---:|---:|---:|---:|
| dummy_majority_baseline | 0.5 | 0.0 | 0.0 | 0.0 |
| logistic_baseline | 0.824 | 0.7157 | 0.7179 | 0.7134 |
| random_forest_clf | 0.8333 | 0.711 | 0.7431 | 0.6815 |
| xgboost_clf **(Selected)** | 0.8549 | 0.7355 | 0.7451 | 0.7261 |

## Regression Models (Estimated Clearance Minutes)
| Model | MAE (min) | RMSE (min) | R2 |
|---|---:|---:|---:|
| dummy_mean_baseline | 12.28 | 15.238 | -0.0005 |
| ridge_baseline | 8.917 | 11.779 | 0.4021 |
| random_forest_reg | 7.841 | 10.124 | 0.5583 |
| xgboost_reg **(Selected)** | 7.343 | 9.265 | 0.6301 |

> Note: All predictions are operational estimates only and never authorize medical discharge.