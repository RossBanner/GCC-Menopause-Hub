"""Routes for serving a local snapshot of the GCC Menopause Hub site."""

from __future__ import annotations

from datetime import datetime
from html import unescape
import json
from email.utils import parsedate_to_datetime
from pathlib import Path
import re
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

from flask import Blueprint, Response, abort, current_app, request, send_file


main_bp = Blueprint("main", __name__)
_LIVE_SITE_ORIGIN = "https://www.thegccmenopausehub.com"
_PATH_ALIASES = {
    "eating-well-through-menopause": "mens-hub",
    "privacy-policy": "privacypolicy",
}

_ENHANCEMENT_STYLESHEET = (
    '<link rel="stylesheet" href="/static/css/snapshot-enhancements.css">'
)
_STANDARD_HEADER_SCRIPT_TEMPLATE = (
    '<script>'
    "window.__LOCAL_STANDARD_HEADER_HTML__ = {header_html};"
    "</script>"
)
_ENHANCEMENT_SCRIPT = (
    '<script src="/static/js/snapshot-enhancements.js" defer></script>'
)
_HEADER_PATTERN = re.compile(r'<header id="SITE_HEADER"[\s\S]*?</header>')
_FOOTER_PATTERN = re.compile(r'<footer id="SITE_FOOTER"[\s\S]*?</footer>')
_HOMEPAGE_BANNER_PATTERN = re.compile(
    r'<(?:div|section)[^>]*id="comp-mmvzx9cc"[\s\S]*?(?=<(?:div|section)[^>]*id="comp-mcsxshxg")',
)
_OUR_STORY_BANNER_PATTERN = re.compile(
    r'<(?:div|section)[^>]*id="comp-mn8pvqx5"[\s\S]*?(?=<(?:div|section)[^>]*id="comp-mn8pu9uo")',
)
_MENS_HUB_BANNER_PATTERN = re.compile(
    r'<section id="comp-mn8q156g"[\s\S]*?(?=<section id="comp-mal4u2bj")',
)
_TMH_BLOG_BANNER_PATTERN = re.compile(
    r'<section id="comp-mn8pzrmw"[\s\S]*?(?=<section id="comp-m99vwt58")',
)
_TMH_BLOG_CONTENT_PATTERN = re.compile(
    r'<section id="comp-m99vwt58"[\s\S]*?(?=</main>)',
)
_HOMEPAGE_BADGE_PATTERN = re.compile(
    r'<div id="comp-mltj8o8q" class="MazNVa comp-mltj8o8q wixui-image">[\s\S]*?</div></div>',
)
_PRIVACY_POLICY_TITLE_PATTERN = re.compile(
    r'<div id="comp-m9wctv0y1"[\s\S]*?(?=<div data-mesh-id="comp-m9wctv1l1-rotated-wrapper">)',
)
_TERMS_TITLE_PATTERN = re.compile(
    r'<div id="comp-m9wd2fgk"[\s\S]*?(?=<div id="comp-m9wd2fhk")',
)
_META_TAG_PATTERN_TEMPLATE = r'<meta\s+property="{property_name}"\s+content="([\s\S]*?)"\s*/?>'
_BLOG_TITLE_OVERRIDES = {
    "burnout-recovery-purpose-in-the-perimenopausal-years": (
        "Burnout Recovery & Purpose in the Perimenopausal Years"
    ),
    "financial-wellbeing-in-perimenopause-menopause-why-it-matters-and-what-you-can-do": (
        "Financial Wellbeing in Perimenopause & Menopause: Why It Matters and What You Can Do"
    ),
    "navigating-menopause-together-how-couples-can-support-each-other-through-this-transition": (
        "Navigating Menopause Together: How Couples Can Support Each Other Through This Transition"
    ),
    "template-how-to-write-a-tips-blog-post": (
        "Menopause: A Partner's Survival Guide – The Dos & Don’ts Part 1"
    ),
}
_LIVE_BLOG_FEED_URL = f"{_LIVE_SITE_ORIGIN}/blog-feed.xml"


