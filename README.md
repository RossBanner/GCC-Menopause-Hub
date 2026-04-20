# GCC Menopause Hub Local Snapshot

This project now runs as a Flask-served local snapshot of the GCC Menopause Hub website.

## What this means

- The site pages are downloaded into local HTML files under `snapshot/pages`
- Flask serves those saved local files directly
- You can edit the downloaded HTML snapshot files to make changes locally

## Run locally

1. Create a virtual environment.
2. Install dependencies with `pip install -r requirements.txt`.
3. Refresh the local snapshot with `python tools/snapshot_site.py` when needed.
4. Start the local site with `flask --app app run --debug`.
5. Open `http://127.0.0.1:5000`.

## Important note

Refreshing the snapshot requires an internet connection. Running the saved local snapshot after download does not.
