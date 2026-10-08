import hashlib
import json
import platform
import resource
from time import perf_counter

from ads.csv_profile import profile_csv

header = ",".join(f"column_{i}" for i in range(100)) + "\n"
row = ",".join("sample_value_00000000" for _ in range(100)) + "\n"
rows = min(10000, (20 * 1024 * 1024 - len(header)) // len(row))
content = (header + row * rows).encode()
padding = 20 * 1024 * 1024 - len(content)
content = content[:-1] + b"x" * padding + b"\n"
assert len(content) == 20 * 1024 * 1024
runs = []
for _ in range(3):
    started = perf_counter()
    result = profile_csv(content)
    runs.append(perf_counter() - started)
print(
    json.dumps(
        {
            "python": platform.python_version(),
            "platform": platform.platform(),
            "limits": {"cpus": 2, "memory_bytes": 4 * 1024**3},
            "fixture": {
                "kind": "synthetic text CSV",
                "bytes": len(content),
                "sha256": hashlib.sha256(content).hexdigest(),
                "rows": result["row_count"],
                "columns": result["column_count"],
            },
            "seconds": runs,
            "peak_rss_kib": resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
            "goal_seconds": 10,
            "passed": all(t <= 10 for t in runs),
        },
        indent=2,
    )
)