def _snapshot_root() -> Path:
    """Return the root folder that stores the downloaded site snapshot."""
    return Path(current_app.root_path).parent / "snapshot" / "pages"


def _resolve_snapshot_file(path: str) -> Path:
    """Map a URL path to a local HTML file inside the snapshot directory."""
    snapshot_root = _snapshot_root()

    if not path:
        return snapshot_root / "index.html"

    clean_path = path.strip("/")
    # Let local-friendly routes point at the saved snapshot page we want to reuse.
    clean_path = _PATH_ALIASES.get(clean_path, clean_path)
    candidate_file = snapshot_root / clean_path
    if candidate_file.is_file():
        return candidate_file

    if "." in Path(clean_path).name:
        return snapshot_root / clean_path

    return snapshot_root / clean_path / "index.html"


def _inject_local_enhancements(html: str, path: str = "") -> str:
    """Attach local CSS and JS helpers to each saved HTML page once."""
    html = _annotate_page_path(html, path)
    html = _replace_privacy_page_titles(html, path)
    html = _format_privacy_policy_clauses(html, path)
    html = _replace_with_standard_header(html, path)
    html = _replace_with_standard_footer(html)
    html = _replace_path_specific_sections(html, path)
    html = _normalize_local_page_links(html)
    html = _strip_blog_profile_links(html, path)
    standard_header = _load_standard_header()

    if "snapshot-enhancements.css" not in html and "</head>" in html:
        html = html.replace("</head>", f"  {_ENHANCEMENT_STYLESHEET}\n</head>", 1)

    if "snapshot-enhancements.js" not in html and "</body>" in html:
        injections: list[str] = []
        if standard_header:
            injections.append(
                _STANDARD_HEADER_SCRIPT_TEMPLATE.format(
                    header_html=json.dumps(standard_header),
                ),
            )
        injections.append(_ENHANCEMENT_SCRIPT)
        html = html.replace("</body>", f"  {'\n  '.join(injections)}\n</body>", 1)

    return html


def _normalize_local_page_links(html: str) -> str:
    """Point saved footer/legal links at the local Flask routes."""
    html = re.sub(
        r'href=(["\'])https://www\.thegccmenopausehub\.com/?\1',
        r'href=\1/\1',
        html,
    )
    html = re.sub(
        r'href=(["\'])https://www\.thegccmenopausehub\.com(/[^"\']*)\1',
        r'href=\1\2\1',
        html,
    )

    privacy_patterns = (
        (r'href="https://www\.thegccmenopausehub\.com/privacypolicy"', 'href="/privacypolicy"'),
        (r"href='https://www\.thegccmenopausehub\.com/privacypolicy'", "href='/privacypolicy'"),
        (r'href="/privacy-policy"', 'href="/privacypolicy"'),
        (r"href='/privacy-policy'", "href='/privacypolicy'"),
    )
    mens_hub_patterns = (
        (r'href="https://www\.thegccmenopausehub\.com/eating-well-through-menopause"', 'href="/mens-hub"'),
        (r"href='https://www\.thegccmenopausehub\.com/eating-well-through-menopause'", "href='/mens-hub'"),
        (r'href="/eating-well-through-menopause"', 'href="/mens-hub"'),
        (r"href='/eating-well-through-menopause'", "href='/mens-hub'"),
    )

    for pattern, replacement in privacy_patterns:
        html = re.sub(pattern, replacement, html)

    for pattern, replacement in mens_hub_patterns:
        html = re.sub(pattern, replacement, html)

    return html


def _strip_blog_profile_links(html: str, path: str) -> str:
    """Render local profile links as plain text so the site stays self-contained."""
    if 'href="/profile/' not in html and "href='/profile/" not in html:
        return html

    def replace_profile_anchor(match: re.Match[str]) -> str:
        attrs = f'{match.group("before")}{match.group("after")}'.strip()
        content = match.group("content")
        attrs = re.sub(r"\s+", " ", attrs).strip()
        attrs = f" {attrs}" if attrs else ""
        return f"<span{attrs}>{content}</span>"

    return re.sub(
        r'<a(?P<before>[^>]*)href=(?P<quote>["\'])/profile/[^"\']+(?P=quote)(?P<after>[^>]*)>(?P<content>[\s\S]*?)</a>',
        replace_profile_anchor,
        html,
    )


