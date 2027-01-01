"use client";

import { PublicNavigationLink as Link } from "./document-navigation";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { acquireBodyScrollLock } from "@/lib/body-scroll-lock";
import { CtaButton } from "./cta-button";
import { isPolishPath } from "@/lib/public-i18n";
import { MOBILE_EDUCATION_LINKS, type PublicNavGroup } from "./public-nav-groups";
import styles from "./mobile-navbar-menu.module.css";

interface MobileNavbarMenuProps {
  loginUrl?: string | null;
  links: { label: string; href: string }[];
  groups?: readonly PublicNavGroup[];
  languageLink?: { label: string; href: string; hrefLang: string };
  cta: { label: string; href: string; variant: string } | null;
  assistantLink?: { label: string; href: string };
  utilityLink?: { label: string; href: string };
  currentPath: string;
  openLabel: string;
  closeLabel: string;
}

export function MobileNavbarMenu({
  links,
  groups = [],
  loginUrl = null,
  languageLink,
  cta,
  assistantLink,
  utilityLink,
  currentPath,
  openLabel,
  closeLabel,
}: MobileNavbarMenuProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const educationLinks = MOBILE_EDUCATION_LINKS[isPolishPath(currentPath) ? "pl" : "en"];
  const pathname = usePathname();
  const previousPathRef = useRef(pathname);
  const menuRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const menuId = "witnessops-mobile-menu";

  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    if (previousPathRef.current !== pathname) setMenuOpen(false);
    previousPathRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const root = document.documentElement;

    if (menuOpen) {
      root.setAttribute("data-mobile-nav-open", "true");
    } else {
      root.removeAttribute("data-mobile-nav-open");
      setOpenGroup(null);
    }

    return () => root.removeAttribute("data-mobile-nav-open");
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;

    const focusableSelector = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusableElements = () =>
      Array.from(
        menuRef.current?.querySelectorAll<HTMLElement>(focusableSelector) ?? [],
      ).filter(element => element.getClientRects().length > 0);
    const openingWidth = window.innerWidth;
    const toggleIsHidden = () =>
      toggleRef.current !== null &&
      window.getComputedStyle(toggleRef.current).display === "none";
    const toggleWasVisible = !toggleIsHidden();
    const releaseBodyScrollLock = acquireBodyScrollLock();
    const preserveVisibleMenu = () => {
      // WebKit can cross the desktop breakpoint when its scrollbar disappears.
      // In that narrow band, allow background scrolling rather than hide the menu.
      if (toggleWasVisible && window.innerWidth === openingWidth && toggleIsHidden()) {
        releaseBodyScrollLock();
      }
    };
    preserveVisibleMenu();
    let focusAfterLayout = 0;
    const focusFrame = window.requestAnimationFrame(() => {
      preserveVisibleMenu();
      focusAfterLayout = window.requestAnimationFrame(() => {
        focusableElements()[0]?.focus({ preventScroll: true });
        if (menuRef.current) menuRef.current.scrollTop = 0;
      });
    });
    let resizeFrame = 0;
    const handleResize = () => {
      if (window.innerWidth === openingWidth) return;
      window.cancelAnimationFrame(resizeFrame);
      resizeFrame = window.requestAnimationFrame(() => {
        if (toggleIsHidden()) setMenuOpen(false);
      });
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
        toggleRef.current?.focus();
        return;
      }

      if (event.key !== "Tab") return;
      const elements = focusableElements();
      if (elements.length === 0) return;
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.cancelAnimationFrame(focusAfterLayout);
      window.cancelAnimationFrame(resizeFrame);
      releaseBodyScrollLock();
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
    };
  }, [menuOpen]);

  return (
    <div className="contents">
      <button
        ref={toggleRef}
        type="button"
        className={`inline-flex size-11 items-center justify-center rounded-sm border bg-transparent text-text-secondary transition-colors duration-200 hover:border-surface-border-strong hover:bg-surface-inset hover:text-text-primary lg:hidden ${
          menuOpen
            ? "border-surface-border-strong text-text-primary"
            : "border-surface-border"
        }`}
        aria-expanded={menuOpen}
        aria-controls={menuId}
        aria-label={menuOpen ? closeLabel : openLabel}
        onClick={() => setMenuOpen((open) => !open)}
      >
        <span className="sr-only">
          {menuOpen ? closeLabel : openLabel}
        </span>
        <span aria-hidden="true" className="flex flex-col gap-1.5">
          <span
            className={`block h-0.5 w-5 bg-current transition-transform duration-200 ${
              menuOpen ? "translate-y-2 rotate-45" : ""
            }`}
          />
          <span
            className={`block h-0.5 w-5 bg-current transition-opacity duration-200 ${
              menuOpen ? "opacity-0" : "opacity-100"
            }`}
          />
          <span
            className={`block h-0.5 w-5 bg-current transition-transform duration-200 ${
              menuOpen ? "-translate-y-2 -rotate-45" : ""
            }`}
          />
        </span>
      </button>

      <div
        ref={menuRef}
        id={menuId}
        aria-hidden={!menuOpen}
        inert={!menuOpen}
        className={`public-shell absolute inset-x-0 top-full z-50 w-full overflow-y-auto overscroll-contain rounded-none bg-surface-bg text-text-primary transition-[max-height,opacity] duration-200 lg:hidden ${
          menuOpen
            ? "h-[calc(100dvh-var(--app-navbar-height,72px))] max-h-[calc(100dvh-var(--app-navbar-height,72px))] border-y border-surface-border opacity-100"
            : "pointer-events-none max-h-0 border-t border-transparent opacity-0"
        }`}
      >
        <div className="mx-auto flex max-w-content flex-col px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 [--type-ui-size:16px] [--type-ui-lh:24px] sm:px-6">
          {cta && <div data-mobile-account-actions className="border-b border-surface-border py-4">
            {cta && <CtaButton label={cta.label} href={cta.href} variant={(cta.variant as "primary" | "secondary" | "ghost") ?? "primary"} onClick={closeMenu} className="min-h-11" ariaCurrent={currentPath === cta.href ? "page" : undefined} labelClassName="inline-block -translate-y-px" />}
          </div>}
          {groups.map((group) => {
            const expanded = openGroup === group.id;
            const panelId = `${menuId}-${group.id}`;
            const triggerId = `${panelId}-trigger`;
            return (
              <div key={group.id} className={styles.group}>
                <button
                  id={triggerId}
                  type="button"
                  className={styles.groupTrigger}
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  onClick={() => setOpenGroup((current) => current === group.id ? null : group.id)}
                >
                  {group.label}
                  <ChevronDown size={18} aria-hidden="true" />
                </button>
                <div id={panelId} className={styles.groupPanel} hidden={!expanded} aria-labelledby={triggerId}>
                  {group.links.filter((link) => !educationLinks.some(row => row.href === link.href)).map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      prefetch={false}
                      aria-current={currentPath === link.href.split("?")[0] ? "page" : undefined}
                      className={`${styles.groupLink} ${currentPath === link.href.split("?")[0]
                        ? "border-brand-accent bg-brand-accent/[0.06] font-semibold text-text-primary"
                        : "border-transparent text-text-secondary"}`}
                      onClick={closeMenu}
                    >
                      <span className={styles.linkTitle}>{link.label}</span>
                      <span className={styles.linkDescription}>{link.description}</span>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
          {educationLinks.map((link) => (
            <Link key={link.href} href={link.href} onClick={closeMenu}
              aria-current={currentPath === link.href ? "page" : undefined}
              className={styles.educationLink}>
              <span className={styles.linkTitle}>{link.label}</span>
              <span className={styles.linkDescription}>{link.description}</span>
            </Link>
          ))}
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={currentPath === link.href ? "page" : undefined}
              className={`inline-flex min-h-14 items-center border-l-2 px-3 text-base transition-colors duration-200 hover:border-brand-accent/60 hover:bg-brand-accent/[0.06] hover:text-text-primary ${
                currentPath === link.href
                  ? "border-brand-accent bg-brand-accent/[0.06] font-semibold text-text-primary"
                  : "border-transparent bg-transparent text-text-secondary"
              }`}
              onClick={closeMenu}
            >
              <span className="inline-block -translate-y-px">{link.label}</span>
            </Link>
          ))}
          {languageLink ? (
            <Link
              href={languageLink.href}
              hrefLang={languageLink.hrefLang}
              lang={languageLink.hrefLang}
              data-mobile-language-link
              className="inline-flex min-h-14 items-center border-l-2 border-transparent px-3 text-base text-text-secondary transition-colors duration-200 hover:text-text-primary"
              onClick={closeMenu}
            >
              <span className="inline-block -translate-y-px">{languageLink.label}</span>
            </Link>
          ) : null}
          {assistantLink ? (
            <Link
              href={assistantLink.href}
              data-mobile-assistant-link
              className="inline-flex min-h-14 items-center border-t border-surface-border px-3 text-base font-semibold text-text-primary transition-colors hover:border-brand-accent hover:text-brand-accent"
              onClick={closeMenu}
            >
              <span className="inline-block -translate-y-px">{assistantLink.label}</span>
            </Link>
          ) : null}
          {utilityLink ? (
            <Link
              href={utilityLink.href}
              className="inline-flex min-h-14 items-center border-t border-surface-border px-3 text-base font-semibold text-text-secondary transition-colors hover:text-text-primary"
              onClick={closeMenu}
            >
              <span className="inline-block -translate-y-px">{utilityLink.label}</span>
            </Link>
          ) : null}
          {loginUrl && <div className="border-t border-surface-border">
            <Link href={loginUrl} data-mobile-login onClick={closeMenu} className="inline-flex min-h-14 items-center px-3 text-base text-text-secondary hover:text-text-primary">{isPolishPath(currentPath) ? "Zaloguj się" : "Log in"}</Link>
          </div>}
        </div>
      </div>
    </div>
  );
}
