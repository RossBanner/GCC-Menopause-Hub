"""Download a local editable snapshot of the GCC Menopause Hub website."""

from __future__ import annotations

from collections import deque
from html import unescape
from pathlib import Path
import re
from urllib.parse import urljoin, urlparse, urlunparse
from urllib.request import Request, urlopen


BASE_URL = "https://www.thegccmenopausehub.com/"
BASE_ORIGIN = "https://www.thegccmenopausehub.com"
ALLOWED_HOSTS = {
    "www.thegccmenopausehub.com",
    "thegccmenopausehub.com",
}
PROJECT_ROOT = Path(__file__).resolve().parents[1]
SNAPSHOT_ROOT = PROJECT_ROOT / "snapshot" / "pages"
MAX_PAGES = 120


def fetch_text(url: str) -> str:
    """Fetch one page as UTF-8 text."""
    request = Request(
        url,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/123.0.0.0 Safari/537.36"
            ),
            "Accept-Encoding": "identity",
        },
    )
    with urlopen(request, timeout=30) as response:
        return response.read().decode("utf-8", errors="replace")


def normalize_url(url: str) -> str:
    """Normalize a same-site URL so we do not fetch duplicates."""
    parsed = urlparse(url)
    path = parsed.path or "/"
    if path != "/" and path.endswith("/"):
        path = path.rstrip("/")
    return urlunparse(("https", "www.thegccmenopausehub.com", path, "", "", ""))


def is_same_site(url: str) -> bool:
    """Return True when the URL belongs to the mirrored website."""
    parsed = urlparse(url)
    return parsed.scheme in {"http", "https"} and parsed.netloc in ALLOWED_HOSTS


def extract_internal_links(html: str, current_url: str) -> set[str]:
    """Extract crawlable same-site links from anchor tags."""
    links: set[str] = set()
    for match in re.finditer(r"<a\b[^>]*href=['\"]([^'\"]+)['\"]", html, re.IGNORECASE):
        href = unescape(match.group(1).strip())
        if not href or href.startswith(("#", "mailto:", "tel:", "javascript:")):
            continue

        absolute_url = urljoin(current_url, href)
        if not is_same_site(absolute_url):
            continue

        parsed = urlparse(absolute_url)
        if parsed.path.startswith(("/_api/", "/_partials/", "/_functions/")):
            continue

        links.add(normalize_url(absolute_url))

    return links


def to_local_href(url: str) -> str:
    """Convert a same-site absolute URL to a local route path."""
    parsed = urlparse(url)
    path = parsed.path or "/"
    return path or "/"


def rewrite_page(html: str) -> str:
    """Rewrite local navigation links while keeping external assets untouched."""
    html = re.sub(
        r"<a\b([^>]*?)href=['\"]([^'\"]+)['\"]",
        lambda m: (
            f"<a{m.group(1)}href=\"{to_local_href(urljoin(BASE_URL, unescape(m.group(2).strip())))}\""
            if (
                m.group(2).strip()
                and not m.group(2).strip().startswith(("#", "mailto:", "tel:", "javascript:"))
                and is_same_site(urljoin(BASE_URL, unescape(m.group(2).strip())))
                and not urlparse(urljoin(BASE_URL, unescape(m.group(2).strip()))).path.startswith(("/_api/", "/_partials/", "/_functions/"))
            )
            else m.group(0)
        ),
        html,
        flags=re.IGNORECASE,
    )

    # Keep forms and scripts pointed at the live site so Wix functionality still works.
    html = html.replace('action="/', f'action="{BASE_ORIGIN}/')
    html = html.replace('action=\'/', f"action='{BASE_ORIGIN}/")

    return html


def target_file_for(url: str) -> Path:
    """Map a site URL to an HTML file on disk."""
    parsed = urlparse(url)
    path = parsed.path or "/"
    if path == "/":
        return SNAPSHOT_ROOT / "index.html"

    clean_path = path.strip("/")
    if "." in Path(clean_path).name:
        return SNAPSHOT_ROOT / clean_path

    return SNAPSHOT_ROOT / clean_path / "index.html"


def save_html(url: str, html: str) -> None:
    """Write one rewritten HTML page to disk."""
    target = target_file_for(url)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(html, encoding="utf-8")


def crawl_site() -> None:
    """Fetch same-site pages and save them into the local snapshot folder."""
    SNAPSHOT_ROOT.mkdir(parents=True, exist_ok=True)

    queue = deque([normalize_url(BASE_URL)])
    visited: set[str] = set()

    while queue and len(visited) < MAX_PAGES:
        url = queue.popleft()
        if url in visited:
            continue

        print(f"Fetching: {url}")
        html = fetch_text(url)
        rewritten_html = rewrite_page(html)
        save_html(url, rewritten_html)
        visited.add(url)

        for link in sorted(extract_internal_links(html, url)):
            if link not in visited:
                queue.append(link)

    print(f"Saved {len(visited)} page(s) into {SNAPSHOT_ROOT}")


if __name__ == "__main__":
    crawl_site()