def _inject_html_class(tag_html: str, class_name: str) -> str:
    """Append a CSS class to an existing HTML tag string without duplicating it."""
    class_match = re.search(r'class="([^"]*)"', tag_html)
    if not class_match:
        return tag_html

    classes = class_match.group(1).split()
    if class_name in classes:
        return tag_html

    classes.append(class_name)
    return (
        tag_html[: class_match.start(1)]
        + " ".join(classes)
        + tag_html[class_match.end(1) :]
    )


def _format_privacy_policy_clauses(html: str, path: str) -> str:
    """Promote numbered privacy/terms clause headings onto their own visual lines."""
    if path.strip("/") not in {"privacypolicy", "privacy-policy"}:
        return html

    def add_clause_class(match: re.Match[str]) -> str:
        open_tag, text, close_tag = match.groups()
        text = text.strip()

        if re.match(r"^\d+\.\s", text):
            open_tag = _inject_html_class(open_tag, "local-policy-clause-title")
        elif re.match(r"^[a-z]\)\s", text, flags=re.IGNORECASE):
            open_tag = _inject_html_class(open_tag, "local-policy-subclause-title")

        return f"{open_tag}{text}{close_tag}"

    html = re.sub(
        r'(<span(?=[^>]*font-weight:bold;)[^>]*>)([^<]+)(</span>)',
        add_clause_class,
        html,
    )
    html = re.sub(r"<p([^>]*)><br[^>]*>", r"<p\1>", html)
    return html


def _replace_privacy_page_titles(html: str, path: str) -> str:
    """Swap the saved decorative Wix title widgets for reliable text headings."""
    if path.strip("/") not in {"privacypolicy", "privacy-policy"}:
        return html

    privacy_title = (
        '<div id="comp-m9wctv0y1" class="local-policy-title-block" data-local-plain-title="privacy">'
        '<h1 class="local-policy-page-title">Privacy Policy</h1>'
        "</div>"
    )
    terms_title = (
        '<div id="comp-m9wd2fgk" class="local-policy-title-block" data-local-plain-title="terms">'
        '<h2 class="local-policy-section-title">Terms and Conditions</h2>'
        "</div>"
    )

    html = _PRIVACY_POLICY_TITLE_PATTERN.sub(privacy_title, html, count=1)
    html = _TERMS_TITLE_PATTERN.sub(terms_title, html, count=1)
    return html


def _annotate_page_path(html: str, path: str) -> str:
    """Expose the resolved request path on the root html element for CSS targeting."""
    normalized_path = path.strip("/") or "home"
    html_attr = f'data-local-server-path="{normalized_path}"'

    if html_attr in html:
        return html

    if "<html " in html:
        return html.replace("<html ", f"<html {html_attr} ", 1)

    return html.replace("<html>", f"<html {html_attr}>", 1)


def _standardize_header_markup(header_html: str) -> str:
    """Clear saved current-page markers so the local script can set them consistently."""
    header_html = header_html.replace('data-is-current="true"', 'data-is-current="false"')
    header_html = header_html.replace('aria-current="true"', 'aria-current="false"')
    header_html = header_html.replace(' aria-current="page"', "")
    header_html = header_html.replace(" itemDepth02233374943--isCurrentPage", "")
    header_html = header_html.replace('href="/eating-well-through-menopause"', 'href="/mens-hub"')
    header_html = header_html.replace("href='/eating-well-through-menopause'", "href='/mens-hub'")
    header_html = header_html.replace(
        "Eating Well through Menopause",
        "Men's Hub",
    )
    header_html = re.sub(
        r'<li class="itemDepth02233374943__itemWrapper wixui-horizontal-menu__item"[^>]*>\s*'
        r'<div class="itemShared2352141355__rootContainer">\s*'
        r'<a[^>]*href="/mens-hub"[^>]*class="itemDepth02233374943__root[^"]*"[^>]*>\s*'
        r'<div class="itemDepth02233374943__container">\s*'
        r'<span class="itemDepth02233374943__label wixui-horizontal-menu__item-label">Men&#x27;s Hub</span>\s*'
        r"</div>\s*</a>\s*</div>\s*</li>",
        "",
        header_html,
        count=1,
    )
    return header_html


