
import subprocess
import sys
import time
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BACKEND = ROOT / "backend"
FRONTEND = ROOT / "frontend"

backend_python = BACKEND / "venv" / "Scripts" / "python.exe"

if not (BACKEND / "main.py").exists():
    raise FileNotFoundError(f"Backend main.py not found: {BACKEND / 'main.py'}")

if not (FRONTEND / "package.json").exists():
    raise FileNotFoundError(f"Frontend package.json not found: {FRONTEND / 'package.json'}")

if not backend_python.exists():
    backend_python = Path(sys.executable)

processes = []

try:
    print("Starting backend...", flush=True)
    backend = subprocess.Popen(
        [str(backend_python), "-u", "main.py"],
        cwd=str(BACKEND)
    )
    processes.append(backend)

    print("Starting frontend...", flush=True)
    frontend = subprocess.Popen(
        "npm run dev",
        cwd=str(FRONTEND),
        shell=True
    )
    processes.append(frontend)

    time.sleep(5)

    if backend.poll() is not None:
        print("Backend stopped. Check the error above.", flush=True)

    if frontend.poll() is not None:
        print("Frontend stopped. Check npm errors above.", flush=True)

    webbrowser.open("http://localhost:5173")

    print("Press Ctrl+C to stop the project.", flush=True)

    while True:
        for name, process in [
            ("Backend", backend),
            ("Frontend", frontend)
        ]:
            if process.poll() is not None:
                print(f"{name} exited with code {process.returncode}.", flush=True)
        time.sleep(2)

except KeyboardInterrupt:
    print("Stopping project...", flush=True)

finally:
    for process in processes:
        if process.poll() is None:
            process.terminate()

