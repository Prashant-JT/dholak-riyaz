/**
 * TAAL VIEW
 * Generic view for any taal
 */

import { createElement, applyBolIndicators, bolsHaveIndicators, createBolIndicatorsLegend, chunkArray, VIBHAG_DIVIDERS, isMobileLayout } from '../core/utils.js';
import { TAALS } from '../data/taals/index.js';
import { t, getLang } from '../i18n/index.js';
import type { View, Taal, TaalVariation, Matra } from '../types.js';

/** Bol words this long get the cell-scaled mobile font (see .bol-text--long). */
const LONG_BOL_CHARS = 5;

type VariationKind = 'variation' | 'laggi' | 'tirekite';
type VariationFilter = 'all' | 'variation' | 'laggi';

export class TaalView implements View {
    private taalData: Taal;
    private taalId: string;
    
    constructor(taalId: string) {
        this.taalId = taalId;
        this.taalData = TAALS[taalId];
        
        if (!this.taalData) {
            throw new Error(`Taal not found: ${taalId}`);
        }
    }
    
    public render(): HTMLElement {
        const section = createElement('section', {
            id: this.taalId,
            className: 'view-section'
        });
        
        const header = createElement('div', { className: 'mb-8' });
        const isEn = getLang() === 'en';
        header.appendChild(createElement('h2', {
            className: 'section-title'
        }, `${this.taalData.name} (${t('taal.beatsUnit', this.taalData.beats)})`));
        header.appendChild(createElement('p', {
            className: 'section-subtitle'
        }, `${isEn ? (this.taalData.description_en ?? this.taalData.description) : this.taalData.description} - ${isEn ? (this.taalData.subtitle_en ?? this.taalData.subtitle) : this.taalData.subtitle}`));
        section.appendChild(header);
        
        // Tutorial link (if exists)
        if (this.taalData.tutorial) {
            section.appendChild(this.createTutorialLink());
        }
        
        // Main pattern
        section.appendChild(this.createTaalCard(t('taal.mainPattern'), this.taalData.rows, undefined, undefined));
        
        // Variations (if exist)
        if (this.taalData.variations && this.taalData.variations.length > 0) {
            this.appendVariations(section, this.taalData.variations, isEn);
        }
        
        section.appendChild(this.createTip());

        return section;
    }
    
    private createTutorialLink(): HTMLElement {
        const linkDiv = createElement('div', {
            className: 'resource-box resource-box--tutorials mb-6'
        });
        
        const headerDiv = createElement('div', { className: 'flex items-center gap-2 mb-3' });
        headerDiv.appendChild(createElement('span', { className: 'text-xl' }, '🎓'));
        headerDiv.appendChild(createElement('h4', {
            className: 'font-bold resource-box__title'
        }, t('taal.tutorialTitle')));
        linkDiv.appendChild(headerDiv);
        
        const tutorialCard = createElement('div', { className: 'tutorial-card' });
        const link = createElement('a', {
            href: this.taalData.tutorial!,
            target: '_blank',
            className: 'tutorial-link'
        });
        
        const contentDiv = createElement('div', { className: 'flex items-center gap-3' });
        contentDiv.appendChild(createElement('span', { className: 'text-lg flex-shrink-0' }, '📚'));
        contentDiv.appendChild(createElement('span', { className: 'font-medium flex-1' }, t('taal.tutorialLink')));
        contentDiv.appendChild(createElement('span', { className: 'resource-box__arrow flex-shrink-0' }, '↗'));
        
        link.appendChild(contentDiv);
        tutorialCard.appendChild(link);
        linkDiv.appendChild(tutorialCard);
        
        return linkDiv;
    }
    
    /**
     * Splits a row into vibhags (mobile only, < 768px).
     * Splits by matra number using VIBHAG_DIVIDERS, so it works whatever the
     * row layout is (a full cycle or half a cycle per row). Empty groups are
     * never produced. Taals without dividers fall back to groups of 4.
     */
    private getVibhagStructure(row: Matra[]): Matra[][] {
        if (!isMobileLayout()) return [row];

        const dividers = VIBHAG_DIVIDERS[this.taalData.beats];
        if (!dividers) return chunkArray(row, 4);

        const groups: Matra[][] = [];
        let current: Matra[] = [];
        row.forEach(matra => {
            current.push(matra);
            if (dividers.includes(matra.matra)) {
                groups.push(current);
                current = [];
            }
        });
        if (current.length > 0) groups.push(current);
        return groups;
    }
    
