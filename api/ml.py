"""
Vercel Python Serverless Function Entrypoint — Trisis Gym ML Service
Routes:
  GET  /api/ml/health
  GET  /api/ml/metrics
  POST /api/ml/predict
"""

import os
import sys

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ML_DIR = os.path.join(ROOT_DIR, "ml")
if ML_DIR not in sys.path:
    sys.path.insert(0, ML_DIR)

from api import app  # noqa: E402, F401
