/**
 * NAVIGATION CONTROLLER
 * Handles navigation between views
 */

import { CONFIG } from '../core/config.js';
import { createElement } from '../core/utils.js';
import { t, getLang, setLang } from '../i18n/index.js';
import type { NavigateEventDetail } from '../types.js';

/** Tab-scoped (sessionStorage): a reload returns here, a fresh open starts on Riyaz. */
const CURRENT_VIEW_KEY = 'dholak_current_view';

function isKnownView(viewId: string): boolean {
    return Object.values(CONFIG.VIEWS).includes(viewId)
        || CONFIG.NAVIGATION.some(item => item.id === viewId && !item.disabled);
}

/** Remembers the open view so a page reload (or a language switch) comes back to it. */
export function rememberView(viewId: string): void {
    try { sessionStorage.setItem(CURRENT_VIEW_KEY, viewId); } catch { /* private mode: not remembered */ }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Comment id from a '#stats=<id>' link, kept until StatsView reads it. */
let pendingCommentId: string | null = null;

/** The comment the notification link points to (read once: a later Stats visit opens normally). */
export function takeLinkedComment(): string | null {
    const id = pendingCommentId;
    pendingCommentId = null;
    return id;
}

/**
 * View to open on page load: the one open before a reload, else Riyaz. A shared session link always opens Riyaz.
 * '#stats' or '#stats=<comment id>' (link in the Telegram comment notification) opens Stats, on that comment
 * when the id is valid; the hash is cleared so a reload behaves normally.
 */
export function initialView(): string {
    const hash = window.location.hash;
    if (hash.startsWith('#share=')) return CONFIG.VIEWS.RIYAZ;
    if (hash === '#stats' || hash.startsWith('#stats=')) {
        const id = hash.slice('#stats='.length);
        pendingCommentId = UUID_RE.test(id) ? id.toLowerCase() : null;
        history.replaceState(null, '', window.location.pathname + window.location.search);
        return CONFIG.VIEWS.STATS;
    }
    let saved: string | null = null;
    try { saved = sessionStorage.getItem(CURRENT_VIEW_KEY); } catch { /* unavailable */ }
    return saved && isKnownView(saved) ? saved : CONFIG.VIEWS.RIYAZ;
}

export class NavigationController {
    private menuElement: HTMLElement;
    private currentView: string;
    
    constructor(menuId: string, contentId: string) {
        const menu = document.getElementById(menuId);
        const content = document.getElementById(contentId);
        
        if (!menu || !content) {
            throw new Error('Navigation elements not found');
        }
        
        this.menuElement = menu;
        this.currentView = CONFIG.VIEWS.DASHBOARD;
    }
    
    /**
     * Render the navigation menu
     */
    public render(): void {
        CONFIG.NAVIGATION.forEach(item => {
            const label = t(`nav.${item.id}`) || item.label;
            if (item.disabled) {
                // Disabled item — visible with badge, not navigable
                const wrapper = createElement('div', {
                    className: 'nav-item-disabled w-full px-4 py-3 rounded-lg mb-2 flex items-center justify-between'
                });
                wrapper.appendChild(createElement('span', {}, label));
                wrapper.appendChild(createElement('span', { className: 'nav-badge-soon' }, t('nav.soon')));
                this.menuElement.appendChild(wrapper);
            } else {
                const button = createElement('button', {
                    className: `nav-item w-full text-left px-4 py-3 rounded-lg mb-2 transition-all ${
                        item.id === this.currentView
                            ? 'active'
                            : 'text-slate-300 hover:text-white hover:bg-slate-700'
                    }`,
                    dataset: { view: item.id }
                }, label);

                button.addEventListener('click', () => this.navigateTo(item.id));
                this.menuElement.appendChild(button);
            }

            // Divider after the item if marked
            if (item.separator) {
                const divider = createElement('div', { className: 'nav-divider' });
                this.menuElement.appendChild(divider);
            }
        });

        // Language selector at the bottom of the menu
        const divider = createElement('div', { className: 'nav-divider' });
        this.menuElement.appendChild(divider);

        const langRow = createElement('div', { className: 'lang-selector' });
        const currentLang = getLang();

        (['es', 'en'] as const).forEach(l => {
            const btn = createElement('button', {
                className: `lang-btn${currentLang === l ? ' lang-btn--active' : ''}`,
            }, l.toUpperCase());
            btn.addEventListener('click', () => setLang(l));
            langRow.appendChild(btn);
        });

        this.menuElement.appendChild(langRow);
    }
    
    /**
     * Navigate to a view
     * @param viewId - View ID
     */
    public navigateTo(viewId: string): void {
        this.currentView = viewId;
        rememberView(viewId);
        this.updateActiveState();
        
        // Dispatch a custom event for ViewManager to handle
        const event = new CustomEvent<NavigateEventDetail>('navigate', { 
            detail: { viewId } 
        });
        window.dispatchEvent(event);
    }
    
    /**
     * Update the active state of the nav buttons
     */
    private updateActiveState(): void {
        const navItems = this.menuElement.querySelectorAll('.nav-item');
        navItems.forEach(item => {
            const element = item as HTMLElement;
            const isActive = element.dataset.view === this.currentView;
            
            if (isActive) {
                element.className = 'nav-item w-full text-left px-4 py-3 rounded-lg mb-2 transition-all active';
            } else {
                element.className = 'nav-item w-full text-left px-4 py-3 rounded-lg mb-2 transition-all text-slate-300 hover:text-white hover:bg-slate-700';
            }
        });
    }
}
