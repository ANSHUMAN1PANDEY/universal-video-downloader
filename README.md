# Universal Video Downloader (UVD)

Full-stack video, audio (MP3/M4A), playlist, and batch downloader powered by React + Tailwind CSS (Google Stitch UI), FastAPI, `yt-dlp`, and `FFmpeg`.

## Running Locally

### 1. Start the Backend (FastAPI + yt-dlp)
```powershell
cd "d:\New folder (2)\uvd\backend"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Start the Frontend (Vite + React)
```powershell
cd "d:\New folder (2)\uvd\frontend"
npm run dev
```

Open http://localhost:5173 in your browser.

## Custom Scooter Mascot Image
Place your mascot image as `uvd/frontend/public/assets/uvd_mascot_logo.png` (or `.jpg`/`.webp`/`.svg`), or upload it directly under **Settings → Scooter Mascot Image**.
