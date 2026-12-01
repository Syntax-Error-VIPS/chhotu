import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), "..", "backend"))

from app.core.config import Settings, settings  # noqa: E402, F401
