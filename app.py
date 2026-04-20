"""Application entry point for the GCC Menopause Hub rebuild."""

from hub import create_app


# Flask looks for an ``app`` object when running via ``flask run``.
app = create_app()


if __name__ == "__main__":
    # Debug mode is useful for local development in VS Code.
    app.run(debug=True)