def _load_standard_header(raw: bool = False) -> str | None:
    """Use the homepage header as the shared nav bar for every local page."""
    homepage = _snapshot_root() / "index.html"
    if not homepage.exists():
        return None

    html = homepage.read_text(encoding="utf-8")
    match = _HEADER_PATTERN.search(html)
    if not match:
        return None

    if raw:
        return match.group(0)

    return _standardize_header_markup(match.group(0))


def _replace_with_standard_header(html: str, path: str = "") -> str:
    """Swap each page's saved header with the shared homepage header markup."""
    standard_header = _load_standard_header()
    if not standard_header:
        return html

    return _HEADER_PATTERN.sub(standard_header, html, count=1)


def _load_standard_footer() -> str | None:
    """Use the homepage footer as the shared footer for every local page."""
    homepage = _snapshot_root() / "index.html"
    if not homepage.exists():
        return None

    html = homepage.read_text(encoding="utf-8")
    match = _FOOTER_PATTERN.search(html)
    if not match:
        return None

    return match.group(0)


def _replace_with_standard_footer(html: str) -> str:
    """Swap each page's saved footer with the shared homepage footer markup."""
    standard_footer = _load_standard_footer()
    if not standard_footer:
        return html

    return _FOOTER_PATTERN.sub(standard_footer, html, count=1)


def _load_homepage_banner() -> str | None:
    """Use the homepage summit strip as the shared banner source for selected pages."""
    homepage = _snapshot_root() / "index.html"
    if not homepage.exists():
        return None

    html = homepage.read_text(encoding="utf-8")
    match = _HOMEPAGE_BANNER_PATTERN.search(html)
    if not match:
        return None

    banner_html = match.group(0)

    replacements = {
        'id="comp-mmvzx9cc"': 'id="comp-mmvzx9cc" data-local-home-banner-shell="true"',
        'id="comp-mmvzx9da"': 'id="comp-mmvzx9da" data-local-home-banner-strip="true"',
        'id="comp-mmvzx9ga"': 'id="comp-mmvzx9ga" data-local-home-banner-panel="true"',
        'data-mesh-id="comp-mmvzx9gainlineContent-gridContainer" data-testid="mesh-container-content"':
            'data-mesh-id="comp-mmvzx9gainlineContent-gridContainer" data-testid="mesh-container-content" data-local-home-banner-grid="true"',
        'id="comp-mn8ndzta"': 'id="comp-mn8ndzta" data-local-home-banner-title="true"',
        'id="comp-mn8lhjz7"': 'id="comp-mn8lhjz7" data-local-home-banner-meta="true"',
        'id="comp-mmvzx9kg"': 'id="comp-mmvzx9kg" data-local-home-banner-cta="true"',
    }

    for original, updated in replacements.items():
        banner_html = banner_html.replace(original, updated, 1)

    if 'id="comp-mltj8o8q"' in banner_html:
        return banner_html

    badge_match = _HOMEPAGE_BADGE_PATTERN.search(html)
    if not badge_match:
        return banner_html

    badge_html = badge_match.group(0).replace(
        'id="comp-mltj8o8q"',
        'id="comp-mltj8o8q" data-local-home-banner-badge="true"',
        1,
    )

    return banner_html.replace(
        '<div id="comp-mn8lhjz7"',
        f'{badge_html}<div id="comp-mn8lhjz7"',
        1,
    )


def _extract_meta_property(html: str, property_name: str) -> str:
    """Return the decoded content of a meta property tag from a saved HTML page."""
    pattern = re.compile(_META_TAG_PATTERN_TEMPLATE.format(property_name=re.escape(property_name)))
    match = pattern.search(html)
    if not match:
        return ""

    return unescape(re.sub(r"\s+", " ", match.group(1)).strip())


