"""Reusable content helpers used by routes and templates."""

from __future__ import annotations

from copy import deepcopy
from datetime import date, datetime

from data.site_content import BLOG_POSTS, CONTENT_PAGES, EVENTS, HOME_PAGE, SITE_SETTINGS, SPECIALISTS, SUMMITS


LEGACY_ALIASES = {
    "eating-well-through-menopause": ("page", "eating-well"),
    "questions-and-support": ("page", "questions-and-support"),
    "privacypolicy": ("privacy", None),
    "tmh-blog": ("blog-index", None),
    "meet-our-specialists": ("specialists-index", None),
    "events-list": ("events-index", None),
    "the-gcc-summit-abu-dhabi": ("summit", "abu-dhabi-2026"),
    "summit-25": ("summit", "summit-2025"),
    "copy-of-summit-25": ("summit", "summit-2025"),
    "contact-us": ("page", "contact"),
    "sharon-james": ("specialist", "sharon-james"),
    "carol-glynn": ("specialist", "carol-glynn"),
    "meesha-mausoof": ("specialist", "meesha-mausoof"),
    "todd-mcallister": ("specialist", "todd-mcallister"),
    "template-the-ultimate-guide-to-writing-the-ultimate-guide": ("post", "glp-1s-menopause-and-the-weight-loss-dilemma"),
}


def _parse_date(value: str) -> date:
    """Convert a YYYY-MM-DD string into a date object."""
    return datetime.strptime(value, "%Y-%m-%d").date()


def build_navigation() -> list[dict]:
    """Return the site navigation used in the header and footer."""
    return [
        {"label": "Home", "href": "/"},
        {"label": "Our Story", "href": "/our-story"},
        {
            "label": "Summits",
            "children": [
                {"label": "Abu Dhabi '26", "href": "/the-gcc-summit-abu-dhabi"},
                {"label": "Dubai '25", "href": "/copy-of-summit-25"},
            ],
        },
        {
            "label": "Resources",
            "children": [
                {"label": "Eating Well Through Menopause", "href": "/eating-well-through-menopause"},
                {"label": "TMH Blog", "href": "/tmh-blog"},
                {"label": "Shop", "href": "/shop"},
            ],
        },
        {"label": "Men's Hub", "href": "/mens-hub"},
        {"label": "Meet Our Specialists", "href": "/meet-our-specialists"},
        {
            "label": "Corporate Partnerships",
            "href": "/corporate-partnerships",
            "children": [{"label": "Workshop", "href": "/workshop"}],
        },
        {"label": "Our Events", "href": "/events-list"},
        {"label": "Contact Us", "href": "/contact-us"},
    ]


def get_homepage_content() -> dict:
    """Return the homepage content with featured related content attached."""
    home = deepcopy(HOME_PAGE)
    home["featured_posts"] = get_blog_posts()[:3]
    home["featured_specialists"] = get_specialists()[:3]
    home["upcoming_events"] = group_events()["upcoming"][:3]
    return home


def get_content_page(slug: str) -> dict | None:
    """Return a static content page by slug."""
    page = CONTENT_PAGES.get(slug)
    return deepcopy(page) if page else None


def get_summit(slug: str) -> dict | None:
    """Return one summit by slug."""
    summit = SUMMITS.get(slug)
    return deepcopy(summit) if summit else None


def get_specialists() -> list[dict]:
    """Return specialists ordered as listed in the data file."""
    return deepcopy(SPECIALISTS)


def get_specialist(slug: str) -> dict | None:
    """Return a specialist by slug."""
    specialist = next((item for item in SPECIALISTS if item["slug"] == slug), None)
    return deepcopy(specialist) if specialist else None


def get_blog_posts() -> list[dict]:
    """Return blog posts sorted from newest to oldest."""
    posts = deepcopy(BLOG_POSTS)
    return sorted(posts, key=lambda post: post["date"], reverse=True)


def get_blog_post(slug: str) -> dict | None:
    """Return a blog post by slug."""
    post = next((item for item in BLOG_POSTS if item["slug"] == slug), None)
    return deepcopy(post) if post else None


