"""Database helpers for form submissions and newsletter signups."""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path


SCHEMA = """
CREATE TABLE IF NOT EXISTS newsletter_subscriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL,
    source_page TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS form_submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    form_type TEXT NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    company TEXT,
    subject TEXT,
    message TEXT,
    source_page TEXT NOT NULL,
    metadata TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
"""


def _connect(database_path: str) -> sqlite3.Connection:
    """Open a SQLite connection that returns rows like dictionaries."""
    connection = sqlite3.connect(database_path)
    connection.row_factory = sqlite3.Row
    return connection


def init_db(app) -> None:
    """Create the database file and the tables required by the site."""
    database_path = Path(app.config["DATABASE"])
    database_path.parent.mkdir(parents=True, exist_ok=True)

    with _connect(app.config["DATABASE"]) as connection:
        connection.executescript(SCHEMA)


def save_newsletter_subscription(database_path: str, email: str, source_page: str) -> None:
    """Persist a newsletter signup."""
    with _connect(database_path) as connection:
        connection.execute(
            """
            INSERT INTO newsletter_subscriptions (email, source_page)
            VALUES (?, ?)
            """,
            (email.strip().lower(), source_page),
        )


def save_form_submission(database_path: str, form_type: str, payload: dict) -> None:
    """Persist a generic form submission."""
    with _connect(database_path) as connection:
        connection.execute(
            """
            INSERT INTO form_submissions (
                form_type,
                full_name,
                email,
                phone,
                company,
                subject,
                message,
                source_page,
                metadata
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                form_type,
                payload["full_name"].strip(),
                payload["email"].strip().lower(),
                payload.get("phone", "").strip(),
                payload.get("company", "").strip(),
                payload.get("subject", "").strip(),
                payload.get("message", "").strip(),
                payload["source_page"],
                json.dumps(payload.get("metadata", {})),
            ),
        )


def fetch_recent_submissions(database_path: str, limit: int = 100) -> dict:
    """Return recent form activity for a lightweight admin view."""
    with _connect(database_path) as connection:
        newsletter_rows = connection.execute(
            """
            SELECT id, email, source_page, created_at
            FROM newsletter_subscriptions
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()

        form_rows = connection.execute(
            """
            SELECT id, form_type, full_name, email, phone, company, subject, message, source_page, metadata, created_at
            FROM form_submissions
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()

    return {
        "newsletter": [dict(row) for row in newsletter_rows],
        "forms": [dict(row) for row in form_rows],
    }
