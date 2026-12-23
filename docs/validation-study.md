# Validation study (template: fill with real data)

Nothing on this page is a result yet. Do not quote accuracy numbers until the study is run.

## Method (playbook §20.2)

1. **Ground truth.** Film the hands from the side with a second phone in slow motion (120 or 240 fps) next to a vertical ruler, with a high-contrast dot on the top hand. Use the free Tracker video tool (Open Source Physics) to get position vs time → true depth per compression.
2. **Bonus ground truth.** A feedback manikin (for example Laerdal QCPR) if the health-science teacher has one.
3. **Protocol.** 10 volunteers × 3 surfaces (firm cushion, folded yoga mat on carpet, manikin) × 60 s. Settings → Research mode ON, so raw samples are kept; export with Settings → Export.
4. **Report.** Mean absolute error (mm), bias, 95 % limits of agreement (Bland-Altman plot), rate error (cpm).

## Results

| Surface            | People | Compressions | Depth MAE (mm) | Bias (mm) | 95 % LoA (mm) | Rate MAE (cpm) |
| ------------------ | ------ | ------------ | -------------- | --------- | ------------- | -------------- |
| Firm cushion       |        |              |                |           |               |                |
| Yoga mat on carpet |        |              |                |           |               |                |
| Manikin            |        |              |                |           |               |                |

Targets: depth MAE ≤ 6 mm, rate MAE ≤ 3 cpm (F1 acceptance).

## Learning-effect pilot (playbook §20.3)

12+ students, anonymous: 60 s baseline without feedback → three 2-minute ReStart sessions over 10 days → 60 s retest without feedback. Report change in depth-in-target % and rate-in-target %, plus a System Usability Scale survey (target ≥ 80).