    /**
     * Variation cards in order: untagged, laggis, then the tirekite exercises after their divider.
     * Filter chips (All / Variations / Laggis, only when the taal has a laggi) combine with the search box.
     */
    private appendVariations(section: HTMLElement, variations: TaalVariation[], isEn: boolean): void {
        const kindOf = (v: TaalVariation): VariationKind => v.group ?? 'variation';
        const ordered = (['variation', 'laggi', 'tirekite'] as const)
            .flatMap(kind => variations.filter(v => kindOf(v) === kind));
        let activeFilter: VariationFilter = 'all';

        // Filter chips (only when there is something to filter)
        const chips: HTMLButtonElement[] = [];
        if (variations.some(v => v.group === 'laggi')) {
            const chipRow = createElement('div', { className: 'variation-filter mb-4' });
            const labels: Record<VariationFilter, string> = {
                all: t('taal.filterAll'), variation: t('taal.filterVariations'), laggi: t('taal.filterLaggis'),
            };
            (Object.keys(labels) as VariationFilter[]).forEach(filter => {
                const chip = createElement('button', {
                    type: 'button', className: 'variation-filter__chip', 'data-filter': filter,
                }, labels[filter]) as HTMLButtonElement;
                chip.addEventListener('click', () => { activeFilter = filter; applyFilter(); });
                chips.push(chip);
                chipRow.appendChild(chip);
            });
            section.appendChild(chipRow);
        }

        // Search bar
        const searchWrapper = createElement('div', { className: 'songs-search-wrapper mb-6' });
        const searchInput = createElement('input', {
            type: 'text',
            className: 'songs-search-input',
            placeholder: t('taal.searchPlaceholder')
        }) as HTMLInputElement;
        searchWrapper.appendChild(searchInput);
        section.appendChild(searchWrapper);

        // Empty state message
        const emptyMsg = createElement('p', { className: 'text-muted text-center py-6 hidden' }, t('taal.searchEmpty'));
        section.appendChild(emptyMsg);

        // Cards, tagged with their kind and searchable text
        let tirekiteDivider: HTMLElement | null = null;
        const cards = ordered.map(variation => {
            if (kindOf(variation) === 'tirekite' && !tirekiteDivider) {
                tirekiteDivider = createElement('div', { className: 'filler-special-divider' });
                tirekiteDivider.appendChild(createElement('span', { className: 'filler-special-label' }, t('taal.groupTirekite')));
                section.appendChild(tirekiteDivider);
            }
            const vName = isEn ? (variation.name_en ?? variation.name) : variation.name;
            const vDesc = isEn ? (variation.description_en ?? variation.description) : variation.description;
            const card = this.createTaalCard(vName, variation.rows, vDesc, variation, isEn);
            card.dataset['search'] = this.buildSearchIndex(variation).toLowerCase();
            section.appendChild(card);
            return { card, kind: kindOf(variation) };
        });

        const applyFilter = (): void => {
            const query = searchInput.value.trim().toLowerCase();
            let anyVisible = false;
            let anyTirekiteVisible = false;
            cards.forEach(({ card, kind }) => {
                const visible = (activeFilter === 'all' || kind === activeFilter)
                    && (query === '' || (card.dataset['search'] ?? '').includes(query));
                card.classList.toggle('hidden', !visible);
                if (visible) anyVisible = true;
                if (visible && kind === 'tirekite') anyTirekiteVisible = true;
            });
            tirekiteDivider?.classList.toggle('hidden', !anyTirekiteVisible);
            emptyMsg.classList.toggle('hidden', anyVisible);
            chips.forEach(chip => {
                const active = chip.dataset['filter'] === activeFilter;
                chip.classList.toggle('is-active', active);
                chip.setAttribute('aria-pressed', String(active));
            });
        };

        searchInput.addEventListener('input', applyFilter);
        applyFilter();
    }

