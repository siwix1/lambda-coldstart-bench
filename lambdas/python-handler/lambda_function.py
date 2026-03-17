import json
import time
from datetime import datetime, timezone


def handler(event, context):
    start = time.perf_counter()

    # Simulate minimal work — same as the other handlers
    timestamp = datetime.now(timezone.utc).isoformat()
    elapsed = round((time.perf_counter() - start) * 1_000_000)  # microseconds

    return {
        "runtime": "python",
        "timestamp": timestamp,
        "processing_time_us": elapsed,
        "message": "Hello from Python Lambda",
    }
