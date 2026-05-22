import sys
import os

# Make Backend/ importable (Vercel runs from project root)
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'Backend'))

from main import app  # noqa: F401 — Vercel looks for 'app'
