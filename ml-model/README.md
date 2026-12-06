# ml-model/

Pothole detection model for ROADWISE AI.

## Status

**Planned — not yet implemented.** This folder currently contains only this README.

## What belongs here

- Pothole detection model architecture and code
- Training scripts and inference code
- Model configurations
- Evaluation scripts and metrics
- Small config files (weights and large artifacts are git-ignored by default)

## Suggested layout (to be created when work begins)

```text
ml-model/
|-- data/            # datasets (git-ignored)
|-- training/        # training scripts
|-- inference/       # inference / serving code
|-- configs/         # model + training configs
|-- weights/         # model weights (git-ignored; decide explicitly before tracking)
`-- README.md
```

## Notes

- Do **not** commit large model weights or datasets without an explicit team decision. See the root `.gitignore`.
- Record dataset sources, training commands and evaluation results here so the backend can integrate with the model.