def get_events() -> list[dict]:
    """Return events with derived status labels."""
    events = deepcopy(EVENTS)
    today = date.today()

    for event in events:
        event_date = _parse_date(event["date"])
        event["is_upcoming"] = event_date >= today

    return sorted(events, key=lambda event: event["date"])


def get_event(slug: str) -> dict | None:
    """Return an event by slug and attach a derived status flag."""
    event = next((item for item in EVENTS if item["slug"] == slug), None)
    if not event:
        return None

    event_copy = deepcopy(event)
    event_copy["is_upcoming"] = _parse_date(event_copy["date"]) >= date.today()
    return event_copy


def group_events() -> dict:
    """Split events into upcoming and past sections for the events page."""
    events = get_events()
    upcoming = [event for event in events if event["is_upcoming"]]
    past = [event for event in events if not event["is_upcoming"]]

    return {
        "upcoming": sorted(upcoming, key=lambda event: event["date"]),
        "past": sorted(past, key=lambda event: event["date"], reverse=True),
    }


def get_shop_items() -> list[dict]:
    """Return curated products for the shop page."""
    return [
        {
            "name": "GCC Menopause Summit 2025",
            "tag": "Event Ticket",
            "status": "Sold Out",
            "description": "The flagship 2025 summit ticket listing, retained here as part of the rebuilt shop experience.",
            "href": "/summit-2025",
        },
        {
            "name": "Midlife Strength Starter Bundle",
            "tag": "Wellbeing Pick",
            "status": "Featured",
            "description": "A curated concept bundle focused on resistance training, recovery, and healthier ageing habits.",
            "href": "/eating-well-through-menopause",
        },
        {
            "name": "Menopause Support Journal",
            "tag": "Self-Care",
            "status": "Featured",
            "description": "A guided reflection and symptom-tracking concept to support more informed conversations.",
            "href": "/contact-us",
        },
    ]


def get_privacy_content() -> dict:
    """Return privacy and terms sections for the legal page."""
    return {
        "privacy_sections": [
            {
                "title": "Privacy Policy",
                "body": (
                    "The GCC Menopause Hub collects personal information that visitors knowingly "
                    "share through forms, newsletter signups, event registrations, and support enquiries."
                ),
                "bullets": [
                    "Contact details such as name, email address, and phone number",
                    "Optional wellness or event-related details submitted through forms",
                    "Basic technical usage data used to understand site performance",
                ],
            },
            {
                "title": "How information is used",
                "body": (
                    "Information is used to respond to enquiries, provide requested updates, "
                    "manage events, improve services, and maintain website operations."
                ),
                "bullets": [
                    "We do not sell personal information.",
                    "Data may be shared with service providers who help operate the site or events.",
                    "Visitors can ask to withdraw consent for marketing updates at any time.",
                ],
            },
            {
                "title": "Contact and updates",
                "body": (
                    "Questions about privacy, data handling, or updated terms can be directed to "
                    "info@thegccmenopausehub.com."
                ),
                "bullets": [
                    "Policies may be updated from time to time.",
                    "The latest version should always be treated as the current one.",
                ],
            },
        ],
        "terms_sections": [
            {
                "title": "Terms and Conditions",
                "body": (
                    "By using this website, visitors agree to use its content for lawful, personal, "
                    "and informational purposes only."
                ),
                "bullets": [
                    "Content is educational and community-focused, not a substitute for personal medical care.",
                    "External links are provided for convenience and remain the responsibility of their owners.",
                    "The Hub may update services, pages, and terms without prior notice.",
                ],
            },
            {
                "title": "Liability and governing law",
                "body": (
                    "While every effort is made to keep the website accurate and up to date, the "
                    "Hub cannot guarantee uninterrupted availability or suitability for every circumstance."
                ),
                "bullets": [
                    "Use of the site is at the visitor's discretion.",
                    "Any disputes are intended to be governed by applicable UAE law.",
                ],
            },
        ],
    }


def resolve_legacy_alias(slug: str) -> tuple[str, str | None] | None:
    """Translate a legacy site slug into a local route target."""
    return LEGACY_ALIASES.get(slug)
