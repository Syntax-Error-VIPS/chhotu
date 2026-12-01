import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), "..", "backend"))

from app.main import app, health_check  # noqa: E402

app.add_api_route("/api/health", health_check, methods=["GET"])
