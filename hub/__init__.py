"""Flask application factory for the GCC Menopause Hub local snapshot."""

from pathlib import Path

from flask import Flask

from .routes import main_bp


def create_app(test_config=None):
    """Create and configure the Flask application."""
    project_root = Path(__file__).resolve().parent.parent
    app = Flask(
        __name__,
        instance_relative_config=True,
        static_folder=str(project_root / "static"),
        static_url_path="/static",
    )
    app.config.from_mapping(SECRET_KEY="local-snapshot-secret")

    if test_config:
        app.config.update(test_config)

    app.register_blueprint(main_bp)
    return app
