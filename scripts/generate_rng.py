"""Optional fixture regeneration only. Built with NumPy 1.26.4."""
import json
from pathlib import Path
import numpy as np

out = Path(__file__).resolve().parents[1] / "src/modules/datacheck/rng-bank.json"
bank = []
for api in ("RandomState", "default_rng"):
    for seed in (0, 1, 42, 123, 1234, 2022, 2023, 2024):
        for dist in ("normal", "uniform"):
            rng = getattr(np.random, api)(seed)
            values = getattr(rng, dist)(size=384).tolist()
            bank.append(dict(api=api, seed=seed, dist=dist, values=values))
out.write_text("[\n" + ",\n".join(json.dumps(x) for x in bank) + "\n]\n",
               encoding="utf8", newline="\n")