def _truncate_text(text: str, limit: int = 180) -> str:
    """Trim long text so the custom local blog cards stay tidy."""
    cleaned = re.sub(r"\s+", " ", text).strip()
    if len(cleaned) <= limit:
        return cleaned

    shortened = cleaned[:limit].rsplit(" ", 1)[0].strip()
    return f"{shortened}..."


def _format_blog_date(date_value: str) -> str:
    """Format ISO timestamps from saved blog pages into a readable site date."""
    if not date_value:
        return ""

    try:
        parsed = datetime.fromisoformat(date_value.replace("Z", "+00:00"))
        return parsed.strftime("%B %d, %Y")
    except ValueError:
        return date_value


def _load_local_blog_posts() -> list[dict[str, str]]:
    """Build a local list of saved TMH blog posts from the downloaded post pages."""
    posts_root = _snapshot_root() / "post"
    if not posts_root.exists():
        return []

    posts: list[dict[str, str]] = []
    for post_file in sorted(posts_root.glob("*/index.html")):
        slug = post_file.parent.name
        html = post_file.read_text(encoding="utf-8")
        title = _BLOG_TITLE_OVERRIDES.get(slug) or _extract_meta_property(html, "og:title")
        excerpt = _extract_meta_property(html, "og:description")
        image = _extract_meta_property(html, "og:image")
        published = _extract_meta_property(html, "article:published_time")

        if not title:
            continue

        posts.append(
            {
                "slug": slug,
                "title": title,
                "excerpt": _truncate_text(excerpt, 200),
                "image": image,
                "published": published,
                "formatted_date": _format_blog_date(published),
                "href": f"/post/{slug}",
            }
        )

    posts.sort(key=lambda post: post.get("published", ""), reverse=True)
    return posts


def _load_live_blog_posts() -> list[dict[str, str]]:
    """Load the published TMH Blog feed so the local listing can include every live article."""
    try:
        with urlopen(_LIVE_BLOG_FEED_URL, timeout=20) as response:
            xml_data = response.read()
    except (HTTPError, URLError):
        return []

    try:
        root = ET.fromstring(xml_data)
    except ET.ParseError:
        return []

    channel = root.find("channel")
    if channel is None:
        return []

    local_posts = {post["slug"]: post for post in _load_local_blog_posts()}
    posts: list[dict[str, str]] = []

    for item in channel.findall("item"):
        title = unescape((item.findtext("title") or "").strip())
        link = (item.findtext("link") or "").strip()
        description = unescape((item.findtext("description") or "").strip())
        pub_date = (item.findtext("pubDate") or "").strip()
        enclosure = item.find("enclosure")
        image = enclosure.get("url", "").strip() if enclosure is not None else ""
        slug = link.rstrip("/").rsplit("/", 1)[-1] if "/post/" in link else ""

        if not title or not link:
            continue

        local_post = local_posts.get(slug)
        if local_post:
            href = local_post["href"]
            image = local_post["image"] or image
            excerpt = local_post["excerpt"] or _truncate_text(description, 200)
            published = local_post["published"] or pub_date
        else:
            href = link
            excerpt = _truncate_text(description, 200)
            published = ""
            if pub_date:
                try:
                    published = parsedate_to_datetime(pub_date).isoformat()
                except (TypeError, ValueError):
                    published = pub_date

        posts.append(
            {
                "slug": slug,
                "title": title,
                "excerpt": excerpt,
                "image": image,
                "published": published,
                "formatted_date": _format_blog_date(published),
                "href": href,
            }
        )

    posts.sort(key=lambda post: post.get("published", ""), reverse=True)
    return posts


