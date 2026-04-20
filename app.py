"""Application entry point for the GCC Menopause Hub rebuild."""

from hub import create_app
import os

# Flask looks for an ``app`` object when running via ``flask run``.
app = create_app()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 10000)))
