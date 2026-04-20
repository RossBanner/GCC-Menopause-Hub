/*
 * Local snapshot enhancement script.
 * Restores saved Wix dropdown interactions and adds scroll-based reveals
 * so the local copy behaves more like the live site.
 */

(function () {
    "use strict";

    const OPEN_ATTRS = ["data-local-open", "data-hovered", "data-shown"];
    const REVEAL_MIN_AREA = 32000;
    const WIX_MEDIA_ROOT = "https://static.wixstatic.com/media/";
    const CTA_TEXT_PATTERN = /^(explore|read more|learn more|discover|see more|find out more|view|book|register|get tickets)$/i;
    const CORPORATE_PARTNERSHIPS_LABEL = "Corporate Partnerships";
    const CORPORATE_PARTNERSHIPS_PATH = "/corporate-partnerships";
    const WORKSHOP_LABEL = "Workshop";
    const WORKSHOP_PATH = "/workshop";
    const CURRENT_PAGE_CLASS = "itemDepth02233374943--isCurrentPage";
    const HOMEPAGE_PATH = "/";
    const OUR_STORY_PATH = "/our-story";
    const TICKET_BANNER_LABEL = "Purchase Tickets";
    const TICKET_BANNER_TITLE_PATTERN = /(the\s+gcc\s+menopause\s+summit\s+abu\s+dhabi\s+2026|gcc\s+menopause\s+summit\s+abu\s+dhabi\s+2026|abu\s+dhabi\s+2026)/i;
    const EVENT_MONTH_INDEX = {
        jan: 0,
        feb: 1,
        mar: 2,
        apr: 3,
        may: 4,
        jun: 5,
        jul: 6,
        aug: 7,
        sep: 8,
        oct: 9,
        nov: 10,
        dec: 11,
    };
    const EVENT_WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    let isSyncingHeader = false;
    let headerSyncTimer = null;
    let ourStoryBannerSyncPromise = null;
    const OUR_STORY_TEAM_BIOS = {
        "Sharon James": [
            "After hitting my 40s and wondering why my energy had vanished, my sleep had packed its bags, and my jeans suddenly had a vendetta against me, I did what any wellness professional would do, I dove headfirst into research. What I found was shocking: so many women were silently struggling through menopause with little guidance and even less support. So, I decided to change that. I founded the GCC Menopause Summit, which we now know as the GCC Menopause Hub, to be the resource I wish I’d had.",
            "Providing evidence-based and unapologetically real information and fostering connections. It’s now a space where women can get informed, feel seen, and realize that midlife isn’t the end; it’s just the beginning.",
        ],
        "Maureen Bannerman": [
            "My life was, by all accounts, thriving. A fulfilling career, two wonderful boys, and a strong, supportive marriage - I felt I'd reached a place of stability and contentment. Then, seemingly out of nowhere, everything changed. A persistent fog of anxiety, self-doubt, sleeplessness, aching, and a general sense of worthlessness took control. I felt lost and completely unprepared for the physical and emotional shifts that were happening.",
            "At times, I genuinely feared I was experiencing the early stages of dementia. It was an isolating and frightening period. Thankfully, I found invaluable support through a dedicated doctor here in Dubai, coupled with extensive personal research. Through many honest conversations, it became clear that so many of us were suffering similar challenges, often in silence and without support. That's why I founded the GCC Menopause Hub.",
            "I wanted to create an accessible support network, a 'go-to' resource where women could find reliable, up-to-date information, expert advice, and a supportive community. This is a deeply personal mission to ensure that no woman has to feel as lost and unprepared as I did.",
        ],
        "Mariam Mustafa": [
            "Dedicated professional with hands-on experience supporting office operations and managing end-to-end event coordination. Being a member of this safe haven The GCC Menopause Hub, where I can navigate my peri-menopause with expert guidance and knowledgeable resources, will deeply fulfill me both personally and professionally.",
            "Embracing our mission of supporting women's health and well-being, building a supportive community and advocating for a society that embraces and supports women at every stage of their lives.",
        ],
        "Penny Storey": [
            "Penny was a member of the inaugural GCC Menopause Summit committee, overseeing the website and social media to help grow the conversation around menopause in the region. Having lived in Dubai for seven years, it’s where her own menopause journey began, and she is passionate about helping other women to have access to clear information, meaningful connection, and real support during this life stage.",
        ],
        "Alexandra Topalian": [
            "Alexandra Topalian is an international master of ceremonies and panel moderator based in Dubai, UAE, covering events across EMEA. We welcome her as a steering committee member and look forward to her moderating panels at The GCC Menopause Summit 2025. Alexandra has also recently begun her journey into perimenopause, making this event a very special one that is close to her heart.",
            "Committed to lifelong learning, Alexandra has the objective of spreading more awareness when it comes to what to expect during this phase of womanhood.",
        ],
        "Sarah Christensen": [
            "Sarah joined the Menopause Steering Committee as a passionate advocate for women in the workplace. Through her consultancy work, she partners with organisations to build inclusive cultures where individuals feel seen, heard, and able to contribute, regardless of their background, personal context, or stage of life.",
            "Sarah believes that menopause should no longer be a silent struggle, and she is committed to helping workplaces foster understanding, compassion, and practical support for women navigating this pivotal phase.",
        ],
        "Tina Corrin": [
            "Tina is a seasoned legal professional with over a decade of experience, currently based in Dubai where she has lived for 20 years and is raising her two children. She has retrained as a Pilates teacher and has been enjoying helping women to heal and feel good about themselves. Her personal experience with menopause inspired a mission to support and uplift other women going through similar transitions.",
            "As part of the GCC Menopause Summit committee, Tina brings a powerful blend of professional insight and personal empathy, helping drive meaningful conversations and community engagement across the region.",
        ],
    };

    function normalizePath(path) {
        return (path || "").replace(/\/+$/, "") || "/";
    }

    function restoreStandardHeader() {
        const standardHeaderHtml = window.__LOCAL_STANDARD_HEADER_HTML__;
        const currentHeader = document.querySelector("#SITE_HEADER");

        if (!standardHeaderHtml || !currentHeader || isSyncingHeader) {
            return false;
        }

        const currentMarkup = currentHeader.outerHTML.replace(/\s+/g, " ").trim();
        const standardMarkup = standardHeaderHtml.replace(/\s+/g, " ").trim();

        if (currentMarkup === standardMarkup) {
            return false;
        }

        isSyncingHeader = true;
        currentHeader.outerHTML = standardHeaderHtml;
        window.setTimeout(() => {
            isSyncingHeader = false;
        }, 0);
        return true;
    }

    function refreshSharedHeader() {
        if (!restoreStandardHeader()) {
            return false;
        }

        setupDropdownMenus();
        syncCurrentNavState();
        return true;
    }

    function scheduleHeaderRefresh() {
        if (headerSyncTimer) {
            window.clearTimeout(headerSyncTimer);
        }

        headerSyncTimer = window.setTimeout(() => {
            headerSyncTimer = null;
            refreshSharedHeader();
        }, 40);
    }

    function watchHeaderConsistency() {
        if (!window.__LOCAL_STANDARD_HEADER_HTML__ || !document.body) {
            return;
        }

        const observer = new MutationObserver((mutations) => {
            if (isSyncingHeader) {
                return;
            }

            const needsRefresh = mutations.some((mutation) => {
                if (mutation.type === "childList") {
                    const touchedNodes = [
                        ...Array.from(mutation.addedNodes),
                        ...Array.from(mutation.removedNodes),
                    ];

                    return touchedNodes.some((node) => {
                        if (!(node instanceof Element)) {
                            return false;
                        }

                        return node.id === "SITE_HEADER" || Boolean(node.querySelector && node.querySelector("#SITE_HEADER")) || Boolean(node.closest && node.closest("#SITE_HEADER"));
                    });
                }

                return false;
            });

            if (needsRefresh) {
                scheduleHeaderRefresh();
            }
        });

        observer.observe(document.body, {
            subtree: true,
            childList: true,
        });
    }

    function getMenuLabel(wrapper) {
        const label = wrapper ? wrapper.querySelector(".itemDepth02233374943__label") : null;
        return normalizeText(label ? label.textContent || "" : "");
    }

    function setCorporateMenuItem(item, label, href) {
        if (!item) {
            return;
        }

        const link = item.querySelector(".itemDepth12472627565__root");
        const labelNode = item.querySelector(".itemDepth12472627565__label");

        if (link) {
            link.setAttribute("href", href);
            link.setAttribute("target", "_self");
        }

        if (labelNode) {
            labelNode.textContent = label;
        }
    }

    function configureCorporatePartnershipsMenu(wrapper) {
        if (!wrapper) {
            return;
        }

        const primaryLink = wrapper.querySelector(".itemDepth02233374943__root");
        const iconWrapper = wrapper.querySelector(".itemShared2352141355__accessibilityIconWrapper");
        const toggleButton = wrapper.querySelector(".itemShared2352141355__accessibilityIcon");
        const submenuBox = wrapper.querySelector(".itemDepth02233374943__positionBox");
        const submenuList = wrapper.querySelector(".itemDepth02233374943__list");
        let submenuItems = submenuList
            ? Array.from(submenuList.querySelectorAll(".itemDepth12472627565__itemWrapper"))
            : [];

        wrapper.removeAttribute("data-local-dropdown-disabled");
        closeMenu(wrapper);

        if (primaryLink) {
            primaryLink.setAttribute("href", CORPORATE_PARTNERSHIPS_PATH);
            primaryLink.setAttribute("target", "_self");
            primaryLink.setAttribute("aria-haspopup", "true");
            primaryLink.setAttribute("aria-expanded", "false");
            primaryLink.setAttribute("role", "button");
        }

        if (iconWrapper) {
            iconWrapper.removeAttribute("aria-hidden");
            iconWrapper.style.display = "";
        }

        if (toggleButton) {
            toggleButton.removeAttribute("tabindex");
            toggleButton.disabled = false;
        }

        if (submenuBox) {
            submenuBox.setAttribute("aria-hidden", "false");
            submenuBox.style.display = "";
        }

        if (!submenuList || submenuItems.length === 0) {
            return;
        }

        const templateItem = submenuItems[0];
        if (submenuItems.length < 2) {
            const workshopItem = templateItem.cloneNode(true);
            submenuList.appendChild(workshopItem);
            submenuItems = Array.from(submenuList.querySelectorAll(".itemDepth12472627565__itemWrapper"));
        }

        setCorporateMenuItem(submenuItems[0], CORPORATE_PARTNERSHIPS_LABEL, CORPORATE_PARTNERSHIPS_PATH);
        setCorporateMenuItem(submenuItems[1], WORKSHOP_LABEL, WORKSHOP_PATH);

        submenuItems.slice(2).forEach((item) => item.remove());
    }

    function disableCorporatePartnershipsDropdown(wrapper) {
        if (!wrapper) {
            return;
        }

        const primaryLink = wrapper.querySelector(".itemDepth02233374943__root");
        const iconWrapper = wrapper.querySelector(".itemShared2352141355__accessibilityIconWrapper");
        const toggleButton = wrapper.querySelector(".itemShared2352141355__accessibilityIcon");
        const submenuBox = wrapper.querySelector(".itemDepth02233374943__positionBox");

        closeMenu(wrapper);
        wrapper.setAttribute("data-local-dropdown-disabled", "true");
        wrapper.removeAttribute("data-local-dropdown");
        wrapper.removeAttribute("data-local-open");

        if (primaryLink) {
            primaryLink.setAttribute("href", CORPORATE_PARTNERSHIPS_PATH);
            primaryLink.setAttribute("target", "_self");
            primaryLink.removeAttribute("aria-haspopup");
            primaryLink.removeAttribute("aria-expanded");
            primaryLink.removeAttribute("role");
        }

        if (iconWrapper) {
            iconWrapper.setAttribute("aria-hidden", "true");
            iconWrapper.style.display = "none";
        }

        if (toggleButton) {
            toggleButton.setAttribute("tabindex", "-1");
            toggleButton.disabled = true;
        }

        if (submenuBox) {
            submenuBox.setAttribute("aria-hidden", "true");
            submenuBox.style.display = "none";
        }
    }

    function updateCorporatePartnershipsPageLabels() {
        if (normalizePath(window.location.pathname) !== CORPORATE_PARTNERSHIPS_PATH) {
            return;
        }

        document.title = document.title.replace(/^Workshop\b/, CORPORATE_PARTNERSHIPS_LABEL);

        const canonicalLink = document.querySelector('link[rel="canonical"]');
        if (canonicalLink) {
            canonicalLink.setAttribute("href", `${window.location.origin}${CORPORATE_PARTNERSHIPS_PATH}`);
        }

        document.querySelectorAll('meta[property="og:title"], meta[name="twitter:title"]').forEach((meta) => {
            const content = meta.getAttribute("content") || "";
            meta.setAttribute("content", content.replace(/^Workshop\b/, CORPORATE_PARTNERSHIPS_LABEL));
        });

        document.querySelectorAll('meta[property="og:url"]').forEach((meta) => {
            meta.setAttribute("content", `${window.location.origin}${CORPORATE_PARTNERSHIPS_PATH}`);
        });

        document.querySelectorAll("main .wixui-rich-text__text").forEach((node) => {
            if (normalizeText(node.textContent || "") === "Workshop") {
                node.textContent = CORPORATE_PARTNERSHIPS_LABEL;
            }
        });
    }

    function setExpandedState(wrapper, expanded) {
        const trigger = wrapper.querySelector('[aria-haspopup="true"]');
        const toggleButton = wrapper.querySelector(".itemShared2352141355__accessibilityIcon");

        if (trigger) {
            trigger.setAttribute("aria-expanded", String(expanded));
        }

        if (toggleButton) {
            toggleButton.setAttribute("aria-expanded", String(expanded));
            toggleButton.classList.toggle("itemShared2352141355--isOpen", expanded);
        }
    }

    function openMenu(wrapper, siblings) {
        siblings.forEach((item) => {
            if (item !== wrapper) {
                closeMenu(item);
            }
        });

        OPEN_ATTRS.forEach((attr) => wrapper.setAttribute(attr, "true"));
        setExpandedState(wrapper, true);
    }

    function closeMenu(wrapper) {
        OPEN_ATTRS.forEach((attr) => wrapper.removeAttribute(attr));
        setExpandedState(wrapper, false);
    }

    function setupDropdownMenus() {
        const dropdownWrappers = Array.from(
            document.querySelectorAll(".itemDepth02233374943__itemWrapper"),
        ).filter((wrapper) =>
            Array.from(wrapper.children).some((child) =>
                child.classList.contains("itemDepth02233374943__positionBox"),
            ),
        );

        const corporateWrapper = dropdownWrappers.find(
            (wrapper) => getMenuLabel(wrapper) === CORPORATE_PARTNERSHIPS_LABEL,
        );
        disableCorporatePartnershipsDropdown(corporateWrapper);

        const wrappers = dropdownWrappers.filter(
            (wrapper) => !wrapper.hasAttribute("data-local-dropdown-disabled"),
        );

        wrappers.forEach((wrapper) => {
            const trigger = wrapper.querySelector('[aria-haspopup="true"]');
            const toggleButton = wrapper.querySelector(".itemShared2352141355__accessibilityIcon");
            const submenuBox = wrapper.querySelector(".itemDepth02233374943__positionBox");
            let closeTimer = null;
            let openTimer = null;

            wrapper.setAttribute("data-local-dropdown", "true");

            const scheduleClose = () => {
                window.clearTimeout(openTimer);
                window.clearTimeout(closeTimer);
                closeTimer = window.setTimeout(() => closeMenu(wrapper), 380);
            };

            const openSoon = () => {
                if (wrapper.hasAttribute("data-local-open")) {
                    window.clearTimeout(closeTimer);
                    return;
                }

                window.clearTimeout(openTimer);
                openTimer = window.setTimeout(() => {
                    openTimer = null;
                    openMenu(wrapper, wrappers);
                }, 110);
            };

            const keepOpen = () => {
                window.clearTimeout(openTimer);
                window.clearTimeout(closeTimer);
                openMenu(wrapper, wrappers);
            };

            wrapper.addEventListener("mouseenter", openSoon);
            wrapper.addEventListener("mouseleave", scheduleClose);
            wrapper.addEventListener("pointerenter", openSoon);
            wrapper.addEventListener("pointerleave", scheduleClose);

            if (submenuBox) {
                submenuBox.addEventListener("mouseenter", keepOpen);
                submenuBox.addEventListener("mouseleave", scheduleClose);
                submenuBox.addEventListener("pointerenter", keepOpen);
                submenuBox.addEventListener("pointerleave", scheduleClose);
            }

            wrapper.addEventListener("focusin", keepOpen);
            wrapper.addEventListener("focusout", (event) => {
                if (!wrapper.contains(event.relatedTarget)) {
                    scheduleClose();
                }
            });

            if (trigger) {
                trigger.addEventListener("click", (event) => {
                    event.preventDefault();
                    const isOpen = wrapper.hasAttribute("data-local-open");
                    if (isOpen) {
                        closeMenu(wrapper);
                    } else {
                        keepOpen();
                    }
                });

                trigger.addEventListener("keydown", (event) => {
                    if (event.key === "Escape") {
                        closeMenu(wrapper);
                        trigger.focus();
                    }
                });
            }

            if (toggleButton) {
                toggleButton.classList.add("itemShared2352141355--isIconShown");
                toggleButton.addEventListener("click", (event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    const isOpen = wrapper.hasAttribute("data-local-open");
                    if (isOpen) {
                        closeMenu(wrapper);
                    } else {
                        keepOpen();
                    }
                });
            }
        });

        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                wrappers.forEach(closeMenu);
            }
        });

        document.addEventListener("click", (event) => {
            wrappers.forEach((wrapper) => {
                if (!wrapper.contains(event.target)) {
                    closeMenu(wrapper);
                }
            });
        });
    }

    function syncCurrentNavState() {
        const currentPath = normalizePath(window.location.pathname);
        const serverPath = document.documentElement.getAttribute("data-local-server-path");
        const effectiveCurrentPath = serverPath === "our-story" ? "/" : currentPath;

        document.querySelectorAll(".itemDepth02233374943__itemWrapper").forEach((wrapper) => {
            const link = wrapper.querySelector('.itemDepth02233374943__root[href]');
            const href = link ? link.getAttribute("href") || "" : "";
            const submenuPaths = wrapper.hasAttribute("data-local-dropdown-disabled")
                ? []
                : Array.from(wrapper.querySelectorAll('.itemDepth12472627565__root[href]'))
                      .map((submenuLink) => submenuLink.getAttribute("href") || "")
                      .filter((submenuHref) => submenuHref && !submenuHref.startsWith("http"))
                      .map((submenuHref) =>
                          normalizePath(new URL(submenuHref, window.location.origin).pathname),
                      );

            wrapper.setAttribute("data-is-current", "false");
            wrapper.setAttribute("aria-current", "false");

            if (!link || !href || href.startsWith("http")) {
                return;
            }

            const itemPath = normalizePath(new URL(href, window.location.origin).pathname);
            const isCurrent = itemPath === effectiveCurrentPath || submenuPaths.includes(effectiveCurrentPath);

            link.classList.toggle(CURRENT_PAGE_CLASS, isCurrent);

            if (isCurrent) {
                wrapper.setAttribute("data-is-current", "true");
                wrapper.setAttribute("aria-current", "true");
                link.setAttribute("aria-current", "page");
            } else {
                link.removeAttribute("aria-current");
            }
        });
    }

    function qualifiesForReveal(element) {
        if (!element || element.closest("#SITE_HEADER") || element.closest("#SITE_FOOTER")) {
            return false;
        }

        const rect = element.getBoundingClientRect();
        const area = rect.width * rect.height;
        return rect.height >= 80 && rect.width >= 120 && area >= REVEAL_MIN_AREA;
    }

    function revealImmediatelyIfVisible(elements) {
        const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 900;

        elements.forEach((element) => {
            const rect = element.getBoundingClientRect();
            const isVisibleOnLoad = rect.bottom > -40 && rect.top < viewportHeight * 0.92;

            if (isVisibleOnLoad) {
                element.setAttribute("data-local-reveal", "visible");
            }
        });
    }

    function setupRevealAnimations() {
        const candidates = Array.from(
            document.querySelectorAll(
                '[data-testid="mesh-container-content"] > *, main > *, section, [id^="comp-"]',
            ),
        );

        const revealTargets = candidates.filter(qualifiesForReveal);
        const uniqueTargets = Array.from(new Set(revealTargets));

        uniqueTargets.forEach((element, index) => {
            element.setAttribute("data-local-reveal", "hidden");
            element.style.transitionDelay = `${Math.min(index % 6, 5) * 45}ms`;
        });

        revealImmediatelyIfVisible(uniqueTargets);

        const hoverCards = uniqueTargets.filter((element) =>
            element.matches(".wixui-image, .wixui-gallery, .wixui-box, .wixui-column-strip"),
        );
        hoverCards.forEach((element) => element.setAttribute("data-local-hover-card", "true"));

        if (!("IntersectionObserver" in window)) {
            uniqueTargets.forEach((element) => {
                element.setAttribute("data-local-reveal", "visible");
            });
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.setAttribute("data-local-reveal", "visible");
                        observer.unobserve(entry.target);
                    }
                });
            },
            {
                threshold: 0.12,
                rootMargin: "0px 0px -8% 0px",
            },
        );

        uniqueTargets.forEach((element) => observer.observe(element));
    }

    function tryParseImageInfo(node) {
        const raw = node.getAttribute("data-image-info");
        if (!raw) {
            return null;
        }

        try {
            return JSON.parse(raw);
        } catch (error) {
            return null;
        }
    }

    function ensureWowImageSource(wowImage) {
        const img = wowImage.querySelector("img");
        const imageInfo = tryParseImageInfo(wowImage);

        if (!img || !imageInfo || !imageInfo.imageData || !imageInfo.imageData.uri) {
            return;
        }

        img.loading = "eager";
        img.decoding = "async";

        if (typeof wowImage.reLayout === "function") {
            wowImage.reLayout();
        }

        if (!img.getAttribute("src")) {
            img.src = `${WIX_MEDIA_ROOT}${imageInfo.imageData.uri}`;
        }

        if (!img.getAttribute("width") && imageInfo.targetWidth) {
            img.width = imageInfo.targetWidth;
        }

        if (!img.getAttribute("height") && imageInfo.targetHeight) {
            img.height = imageInfo.targetHeight;
        }
    }

    function wakeLazyImages() {
        document.querySelectorAll("wow-image").forEach(ensureWowImageSource);

        document.querySelectorAll("img[data-src]").forEach((img) => {
            if (!img.getAttribute("src")) {
                img.setAttribute("src", img.getAttribute("data-src"));
            }
        });

        document.querySelectorAll("img[data-srcset]").forEach((img) => {
            if (!img.getAttribute("srcset")) {
                img.setAttribute("srcset", img.getAttribute("data-srcset"));
            }
        });
    }

    function unhideSnapshotWidgets() {
        document.querySelectorAll("fluid-columns-repeater").forEach((repeater) => {
            repeater.style.visibility = "visible";
            repeater.style.display = "grid";
            repeater.style.gridTemplateColumns = "repeat(auto-fit, minmax(235px, 1fr))";
            repeater.style.gap = "20px";

            if (typeof repeater.reLayout === "function") {
                repeater.reLayout();
            }
        });

        document.querySelectorAll(".gallery-item-container").forEach((item) => {
            item.style.display = "block";
            item.style.opacity = "1";
        });
    }

    function decodeUrlFragment(value) {
        if (!value) {
            return "";
        }

        try {
            return decodeURIComponent(value);
        } catch (error) {
            return value;
        }
    }

    function isCompactTicketMetaImage(image) {
        if (!image) {
            return false;
        }

        const source = [
            image.currentSrc,
            image.getAttribute("src"),
            image.getAttribute("srcset"),
            image.getAttribute("data-src"),
        ]
            .filter(Boolean)
            .join(" ");

        return /date section\s*\(1\)\.png/i.test(decodeUrlFragment(source));
    }

    function getNearestComponent(element) {
        return element instanceof Element ? element.closest("[id^='comp-']") : null;
    }

    function getOwningComponent(element) {
        if (!(element instanceof Element)) {
            return null;
        }

        const inlineContent = element.closest("[data-mesh-id$='inlineContent']");
        if (
            inlineContent &&
            inlineContent.parentElement &&
            inlineContent.parentElement.id &&
            inlineContent.parentElement.id.startsWith("comp-")
        ) {
            return inlineContent.parentElement;
        }

        return element.closest("[id^='comp-']");
    }

    function getParentComponent(component) {
        if (!(component instanceof Element)) {
            return null;
        }

        const parentGrid = component.closest("[data-mesh-id$='inlineContent-gridContainer']");
        return parentGrid ? getOwningComponent(parentGrid) : null;
    }

    function getComponentAncestors(component) {
        const ancestors = [];
        let current = component;

        while (current) {
            ancestors.push(current);
            current = getParentComponent(current);
        }

        return ancestors;
    }

    function findSharedComponent(components) {
        if (components.some((component) => !(component instanceof Element))) {
            return null;
        }

        const ancestorLists = components.map(getComponentAncestors);
        return (
            ancestorLists[0].find((candidate) =>
                ancestorLists.every((ancestors) => ancestors.includes(candidate)),
            ) || null
        );
    }

    function setupSharedTicketBanners() {
        const seenBanners = new Set();
        const ticketTriggers = Array.from(document.querySelectorAll("a, button, [role='button']")).filter((element) => {
            const label = normalizeText(
                element.getAttribute("aria-label") || element.textContent || "",
            );
            return label === TICKET_BANNER_LABEL;
        });

        ticketTriggers.forEach((trigger) => {
            const ctaComponent = getNearestComponent(trigger);

            if (!ctaComponent) {
                return;
            }

            const candidateScopes = getComponentAncestors(ctaComponent);
            let titleComponent = null;
            let metaComponent = null;
            let bannerComponent = null;

            for (const scope of candidateScopes) {
                const titleElement = Array.from(
                    scope.querySelectorAll("[data-testid='richTextElement'], .wixui-rich-text"),
                ).find((node) =>
                    TICKET_BANNER_TITLE_PATTERN.test(normalizeText(node.textContent || "")),
                );
                const metaImage = Array.from(scope.querySelectorAll("img")).find(isCompactTicketMetaImage);

                if (!titleElement || !metaImage) {
                    continue;
                }

                titleComponent = getNearestComponent(titleElement);
                metaComponent = getNearestComponent(metaImage);
                bannerComponent = findSharedComponent([titleComponent, metaComponent, ctaComponent]);

                if (bannerComponent) {
                    break;
                }
            }

            if (!titleComponent || !metaComponent || !bannerComponent || seenBanners.has(bannerComponent)) {
                return;
            }

            const bannerGrid =
                bannerComponent.querySelector("[data-mesh-id$='inlineContent-gridContainer']") ||
                bannerComponent;
            const panelComponent = bannerComponent;
            const shellComponent = getParentComponent(panelComponent);

            seenBanners.add(bannerComponent);
            bannerGrid.setAttribute("data-local-ticket-banner", "true");
            titleComponent.setAttribute("data-local-ticket-title", "true");
            metaComponent.setAttribute("data-local-ticket-meta", "true");
            ctaComponent.setAttribute("data-local-ticket-cta", "true");

            if (panelComponent) {
                panelComponent.setAttribute("data-local-ticket-banner-panel", "true");
            }

            if (shellComponent) {
                shellComponent.setAttribute("data-local-ticket-banner-shell", "true");
            }
        });
    }

    function setPageContext() {
        const path = window.location.pathname.replace(/\/+$/, "") || "/";
        let pageKind = "inner";

        if (path === "/") {
            pageKind = "home";
        } else if (path === "/our-story") {
            pageKind = "home";
        } else if (path === "/meet-our-specialists") {
            pageKind = "specialists";
        } else if (path.startsWith("/post/")) {
            pageKind = "blog-post";
        } else if (path.startsWith("/event-details/") || path === "/events-list") {
            pageKind = "events";
        } else if (
            path === "/mens-hub" ||
            path === "/eating-well-through-menopause" ||
            path === "/tmh-blog" ||
            path === "/privacypolicy" ||
            path === "/privacy-policy"
        ) {
            pageKind = "content";
        } else if (
            path === "/sharon-james" ||
            path === "/emma-baker" ||
            path === "/sarahchristensen" ||
            path === "/sara-beattie" ||
            path === "/dr-aarti-javeri-mehta" ||
            path === "/dr-aagje-bais" ||
            path === "/dr-jane-aitken" ||
            path === "/dramalaboumerhi" ||
            path === "/drhelencannon" ||
            path === "/drtamarachjian" ||
            path === "/jasmin-malek" ||
            path === "/mark-samways" ||
            path === "/meesha-mausoof" ||
            path === "/susie-beaumont" ||
            path === "/aisling-prendergast"
        ) {
            pageKind = "profile";
        }

        document.documentElement.setAttribute("data-local-page-kind", pageKind);
        document.documentElement.setAttribute(
            "data-local-page-path",
            path === "/" ? "home" : path.slice(1).replace(/\//g, "-"),
        );
    }

    function updatePrivacyPolicyLinks() {
        document.querySelectorAll("a[href], [data-testid='linkElement'][href]").forEach((link) => {
            const href = link.getAttribute("href") || "";
            const label = normalizeText(link.textContent || "");

            if (
                /thegccmenopausehub\.com\/privacypolicy/i.test(href) ||
                href === "/privacy-policy" ||
                href === "/privacypolicy" ||
                label === "privacy policy"
            ) {
                link.setAttribute("href", "/privacypolicy");
                link.setAttribute("target", "_self");
                link.removeAttribute("rel");
            }
        });
    }

    function formatPrivacyPolicyClauses() {
        if (!["/privacypolicy", "/privacy-policy"].includes(window.location.pathname.replace(/\/+$/, "") || "/")) {
            return;
        }

        ["#comp-m9wctv1s1", "#comp-m9wd2fhk"].forEach((selector) => {
            const block = document.querySelector(selector);
            if (!block) {
                return;
            }

            block.querySelectorAll("p").forEach((paragraph) => {
                while (paragraph.firstChild) {
                    const firstNode = paragraph.firstChild;

                    if (firstNode.nodeType === Node.TEXT_NODE && !normalizeText(firstNode.textContent || "")) {
                        paragraph.removeChild(firstNode);
                        continue;
                    }

                    if (
                        firstNode.nodeType === Node.ELEMENT_NODE &&
                        firstNode.tagName === "BR"
                    ) {
                        paragraph.removeChild(firstNode);
                        continue;
                    }

                    break;
                }
            });

            block
                .querySelectorAll("span[style*='font-weight:bold'], strong, b")
                .forEach((heading) => {
                    const label = normalizeText(heading.textContent || "");

                    if (!label) {
                        return;
                    }

                    if (/^\d+\.\s/.test(label)) {
                        heading.classList.add("local-policy-clause-title");
                    } else if (/^[a-z]\)\s/i.test(label)) {
                        heading.classList.add("local-policy-subclause-title");
                    } else {
                        return;
                    }

                    let sibling = heading.previousSibling;
                    while (sibling) {
                        const previousSibling = sibling.previousSibling;

                        if (sibling.nodeType === Node.TEXT_NODE && !normalizeText(sibling.textContent || "")) {
                            sibling.parentNode.removeChild(sibling);
                            sibling = previousSibling;
                            continue;
                        }

                        if (sibling.nodeType === Node.ELEMENT_NODE && sibling.tagName === "BR") {
                            sibling.parentNode.removeChild(sibling);
                            sibling = previousSibling;
                            continue;
                        }

                        break;
                    }
                });
        });
    }

    function normalizeText(text) {
        return text
            .replace(/[\u200B-\u200D\uFEFF]/g, "")
            .replace(/\u00a0/g, " ")
            .replace(/\s+/g, " ")
            .trim();
    }

    function cleanupEmptyContent() {
        document.querySelectorAll(".wixui-rich-text__text").forEach((node) => {
            const text = normalizeText(node.textContent || "");
            if (!text) {
                node.setAttribute("data-local-empty", "true");
                node.style.display = "none";
            } else {
                node.removeAttribute("data-local-empty");
                if (node.style.display === "none") {
                    node.style.removeProperty("display");
                }
            }
        });

        document.querySelectorAll(".wixui-rich-text").forEach((block) => {
            const text = normalizeText(block.textContent || "");
            if (!text) {
                block.setAttribute("data-local-empty", "true");
                block.style.display = "none";
            } else {
                block.removeAttribute("data-local-empty");
                if (block.style.display === "none") {
                    block.style.removeProperty("display");
                }
            }
        });

        document.querySelectorAll("[data-mesh-id*='wedge']").forEach((wedge) => {
            wedge.setAttribute("data-local-hidden-spacer", "true");
            wedge.style.display = "none";
        });
    }

    function hasMeaningfulChild(container) {
        if (!container) {
            return false;
        }

        if (
            container.querySelector(
                "img, wow-image, picture, video, iframe, form, input, textarea, select, button, .wixui-button, .gallery-item-container, fluid-columns-repeater",
            )
        ) {
            return true;
        }

        const richTextBlocks = Array.from(container.querySelectorAll(".wixui-rich-text")).filter(
            (block) => !block.hasAttribute("data-local-empty"),
        );

        if (richTextBlocks.length > 0) {
            return true;
        }

        return normalizeText(container.textContent || "").length > 0;
    }

    function tightenSparseContainers() {
        if (document.documentElement.getAttribute("data-local-page-kind") === "home") {
            return;
        }

        document.querySelectorAll("[id^='comp-'], .wixui-box, .wixui-column-strip").forEach((container) => {
            if (
                container.closest("#SITE_HEADER") ||
                container.closest("#SITE_FOOTER") ||
                container.closest(".submenu815198092__root")
            ) {
                return;
            }

            const onlyEmptyContent =
                !hasMeaningfulChild(container) &&
                container.querySelector("[data-local-empty='true'], [data-local-hidden-spacer='true']");

            if (onlyEmptyContent) {
                container.setAttribute("data-local-hidden-spacer", "true");
                container.style.display = "none";
                return;
            }

            const richTextBlocks = Array.from(container.children).filter(
                (child) => child.classList && child.classList.contains("wixui-rich-text"),
            );
            const nonEmptyBlocks = richTextBlocks.filter((block) => !block.hasAttribute("data-local-empty"));
            const emptyBlocks = richTextBlocks.filter((block) => block.hasAttribute("data-local-empty"));

            if (richTextBlocks.length > 0 && nonEmptyBlocks.length <= 1 && emptyBlocks.length > 0) {
                container.setAttribute("data-local-tighten", "true");
            }
        });
    }

    function applyHomepageBannerLayout(scope) {
        const bannerShell = scope.querySelector("#comp-mmvzx9cc");
        const bannerStrip = scope.querySelector("#comp-mmvzx9da");
        const bannerPanel = scope.querySelector("#comp-mmvzx9ga");
        const bannerGrid = scope.querySelector('[data-mesh-id="comp-mmvzx9gainlineContent-gridContainer"]');
        const titleBlock = scope.querySelector("#comp-mn8ndzta");
        const badgeBlock = scope.querySelector("#comp-mltj8o8q");
        const metaBlock = scope.querySelector("#comp-mn8lhjz7");
        const ctaBlock = scope.querySelector("#comp-mmvzx9kg");

        if (!bannerShell || !bannerStrip || !bannerPanel || !bannerGrid || !titleBlock || !badgeBlock || !metaBlock || !ctaBlock) {
            return false;
        }

        bannerShell.setAttribute("data-local-home-banner-shell", "true");
        bannerStrip.setAttribute("data-local-home-banner-strip", "true");
        bannerPanel.setAttribute("data-local-home-banner-panel", "true");
        bannerGrid.setAttribute("data-local-home-banner-grid", "true");
        titleBlock.setAttribute("data-local-home-banner-title", "true");
        badgeBlock.setAttribute("data-local-home-banner-badge", "true");
        metaBlock.setAttribute("data-local-home-banner-meta", "true");
        ctaBlock.setAttribute("data-local-home-banner-cta", "true");

        if (badgeBlock.parentElement !== bannerGrid) {
            bannerGrid.insertBefore(badgeBlock, metaBlock || null);
        }

        const titleText = titleBlock.querySelector(".wixui-rich-text__text");
        if (titleText) {
            const normalized = normalizeText(titleText.textContent || "");
            if (/gcc\s+menopause\s+summit\s+abu\s+dhabi\s+2026/i.test(normalized)) {
                titleText.innerHTML = "GCC Menopause Summit<br><span class=\"local-banner-title-subline\">Abu Dhabi 2026</span>";
                titleText.setAttribute("aria-label", "GCC Menopause Summit Abu Dhabi 2026");
            }
        }

        return true;
    }

    function enhanceHomepageSummitBanner() {
        const hasSharedHomepageBanner = Boolean(
            document.querySelector('[data-local-home-banner-shell="true"]'),
        );
        const hasHomepageBannerMarkup = Boolean(
            document.querySelector("#comp-mmvzx9cc") &&
            document.querySelector("#comp-mmvzx9ga") &&
            document.querySelector("#comp-mn8ndzta") &&
            document.querySelector("#comp-mn8lhjz7") &&
            document.querySelector("#comp-mmvzx9kg"),
        );
        if (
            document.documentElement.getAttribute("data-local-page-kind") !== "home" &&
            !hasSharedHomepageBanner &&
            !hasHomepageBannerMarkup
        ) {
            return;
        }

        applyHomepageBannerLayout(document);
    }

    async function replaceOurStoryBannerWithHomepageVersion() {
        return;
    }

    function enforceHomepageCardTitles() {
        if (document.documentElement.getAttribute("data-local-page-kind") !== "home") {
            return;
        }

        const specialistsTitle = document.querySelector("#comp-mkmiobuv .wixui-rich-text__text");
        const specialistsBlock = document.querySelector("#comp-mkmiobuv");
        if (specialistsBlock) {
            specialistsBlock.innerHTML =
                '<p class="font_7 wixui-rich-text__text" style="font-size:33px; line-height:0.9em;">' +
                '<a href="/meet-our-specialists" target="_self" class="wixui-rich-text__text">' +
                '<span style="font-size:28px;" class="wixui-rich-text__text"><span class="color_43 wixui-rich-text__text"><span style="font-weight:bold;" class="wixui-rich-text__text"><span style="font-family:libre baskerville,serif;" class="wixui-rich-text__text"><span style="font-style:italic;" class="wixui-rich-text__text">Meet Our</span></span></span></span></span>' +
                '<br class="wixui-rich-text__text">' +
                '<span style="font-size:33px;" class="wixui-rich-text__text"><span class="color_43 wixui-rich-text__text"><span style="font-weight:bold;" class="wixui-rich-text__text"><span style="font-family:libre baskerville,serif;" class="wixui-rich-text__text">Specialists</span></span></span></span>' +
                "</a></p>";
            specialistsBlock.setAttribute("aria-label", "Meet Our specialists");
        }
    }

    function updateHomepageInsightsHeading() {
        if (document.documentElement.getAttribute("data-local-page-kind") !== "home") {
            return;
        }

        const insightsBlock = document.querySelector("#comp-mj8n90x4");
        if (insightsBlock) {
            insightsBlock.innerHTML =
                '<h3 class="font_3 wixui-rich-text__text" style="font-size:43px; text-align:center;">' +
                '<span class="color_43 wixui-rich-text__text"><span style="font-weight:bold;" class="wixui-rich-text__text"><span style="font-size:43px;" class="wixui-rich-text__text">Latest Insights</span></span></span>' +
                "</h3>";
            insightsBlock.setAttribute("aria-label", "Latest Insights");
        }
    }

    function enhanceHomepageInsightLinks() {
        if (document.documentElement.getAttribute("data-local-page-kind") !== "home") {
            return;
        }

        const insightSection = document.querySelector("#comp-mj9n3egt");
        if (!insightSection) {
            return;
        }

        insightSection.querySelectorAll('[data-hook="item-action"]').forEach((overlay) => {
            overlay.setAttribute("data-local-insight-overlay-disabled", "true");
            overlay.setAttribute("aria-hidden", "true");
            overlay.setAttribute("tabindex", "-1");
        });

        insightSection.querySelectorAll('[data-hook="item-wrapper"], [data-hook="image-item"]').forEach((imageArea) => {
            imageArea.setAttribute("data-local-insight-image-area", "true");
        });

        insightSection.querySelectorAll('a[href] [data-hook="post-title"]').forEach((title) => {
            const anchor = title.closest("a[href]");
            if (anchor) {
                anchor.setAttribute("data-local-insight-text-link", "true");
                title.setAttribute("data-local-insight-title", "true");
            }
        });
    }

    function getCardRoot(link) {
        return (
            link.closest(".wixui-repeater__item") ||
            link.closest(".wixui-column-strip__column") ||
            link.closest("article") ||
            link.closest('[data-testid="mesh-container-content"]') ||
            link.parentElement
        );
    }

    function isImageOnlyLink(link) {
        return Boolean(link.closest(".wixui-image") || link.querySelector("img, wow-image, picture"));
    }

    function getTextContent(element) {
        return (element.textContent || "").replace(/\s+/g, " ").trim();
    }

    function promoteElementToLink(element, href) {
        if (!element || !href) {
            return;
        }

        if (element.tagName === "A") {
            element.setAttribute("href", href);
            return;
        }

        element.classList.add("local-promoted-link");
        element.setAttribute("role", "link");
        element.setAttribute("tabindex", "0");
        element.setAttribute("data-local-link-target", href);

        if (!element.dataset.localLinkBound) {
            element.dataset.localLinkBound = "true";
            element.addEventListener("click", () => {
                window.location.href = href;
            });
            element.addEventListener("keydown", (event) => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    window.location.href = href;
                }
            });
        }
    }

    function disableImageLink(link) {
        if (!link || link.dataset.localImageLinkDisabled) {
            return;
        }

        link.dataset.localImageLinkDisabled = "true";
        link.setAttribute("tabindex", "-1");
        link.setAttribute("aria-hidden", "true");
        link.style.pointerEvents = "none";
    }

    function findBestTextTarget(cardRoot, href, imageLink) {
        const sameHrefAnchors = Array.from(cardRoot.querySelectorAll('a[href]')).filter(
            (anchor) => anchor !== imageLink && anchor.getAttribute("href") === href && !isImageOnlyLink(anchor),
        );

        if (sameHrefAnchors.length > 0) {
            return sameHrefAnchors[0];
        }

        const ctaCandidates = Array.from(
            cardRoot.querySelectorAll(".wixui-button, button, [role='button'], .wixui-rich-text"),
        ).filter((element) => element !== imageLink && CTA_TEXT_PATTERN.test(getTextContent(element)));

        if (ctaCandidates.length > 0) {
            return ctaCandidates[0];
        }

        const headingCandidates = Array.from(
            cardRoot.querySelectorAll(".wixui-rich-text h1, .wixui-rich-text h2, .wixui-rich-text h3, .wixui-rich-text h4, .wixui-rich-text h5, .wixui-rich-text h6"),
        ).filter((heading) => getTextContent(heading).length > 0);

        if (headingCandidates.length > 0) {
            return headingCandidates[0];
        }

        const textCandidates = Array.from(cardRoot.querySelectorAll(".wixui-rich-text p, .wixui-rich-text span"))
            .filter((element) => getTextContent(element).length > 0 && !element.closest("a"))
            .sort((left, right) => getTextContent(right).length - getTextContent(left).length);

        return textCandidates[0] || null;
    }

    function promoteTextLinks() {
        const imageLinks = Array.from(document.querySelectorAll(".wixui-image a[href], .gallery-item-container a[href]"));
        const serverPath = document.documentElement.getAttribute("data-local-server-path") || "";

        imageLinks.forEach((link) => {
            const href = link.getAttribute("href");
            if (!href || href.startsWith("javascript:") || href === "#") {
                return;
            }

             if (link.closest("#SITE_HEADER") || link.closest("#SITE_FOOTER") || link.closest(".mpGTIt")) {
                return;
            }

            if (
                serverPath === "tmh-blog/categories/mens-blog" &&
                (link.closest("#comp-m99vwt58") || link.closest("#TPASection_m99vwnlv"))
            ) {
                return;
            }

            const cardRoot = getCardRoot(link);
            if (!cardRoot) {
                return;
            }

            const textTarget = findBestTextTarget(cardRoot, href, link);
            if (!textTarget) {
                return;
            }

            promoteElementToLink(textTarget, href);
            disableImageLink(link);
        });
    }

    function bindHoverState(element) {
        if (!element || element.dataset.localHoverStateBound === "true") {
            return;
        }

        const setHovered = (hovered) => {
            element.setAttribute("data-local-hovered", hovered ? "true" : "false");
        };

        element.addEventListener("mouseenter", () => setHovered(true));
        element.addEventListener("mouseleave", () => setHovered(false));
        element.addEventListener("focus", () => setHovered(true));
        element.addEventListener("blur", () => setHovered(false));
        element.dataset.localHoverStateBound = "true";
    }

    function enhanceMensHubResourceLinks() {
        if (document.documentElement.getAttribute("data-local-server-path") !== "mens-hub") {
            return;
        }

        const widget = document.querySelector("#comp-mknjd1k7");
        if (!widget) {
            return;
        }

        widget.querySelectorAll('[data-hook="post-list-item"]').forEach((item) => {
            const titleAnchor = Array.from(item.querySelectorAll('a[href]')).find((anchor) =>
                anchor.querySelector('[data-hook="post-title"], [data-hook="post-list-item__title"]'),
            );
            const href = titleAnchor?.getAttribute("href");

            if (!href || href.startsWith("javascript:") || href === "#") {
                return;
            }

            const titleDisplay =
                titleAnchor?.querySelector('[data-hook="post-title"]') ||
                titleAnchor?.querySelector("h2") ||
                titleAnchor;

            if (titleDisplay) {
                titleDisplay.setAttribute("data-local-mens-resource-link", "true");
                bindHoverState(titleDisplay);
            }

            const excerptWrapper = item.querySelector('[data-hook="post-description"]');
            const excerptDisplay =
                excerptWrapper?.querySelector(".BOlnTh") ||
                excerptWrapper?.querySelector(".wR7PET") ||
                excerptWrapper;

            if (excerptDisplay) {
                promoteElementToLink(excerptDisplay, href);
                excerptDisplay.setAttribute("data-local-mens-resource-link", "true");
                bindHoverState(excerptDisplay);
            }
        });
    }

    function enhanceMensBlogCategoryPage() {
        if (document.documentElement.getAttribute("data-local-server-path") !== "tmh-blog/categories/mens-blog") {
            return;
        }

        const pageHeadingRoot = document.querySelector("#comp-mctzvjpx");
        if (pageHeadingRoot) {
            const interactiveHeadingNode =
                pageHeadingRoot.matches(".local-promoted-link, [data-local-link-target], [role='link']") ||
                pageHeadingRoot.querySelector(".local-promoted-link, [data-local-link-target], [role='link']");

            if (interactiveHeadingNode) {
                const cleanHeading = pageHeadingRoot.cloneNode(true);
                pageHeadingRoot.replaceWith(cleanHeading);
            }
        }

        document.querySelectorAll('[data-hook="item-action"]').forEach((overlay) => {
            overlay.setAttribute("data-local-blog-overlay-disabled", "true");
            overlay.setAttribute("aria-hidden", "true");
            overlay.setAttribute("tabindex", "-1");
        });

        document.querySelectorAll(".gallery-item-wrapper, .gallery-item-content, [data-hook='image-item']").forEach((imageArea) => {
            imageArea.setAttribute("data-local-blog-image-area", "true");
        });

        document.querySelectorAll('#TPASection_m99vwnlv a[href] [data-hook="post-title"]').forEach((title) => {
            const anchor = title.closest("a[href]");
            if (!anchor) {
                return;
            }

            anchor.setAttribute("data-local-blog-title-link", "true");
            title.setAttribute("data-local-blog-title", "true");
            bindHoverState(title);
        });
    }

    function arrangeOurStoryValuesSection() {
        if (document.documentElement.getAttribute("data-local-server-path") !== "our-story") {
            return;
        }

        const pillarsSection = document.querySelector("#comp-mjsapl1b");
        const valuesSection = document.querySelector("#comp-m9chtix8");

        if (!pillarsSection || !valuesSection || pillarsSection.parentElement !== valuesSection.parentElement) {
            return;
        }

        let row = document.querySelector("[data-local-our-story-pillars-row='true']");
        if (!row) {
            row = document.createElement("div");
            row.setAttribute("data-local-our-story-pillars-row", "true");
            pillarsSection.parentElement.insertBefore(row, pillarsSection);
        }

        if (!row.contains(pillarsSection)) {
            row.appendChild(pillarsSection);
        }

        if (!row.contains(valuesSection)) {
            row.appendChild(valuesSection);
        }

        const valuesGrid = valuesSection.querySelector('[data-mesh-id="comp-m9chtix8inlineContent-gridContainer"]');
        const championTitle = valuesSection.querySelector("#comp-mkaw9skp");
        const championText = valuesSection.querySelector("#comp-m9let92l");

        if (
            valuesGrid &&
            championTitle &&
            championText &&
            championTitle.nextElementSibling !== championText
        ) {
            valuesGrid.insertBefore(championTitle, championText);
        }
    }

    function enhanceOurStoryTeamReadMore() {
        if (document.documentElement.getAttribute("data-local-server-path") !== "our-story") {
            return;
        }

        document
            .querySelectorAll(
                '#comp-mjs7f4ny [data-testid="ellipsis_text_viewer_root"], #comp-mjs8cygq [data-testid="ellipsis_text_viewer_root"]',
            )
            .forEach((root) => {
                const textWrapper = root.querySelector('[data-testid="ellipsis_text_viewer_text_wrapper"]');
                const card = root.closest(".wixui-repeater__item");
                const buttonHost = root.parentElement;
                const name = card
                    ?.querySelector("h4, h3, [data-testid='richTextElement']")
                    ?.textContent?.replace(/\s+/g, " ")
                    .trim();
                const paragraphs = name ? OUR_STORY_TEAM_BIOS[name] : null;

                if (textWrapper && paragraphs?.length) {
                    textWrapper.innerHTML = paragraphs.map((paragraph) => `<p>${paragraph}</p>`).join("");
                }

                const textContent = textWrapper?.textContent?.replace(/\s+/g, " ").trim() ?? "";

                if (!textWrapper || !buttonHost || textContent.length < 180) {
                    return;
                }

                root.setAttribute("data-local-team-bio", "true");

                if (card) {
                    card.setAttribute("data-local-team-card", "true");
                }

                let toggle = Array.from(buttonHost.children).find(
                    (child) =>
                        child instanceof HTMLElement &&
                        child.getAttribute("data-local-team-toggle") === "true",
                );

                if (!(toggle instanceof HTMLButtonElement)) {
                    toggle = document.createElement("button");
                    toggle.type = "button";
                    toggle.setAttribute("data-local-team-toggle", "true");
                    toggle.className = "local-team-readmore-button";
                    buttonHost.appendChild(toggle);
                }

                const setExpanded = (expanded) => {
                    root.setAttribute("data-local-expanded", expanded ? "true" : "false");
                    toggle.textContent = expanded ? "Read less" : "Read more";
                    toggle.setAttribute("aria-expanded", expanded ? "true" : "false");
                };

                if (!toggle.hasAttribute("data-local-team-toggle-bound")) {
                    toggle.addEventListener("click", () => {
                        const expanded = root.getAttribute("data-local-expanded") === "true";
                        setExpanded(!expanded);
                    });
                    toggle.setAttribute("data-local-team-toggle-bound", "true");
                }

                setExpanded(root.getAttribute("data-local-expanded") === "true");
            });
    }

    function enhanceEventsPageLayout() {
        if (document.documentElement.getAttribute("data-local-server-path") !== "events-list") {
            return;
        }

        const introSection = document.querySelector("#comp-mkfdvv2o");
        const sectionConfigs = [
            {
                key: "calendar",
                label: "Event Calendar",
                shortLabel: "Calendar",
                defaultExpanded: true,
                section: document.querySelector("#comp-mjgsz2eq"),
                title: null,
                body: document.querySelector("#comp-mjgszon3"),
            },
            {
                key: "upcoming",
                label: "Upcoming Events",
                shortLabel: "Upcoming",
                defaultExpanded: true,
                section: document.querySelector("#comp-mjgzxxde"),
                title: document.querySelector("#comp-mji8zvd8"),
                body: document.querySelector("#comp-mjgzyfdv"),
            },
            {
                key: "past",
                label: "Past Events",
                shortLabel: "Past",
                defaultExpanded: false,
                section: document.querySelector("#comp-mjgzzo7d"),
                title: document.querySelector("#comp-mji90q4u"),
                body: document.querySelector("#comp-mjgzztpk"),
            },
        ].filter((config) => config.section && config.body);

        if (!sectionConfigs.length) {
            return;
        }

        let quickNav = document.querySelector("[data-local-events-quick-nav='true']");
        if (!quickNav && introSection) {
            quickNav = document.createElement("div");
            quickNav.setAttribute("data-local-events-quick-nav", "true");
            quickNav.innerHTML =
                '<div class="local-events-quick-nav__inner">' +
                '<span class="local-events-quick-nav__label">Browse events</span>' +
                '<div class="local-events-quick-nav__actions"></div>' +
                "</div>";
            introSection.insertAdjacentElement("afterend", quickNav);
        }

        const quickNavActions = quickNav?.querySelector(".local-events-quick-nav__actions") || null;

        sectionConfigs.forEach((config) => {
            const { section, title, body, label, shortLabel, key, defaultExpanded } = config;
            const grid =
                section.querySelector('[data-testid="mesh-container-content"]') ||
                section.querySelector('[data-mesh-id$="inlineContent-gridContainer"]');

            if (!grid) {
                return;
            }

            section.setAttribute("data-local-events-panel", key);
            body.setAttribute("data-local-events-panel-body", key);

            if (title) {
                title.setAttribute("data-local-events-original-title", "true");
            }

            let toggle = grid.querySelector(`[data-local-events-toggle="${key}"]`);
            if (!(toggle instanceof HTMLButtonElement)) {
                toggle = document.createElement("button");
                toggle.type = "button";
                toggle.className = "local-events-toggle";
                toggle.setAttribute("data-local-events-toggle", key);
                toggle.innerHTML =
                    `<span class="local-events-toggle__label">${label}</span>` +
                    '<span class="local-events-toggle__meta">Show section</span>' +
                    '<span class="local-events-toggle__icon" aria-hidden="true"></span>';
                grid.insertBefore(toggle, title || body);
            }

            const setExpanded = (expanded) => {
                section.setAttribute("data-local-events-expanded", expanded ? "true" : "false");
                body.hidden = !expanded;
                toggle.setAttribute("aria-expanded", expanded ? "true" : "false");
                const meta = toggle.querySelector(".local-events-toggle__meta");
                if (meta) {
                    meta.textContent = expanded ? "Hide section" : "Show section";
                }
            };

            if (toggle.getAttribute("data-local-events-bound") !== "true") {
                toggle.addEventListener("click", () => {
                    const expanded = section.getAttribute("data-local-events-expanded") === "true";
                    setExpanded(!expanded);
                });
                toggle.setAttribute("data-local-events-bound", "true");
            }

            const shouldExpand = section.getAttribute("data-local-events-expanded")
                ? section.getAttribute("data-local-events-expanded") === "true"
                : defaultExpanded;
            setExpanded(shouldExpand);

            if (quickNavActions && !quickNavActions.querySelector(`[data-local-events-jump="${key}"]`)) {
                const jumpButton = document.createElement("button");
                jumpButton.type = "button";
                jumpButton.className = "local-events-jump";
                jumpButton.setAttribute("data-local-events-jump", key);
                jumpButton.textContent = shortLabel;
                jumpButton.addEventListener("click", () => {
                    if (section.getAttribute("data-local-events-expanded") !== "true") {
                        setExpanded(true);
                    }

                    section.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                    });
                });
                quickNavActions.appendChild(jumpButton);
            }
            });
    }

    function parseEventsPageDate(shortDate, isUpcoming) {
        if (!shortDate) {
            return null;
        }

        const match = normalizeText(shortDate).match(/^[A-Za-z]{3},\s+([A-Za-z]{3})\s+(\d{1,2})$/);
        if (!match) {
            return null;
        }

        const monthIndex = EVENT_MONTH_INDEX[match[1].toLowerCase()];
        const day = Number.parseInt(match[2], 10);
        if (monthIndex == null || Number.isNaN(day)) {
            return null;
        }

        const today = new Date();
        const normalizedToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const candidate = new Date(normalizedToday.getFullYear(), monthIndex, day);
        const oneDayMs = 24 * 60 * 60 * 1000;
        const diffDays = Math.round((candidate.getTime() - normalizedToday.getTime()) / oneDayMs);

        if (isUpcoming && diffDays < -35) {
            candidate.setFullYear(candidate.getFullYear() + 1);
        } else if (!isUpcoming && diffDays > 35) {
            candidate.setFullYear(candidate.getFullYear() - 1);
        }

        return candidate;
    }

    function collectEventsPageItems(container, isUpcoming) {
        if (!container) {
            return [];
        }

        return Array.from(container.querySelectorAll('[data-hook="events-card"]'))
            .map((card) => {
                const titleLink = card.querySelector('[data-hook="title"]');
                const shortDateNode = card.querySelector('[data-hook="short-date"]');
                const locationNode = card.querySelector('[data-hook="short-location"]');
                const imageNode = card.querySelector("img");
                const shortDate = normalizeText(shortDateNode?.textContent || "");
                const parsedDate = parseEventsPageDate(shortDate, isUpcoming);
                const href = titleLink?.getAttribute("href") || card.querySelector('[data-hook="ev-rsvp-button"]')?.getAttribute("href") || "";

                if (!titleLink || !parsedDate || !href) {
                    return null;
                }

                return {
                    title: normalizeText(titleLink.textContent || ""),
                    href,
                    location: normalizeText(locationNode?.textContent || ""),
                    shortDate,
                    image: imageNode?.getAttribute("src") || "",
                    isUpcoming,
                    date: parsedDate,
                    key: `${parsedDate.getFullYear()}-${String(parsedDate.getMonth() + 1).padStart(2, "0")}-${String(parsedDate.getDate()).padStart(2, "0")}`,
                };
            })
            .filter(Boolean)
            .sort((left, right) => left.date.getTime() - right.date.getTime());
    }

    function createEventsPageCalendarCard(eventItem) {
        const card = document.createElement("a");
        card.className = "local-events-calendar__event-card";
        card.href = eventItem.href;
        card.target = "_self";

        const dateLabel = eventItem.date.toLocaleDateString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric",
        });

        card.innerHTML =
            '<span class="local-events-calendar__event-date">' + dateLabel + "</span>" +
            '<span class="local-events-calendar__event-title">' + eventItem.title + "</span>" +
            '<span class="local-events-calendar__event-location">' + (eventItem.location || "Event details") + "</span>";

        return card;
    }

    function enhanceEventsCalendar() {
        if (document.documentElement.getAttribute("data-local-server-path") !== "events-list") {
            return;
        }

        const calendarBody = document.querySelector("#comp-mjgszon3");
        const upcomingRoot = document.querySelector("#comp-mjgzyfdv");
        const pastRoot = document.querySelector("#comp-mjgzztpk");

        if (!calendarBody || !upcomingRoot || !pastRoot) {
            return;
        }

        const upcomingEvents = collectEventsPageItems(upcomingRoot, true);
        const pastEvents = collectEventsPageItems(pastRoot, false);
        const allEvents = [...upcomingEvents, ...pastEvents];

        if (!allEvents.length) {
            return;
        }

        const monthMap = new Map();
        const dayMap = new Map();

        allEvents.forEach((eventItem) => {
            const monthKey = `${eventItem.date.getFullYear()}-${String(eventItem.date.getMonth() + 1).padStart(2, "0")}`;
            if (!monthMap.has(monthKey)) {
                monthMap.set(monthKey, []);
            }
            monthMap.get(monthKey).push(eventItem);

            if (!dayMap.has(eventItem.key)) {
                dayMap.set(eventItem.key, []);
            }
            dayMap.get(eventItem.key).push(eventItem);
        });

        const today = new Date();
        const normalizedToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const currentMonthKey = `${normalizedToday.getFullYear()}-${String(normalizedToday.getMonth() + 1).padStart(2, "0")}`;
        const eventDates = allEvents.map((eventItem) => eventItem.date.getTime());
        const minEventDate = new Date(Math.min(...eventDates));
        const maxEventDate = new Date(Math.max(...eventDates));
        const minEventMonth = new Date(minEventDate.getFullYear(), minEventDate.getMonth(), 1);
        const maxEventMonth = new Date(maxEventDate.getFullYear(), maxEventDate.getMonth(), 1);
        const todayMonth = new Date(normalizedToday.getFullYear(), normalizedToday.getMonth(), 1);
        const firstMonth = minEventMonth <= todayMonth ? minEventMonth : todayMonth;
        const lastMonth = maxEventMonth >= todayMonth ? maxEventMonth : todayMonth;
        const monthKeys = [];
        const walkMonth = new Date(firstMonth.getFullYear(), firstMonth.getMonth(), 1);

        while (walkMonth <= lastMonth) {
            monthKeys.push(
                `${walkMonth.getFullYear()}-${String(walkMonth.getMonth() + 1).padStart(2, "0")}`,
            );
            walkMonth.setMonth(walkMonth.getMonth() + 1);
        }

        let currentMonthIndex = monthKeys.indexOf(currentMonthKey);
        if (currentMonthIndex < 0) {
            currentMonthIndex = monthKeys.findIndex((key) => key >= currentMonthKey);
        }
        if (currentMonthIndex < 0) {
            currentMonthIndex = monthKeys.length - 1;
        }

        calendarBody.setAttribute("data-local-events-calendar-widget", "true");
        calendarBody.innerHTML =
            '<div class="local-events-calendar">' +
            '  <div class="local-events-calendar__shell">' +
            '    <div class="local-events-calendar__main">' +
            '      <div class="local-events-calendar__toolbar">' +
            '        <button type="button" class="local-events-calendar__nav local-events-calendar__nav--prev" aria-label="Previous month">Previous</button>' +
            '        <div class="local-events-calendar__month"></div>' +
            '        <button type="button" class="local-events-calendar__nav local-events-calendar__nav--next" aria-label="Next month">Next</button>' +
            "      </div>" +
            '      <div class="local-events-calendar__today-note">Click a highlighted date to open the local event page.</div>' +
            '      <div class="local-events-calendar__weekdays"></div>' +
            '      <div class="local-events-calendar__grid"></div>' +
            "    </div>" +
            '    <aside class="local-events-calendar__sidebar">' +
            '      <div class="local-events-calendar__sidebar-header">' +
            '        <h3 class="local-events-calendar__sidebar-title">All Upcoming Events</h3>' +
            '        <button type="button" class="local-events-calendar__today-button">Go to current month</button>' +
            "      </div>" +
            '      <div class="local-events-calendar__sidebar-list"></div>' +
            "    </aside>" +
            "  </div>" +
            "</div>";

        const monthLabel = calendarBody.querySelector(".local-events-calendar__month");
        const prevButton = calendarBody.querySelector(".local-events-calendar__nav--prev");
        const nextButton = calendarBody.querySelector(".local-events-calendar__nav--next");
        const todayButton = calendarBody.querySelector(".local-events-calendar__today-button");
        const weekdays = calendarBody.querySelector(".local-events-calendar__weekdays");
        const grid = calendarBody.querySelector(".local-events-calendar__grid");
        const sidebarList = calendarBody.querySelector(".local-events-calendar__sidebar-list");

        weekdays.innerHTML = EVENT_WEEKDAY_LABELS.map((label) => `<span>${label}</span>`).join("");
        sidebarList.replaceChildren(...upcomingEvents.map(createEventsPageCalendarCard));

        const renderMonth = () => {
            const activeMonthKey = monthKeys[currentMonthIndex];
            const [yearText, monthText] = activeMonthKey.split("-");
            const year = Number.parseInt(yearText, 10);
            const monthIndex = Number.parseInt(monthText, 10) - 1;
            const firstDay = new Date(year, monthIndex, 1);
            const startOffset = firstDay.getDay();
            const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
            const monthEvents = monthMap.get(activeMonthKey) || [];

            monthLabel.textContent = firstDay.toLocaleDateString(undefined, {
                month: "long",
                year: "numeric",
            });

            prevButton.disabled = currentMonthIndex <= 0;
            nextButton.disabled = currentMonthIndex >= monthKeys.length - 1;
            grid.innerHTML = "";

            for (let i = 0; i < startOffset; i += 1) {
                const blank = document.createElement("span");
                blank.className = "local-events-calendar__cell local-events-calendar__cell--blank";
                grid.appendChild(blank);
            }

            for (let day = 1; day <= daysInMonth; day += 1) {
                const cellDate = new Date(year, monthIndex, day);
                const key = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                const eventsForDay = dayMap.get(key) || [];
                const primaryEvent = eventsForDay[0];
                const cell = document.createElement(primaryEvent ? "a" : "div");
                cell.className = "local-events-calendar__cell";

                if (primaryEvent) {
                    cell.href = primaryEvent.href;
                    cell.target = "_self";
                    cell.setAttribute("data-local-events-has-items", "true");
                    cell.setAttribute(
                        "aria-label",
                        eventsForDay.length > 1
                            ? `${eventsForDay.length} events on ${cellDate.toDateString()}`
                            : `${primaryEvent.title} on ${cellDate.toDateString()}`,
                    );
                }

                if (cellDate.getTime() === normalizedToday.getTime()) {
                    cell.setAttribute("data-local-events-today", "true");
                }

                const preview = primaryEvent
                    ? `<span class="local-events-calendar__cell-preview">${primaryEvent.title}</span>`
                    : "";
                const count = eventsForDay.length > 1
                    ? `<span class="local-events-calendar__cell-count">${eventsForDay.length} events</span>`
                    : primaryEvent
                        ? `<span class="local-events-calendar__cell-count">${primaryEvent.location || "View details"}</span>`
                        : "";

                cell.innerHTML =
                    `<span class="local-events-calendar__cell-day">${day}</span>` +
                    preview +
                    count;
                grid.appendChild(cell);
            }

            Array.from(sidebarList.children).forEach((card) => {
                const href = card.getAttribute("href");
                const linkedEvent = upcomingEvents.find((eventItem) => eventItem.href === href);
                if (!linkedEvent) {
                    return;
                }

                const isSameMonth =
                    linkedEvent.date.getFullYear() === year &&
                    linkedEvent.date.getMonth() === monthIndex;
                card.setAttribute("data-local-events-in-month", isSameMonth ? "true" : "false");
            });
        };

        prevButton.addEventListener("click", () => {
            if (currentMonthIndex > 0) {
                currentMonthIndex -= 1;
                renderMonth();
            }
        });

        nextButton.addEventListener("click", () => {
            if (currentMonthIndex < monthKeys.length - 1) {
                currentMonthIndex += 1;
                renderMonth();
            }
        });

        todayButton.addEventListener("click", () => {
            const currentIndex = monthKeys.indexOf(currentMonthKey);
            if (currentIndex >= 0) {
                currentMonthIndex = currentIndex;
                renderMonth();
            }
        });

        renderMonth();
    }

    function init() {
        document.documentElement.setAttribute("data-local-enhanced", "true");
        refreshSharedHeader();
        setPageContext();
        setupSharedTicketBanners();
        updateCorporatePartnershipsPageLabels();
        updatePrivacyPolicyLinks();
        formatPrivacyPolicyClauses();
        setupRevealAnimations();
        unhideSnapshotWidgets();
        wakeLazyImages();
        enhanceHomepageSummitBanner();
        replaceOurStoryBannerWithHomepageVersion();
        enforceHomepageCardTitles();
        updateHomepageInsightsHeading();
        enhanceHomepageInsightLinks();
        enhanceMensHubResourceLinks();
        promoteTextLinks();
        enhanceMensBlogCategoryPage();
        enhanceEventsPageLayout();
        enhanceEventsCalendar();
        arrangeOurStoryValuesSection();
        enhanceOurStoryTeamReadMore();
        cleanupEmptyContent();
        tightenSparseContainers();
        watchHeaderConsistency();

        window.addEventListener(
            "load",
            () => {
                refreshSharedHeader();
                setupSharedTicketBanners();
                updatePrivacyPolicyLinks();
                formatPrivacyPolicyClauses();
                wakeLazyImages();
                unhideSnapshotWidgets();
                enhanceHomepageSummitBanner();
                replaceOurStoryBannerWithHomepageVersion();
                enforceHomepageCardTitles();
                updateHomepageInsightsHeading();
                enhanceHomepageInsightLinks();
                enhanceMensHubResourceLinks();
                promoteTextLinks();
                enhanceMensBlogCategoryPage();
                enhanceEventsPageLayout();
                enhanceEventsCalendar();
                arrangeOurStoryValuesSection();
                enhanceOurStoryTeamReadMore();
                cleanupEmptyContent();
                tightenSparseContainers();
            },
            { once: true },
        );

        window.setTimeout(() => {
            refreshSharedHeader();
            setupSharedTicketBanners();
            updatePrivacyPolicyLinks();
            formatPrivacyPolicyClauses();
            wakeLazyImages();
            unhideSnapshotWidgets();
            enhanceHomepageSummitBanner();
            replaceOurStoryBannerWithHomepageVersion();
            enforceHomepageCardTitles();
            updateHomepageInsightsHeading();
            enhanceHomepageInsightLinks();
            enhanceMensHubResourceLinks();
            promoteTextLinks();
            enhanceMensBlogCategoryPage();
            enhanceEventsPageLayout();
            enhanceEventsCalendar();
            arrangeOurStoryValuesSection();
            enhanceOurStoryTeamReadMore();
            cleanupEmptyContent();
            tightenSparseContainers();
        }, 250);

        window.setTimeout(() => {
            refreshSharedHeader();
        }, 1200);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init, { once: true });
    } else {
        init();
    }
})();