def _build_local_tmh_blog_section() -> str:
    """Render a fuller local TMH Blog page section using all saved post pages."""
    posts = _load_live_blog_posts() or _load_local_blog_posts()
    if not posts:
        return ""

    cards = []
    for post in posts:
        cards.append(
            (
                '<article class="local-blog-card">'
                f'<a class="local-blog-card__image-link" href="{post["href"]}">'
                f'<img class="local-blog-card__image" src="{post["image"]}" alt="{post["title"]}">'
                "</a>"
                '<div class="local-blog-card__body">'
                f'<p class="local-blog-card__date">{post["formatted_date"]}</p>'
                f'<h2 class="local-blog-card__title"><a href="{post["href"]}">{post["title"]}</a></h2>'
                f'<p class="local-blog-card__excerpt">{post["excerpt"]}</p>'
                f'<a class="local-blog-card__cta" href="{post["href"]}">Read article</a>'
                "</div>"
                "</article>"
            )
        )

    return (
        '<section id="local-tmh-blog-page" class="local-blog-page" data-local-blog-page="true">'
        '<div class="local-blog-hero">'
        '<div class="local-blog-hero__mark-wrap">'
        '<img class="local-blog-hero__mark" '
        'src="https://static.wixstatic.com/media/aade82_c1ee09433a964f88949dfccafa85eb4c~mv2.png" '
        'alt="The Menopause Hub Blog mark">'
        "</div>"
        '<div class="local-blog-hero__copy">'
        '<h1 class="local-blog-hero__title">The Menopause Hub Blog</h1>'
        '<p class="local-blog-hero__subtitle">'
        "Articles, expert insight, and practical support gathered from the saved local blog posts."
        "</p>"
        "</div>"
        "</div>"
        '<div class="local-blog-grid">'
        + "".join(cards)
        + "</div>"
        "</section>"
    )


def _replace_path_specific_sections(html: str, path: str) -> str:
    """Swap selected saved page sections with shared homepage fragments."""
    clean_path = path.strip("/")
    homepage_banner = _load_homepage_banner()

    if homepage_banner:
        if clean_path == "our-story":
            html = _OUR_STORY_BANNER_PATTERN.sub(homepage_banner, html, count=1)
        elif clean_path == "mens-hub":
            html = _MENS_HUB_BANNER_PATTERN.sub(homepage_banner, html, count=1)

    if clean_path == "tmh-blog":
        html = _TMH_BLOG_BANNER_PATTERN.sub("", html, count=1)
        local_blog_section = _build_local_tmh_blog_section()
        if local_blog_section:
            html = _TMH_BLOG_CONTENT_PATTERN.sub(local_blog_section, html, count=1)

    return html


def _proxy_live_asset(upstream_path: str) -> Response:
    """Fetch lightweight Wix helper assets that the saved snapshot still expects."""
    upstream_url = f"{_LIVE_SITE_ORIGIN}/{upstream_path.lstrip('/')}"
    if request.query_string:
        upstream_url = f"{upstream_url}?{request.query_string.decode('utf-8')}"

    upstream_request = Request(
        upstream_url,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/123.0.0.0 Safari/537.36"
            ),
            "Accept": request.headers.get("Accept", "*/*"),
            "Accept-Encoding": "identity",
        },
    )

    try:
        with urlopen(upstream_request, timeout=20) as upstream_response:
            body = upstream_response.read()
            mimetype = upstream_response.headers.get_content_type()
            response = Response(body, status=upstream_response.status, mimetype=mimetype)

            cache_control = upstream_response.headers.get("Cache-Control")
            if cache_control:
                response.headers["Cache-Control"] = cache_control

            return response
    except HTTPError as error:
        body = error.read() if hasattr(error, "read") else b""
        return Response(body, status=error.code, mimetype=error.headers.get_content_type())
    except URLError:
        abort(502)


@main_bp.route("/_serverless/<path:path>")
def proxy_serverless_asset(path: str):
    """Proxy Wix-generated helper assets used by the saved snapshot."""
    return _proxy_live_asset(f"_serverless/{path}")


@main_bp.route("/", defaults={"path": ""})
@main_bp.route("/<path:path>")
def serve_snapshot(path: str):
    """Serve a local saved HTML snapshot or asset file."""
    target = _resolve_snapshot_file(path)
    if not target.exists():
        abort(404)

    if target.suffix.lower() == ".html":
        html = target.read_text(encoding="utf-8")
        return Response(_inject_local_enhancements(html, path), mimetype="text/html")

    return send_file(target)