    private createTaalCard(title: string, rows: Matra[][], description?: string, variation?: TaalVariation, isEn = false): HTMLElement {
        const card = createElement('div', { className: 'card p-8 mb-6' });
        
        const titleEl = createElement('h3', {
            className: 'text-2xl font-bold mb-4'
        }, title);
        card.appendChild(titleEl);
        
        if (description) {
            card.appendChild(createElement('p', {
                className: 'text-slate-600 mb-4'
            }, description));
        }
        
        rows.forEach((row, index) => {
            // Split into vibhags for mobile
            const vibhags = this.getVibhagStructure(row);
            
            vibhags.forEach((vibhag, vibhagIndex) => {
                const rowDiv = createElement('div', {
                    className: `taal-row-separator ${(index > 0 || vibhagIndex > 0) ? 'mt-6' : ''} mobile-vibhag`
                });
                const grid = createElement('div', {
                    className: 'grid gap-4 pt-6',
                    style: { gridTemplateColumns: `repeat(${vibhag.length}, minmax(0, 1fr))` }
                });
                
                vibhag.forEach((matra) => {
                const cell = createElement('div', { className: 'bol-cell' });
                
                // Add orange dividers based on taal structure (only on desktop)
                if (!isMobileLayout()) {
                    const b = this.taalData.beats;
                    if (VIBHAG_DIVIDERS[b]?.includes(matra.matra)) {
                        cell.style.borderRight = '4px solid var(--orange-500)';
                        cell.style.paddingRight = '0.5rem';
                    }
                }
                
                cell.appendChild(createElement('div', {
                    className: 'matra-number mono-font'
                }, `M${matra.matra}`));
                const bolTextEl = createElement('div', { className: 'bol-text' });
                applyBolIndicators(bolTextEl, matra.bol);
                // Words of 5+ letters (Tirekite, GeDha) do not fit a 4-matra vibhag on a phone
                if ((bolTextEl.textContent ?? '').split(/\s+/).some(w => w.length >= LONG_BOL_CHARS)) {
                    bolTextEl.classList.add('bol-text--long');
                }
                cell.appendChild(bolTextEl);
                
                // Only show badge on the main pattern (variation === undefined)
                if (!variation && (matra.technique === 'Khali' || matra.technique === 'Taali')) {
                    cell.appendChild(createElement('span', {
                        className: 'technique-badge'
                    }, matra.technique));
                }
                
                    grid.appendChild(cell);
                });
                
                rowDiv.appendChild(grid);
                card.appendChild(rowDiv);
            });
        });
        
        // Add songs and tutorials stacked vertically
        const songsList = variation?.songs ?? (!variation ? this.taalData.songs : undefined);
        const hasSongs = songsList && songsList.length > 0;
        const hasTutorials = variation?.tutorials && variation.tutorials.length > 0;
        
        if (hasSongs || hasTutorials) {
            const resourcesContainer = createElement('div', {
                className: 'mt-6'
            });
            
            // Songs column
            if (hasSongs) {
                const songsDiv = createElement('div', {
                    className: 'resource-box resource-box--songs'
                });
                
                const headerDiv = createElement('div', { className: 'flex items-center gap-2 mb-3' });
                headerDiv.appendChild(createElement('span', { className: 'text-xl' }, '🎵'));
                headerDiv.appendChild(createElement('h5', {
                    className: 'font-bold resource-box__title'
                }, t('taal.songsTitle')));
                songsDiv.appendChild(headerDiv);
                
                const songsGrid = createElement('div', { className: 'grid gap-2' });
                
                songsList.forEach((song: any) => {
                    const songCard = createElement('div', { className: 'song-card' });
                    const link = createElement('a', {
                        href: song.url,
                        target: '_blank',
                        className: 'song-link'
                    });
                    const contentDiv = createElement('div', { className: 'flex items-center gap-3' });
                    contentDiv.appendChild(createElement('span', { className: 'text-lg flex-shrink-0' }, '▶️'));
                    contentDiv.appendChild(createElement('span', { className: 'font-medium flex-1' }, song.title));
                    contentDiv.appendChild(createElement('span', { className: 'resource-box__arrow flex-shrink-0' }, '↗'));
                    link.appendChild(contentDiv);
                    songCard.appendChild(link);
                    songsGrid.appendChild(songCard);
                });
                
                songsDiv.appendChild(songsGrid);
                resourcesContainer.appendChild(songsDiv);
            }
            
            // Tutorials section
            if (hasTutorials) {
                const tutorialsDiv = createElement('div', {
                    className: `resource-box resource-box--tutorials ${hasSongs ? 'mt-4' : ''}`
                });
                
                const headerDiv = createElement('div', { className: 'flex items-center gap-2 mb-3' });
                headerDiv.appendChild(createElement('span', { className: 'text-xl' }, '📚'));
                headerDiv.appendChild(createElement('h5', {
                    className: 'font-bold resource-box__title'
                }, t('taal.tutorialsTitle')));
                tutorialsDiv.appendChild(headerDiv);
                
                const tutorialsGrid = createElement('div', { className: 'grid gap-2' });
                
                variation?.tutorials?.forEach((url: string, idx: number) => {
                    const tutorialCard = createElement('div', { className: 'tutorial-card' });
                    const link = createElement('a', {
                        href: url,
                        target: '_blank',
                        className: 'tutorial-link'
                    });
                    const contentDiv = createElement('div', { className: 'flex items-center gap-3' });
                    contentDiv.appendChild(createElement('span', { className: 'text-lg flex-shrink-0' }, '🎓'));
                    contentDiv.appendChild(createElement('span', { className: 'font-medium flex-1' }, t('taal.tutorialN', idx + 1)));
                    contentDiv.appendChild(createElement('span', { className: 'resource-box__arrow flex-shrink-0' }, '↗'));
                    link.appendChild(contentDiv);
                    tutorialCard.appendChild(link);
                    tutorialsGrid.appendChild(tutorialCard);
                });
                
                tutorialsDiv.appendChild(tutorialsGrid);
                resourcesContainer.appendChild(tutorialsDiv);
            }
            
            card.appendChild(resourcesContainer);
        }
        
        // Add notes if present (use _en if available and EN is active)
        const notesToShow: string[] | undefined = variation
            ? (isEn ? (variation.notes_en ?? variation.notes) : variation.notes)
            : undefined;
        if (notesToShow && notesToShow.length > 0) {
            const notesDiv = createElement('div', { className: 'notes-box mt-4' });
            notesToShow.forEach((note: string) => {
                if (note.trim() === '') {
                    notesDiv.appendChild(createElement('br', {}));
                } else if (note.startsWith('http')) {
                    const link = createElement('a', {
                        href: note,
                        target: '_blank',
                        className: 'notes-box__link underline block mb-1'
                    }, note);
                    notesDiv.appendChild(link);
                } else {
                    notesDiv.appendChild(createElement('p', {
                        className: 'notes-box__text mb-1'
                    }, note));
                }
            });
            card.appendChild(notesDiv);
        }

        if (bolsHaveIndicators(rows)) {
            card.appendChild(createBolIndicatorsLegend());
        }
        
        return card;
    }
    
    /**
     * Builds a searchable text index for a variation:
     * includes name, song titles, and all bol texts.
     */
    private buildSearchIndex(variation: import('../types.js').TaalVariation): string {
        const parts: string[] = [variation.name];

        if (variation.description) parts.push(variation.description);

        if (variation.songs) {
            variation.songs.forEach(s => parts.push(s.title));
        }

        variation.rows.forEach(row => {
            row.forEach(matra => parts.push(matra.bol));
        });

        return parts.join(' ');
    }

    private createTip(): HTMLElement {
        const tip = this.taalData.tip;
        const isEn = getLang() === 'en';
        const tipDiv = createElement('div', {
            className: `info-box info-box--${tip.color} mt-6`
        });
        tipDiv.appendChild(createElement('h4', {
            className: 'info-box__title text-xl font-bold mb-2'
        }, isEn ? (tip.title_en ?? tip.title) : tip.title));
        tipDiv.appendChild(createElement('p', {
            className: 'info-box__text'
        }, isEn ? (tip.text_en ?? tip.text) : tip.text));
        
        return tipDiv;
    }
}
