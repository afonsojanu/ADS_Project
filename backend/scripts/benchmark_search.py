import asyncio
import json
import platform
from pathlib import Path
from time import perf_counter

import httpx

OUTPUT_PATH = Path(__file__).resolve().parents[2] / "docs/images/desempenho/pesquisa.json"


async def main():
    async with httpx.AsyncClient(base_url="http://127.0.0.1:5180", timeout=20) as client:
        params = {"q": "climate", "page_size": 20, "source": "all"}
        start = perf_counter()
        prime = await client.get("/api/datasets", params=params)
        prime.raise_for_status()
        initial_seconds = perf_counter() - start
        semaphore = asyncio.Semaphore(5)

        async def request():
            async with semaphore:
                start = perf_counter()
                response = await client.get("/api/datasets", params=params)
                response.raise_for_status()
                result = response.json()
                assert all(s["cached"] for s in result["sources"]), result["sources"]
                return perf_counter() - start

        times = await asyncio.gather(*(request() for _ in range(30)))
        p95 = sorted(times)[28]
        output = {
            "platform": platform.platform(),
            "requests": 30,
            "concurrent": 5,
            "page_size_per_source": 20,
            "query": "climate",
            "seconds": times,
            "p95_seconds": p95,
            "goal_seconds": 1,
            "passed": p95 <= 1,
            "initial_seconds": initial_seconds,
            "initial_sources": prime.json()["sources"],
        }
        await asyncio.to_thread(OUTPUT_PATH.write_text, json.dumps(output, indent=2))
        print(json.dumps(output, indent=2))


asyncio.run(main())
