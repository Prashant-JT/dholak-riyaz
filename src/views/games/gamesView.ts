/**
 * MINI GAMES — section view: pick a game, play it on the show stage
 * Each game renders into the stage and calls back when the player goes back to the menu.
 */

import { createElement, createSectionHeader } from '../../core/utils.js';
import { t } from '../../i18n/index.js';
import type { View } from '../../types.js';
import { QuizGame } from './quizView.js';
import { GhostGame } from './ghostView.js';
import { RainGame } from './rainView.js';
import { PairsGame } from './pairsView.js';
import { SimonGame } from './simonView.js';
import { DetectiveGame } from './detectiveView.js';

interface Game {
    start(): void;
    stop(): void;
}

interface GameEntry {
    id: string;
    theme: string;      // CSS class of the stage while this game is on: each game has its own look
    titleKey: string;
    descKey: string;
    make: (stage: HTMLElement, onExit: () => void) => Game;
}

/** Games in the section. A new game = one entry here. */
const GAMES: GameEntry[] = [
    { id: 'quiz',  theme: 'theme-show',  titleKey: 'games.quizTitle',  descKey: 'games.quizCard',  make: (s, exit) => new QuizGame(s, exit) },
    { id: 'ghost', theme: 'theme-rig',   titleKey: 'games.ghostTitle', descKey: 'games.ghostCard', make: (s, exit) => new GhostGame(s, exit) },
    { id: 'rain',  theme: 'theme-arcade', titleKey: 'games.rainTitle', descKey: 'games.rainCard', make: (s, exit) => new RainGame(s, exit) },
    { id: 'pairs', theme: 'theme-table', titleKey: 'games.pairsTitle', descKey: 'games.pairsCard', make: (s, exit) => new PairsGame(s, exit) },
    { id: 'simon', theme: 'theme-toy',   titleKey: 'games.simonTitle', descKey: 'games.simonCard', make: (s, exit) => new SimonGame(s, exit) },
    { id: 'detective', theme: 'theme-noir', titleKey: 'games.detTitle', descKey: 'games.detCard', make: (s, exit) => new DetectiveGame(s, exit) },
];

export class MiniGamesView implements View {
    private stage!: HTMLElement;
    private current: Game | null = null;

    public render(): HTMLElement {
        const root = createElement('section', { id: 'games', className: 'view-section' });
        root.appendChild(createSectionHeader(t('games.pageTitle'), t('games.pageSubtitle')));
        this.stage = createElement('div', { className: 'quiz-stage theme-menu' });
        root.appendChild(this.stage);
        this.renderMenu();
        return root;
    }

    public onLeave(): void {
        this.current?.stop();
        this.current = null;
    }

    private setTheme(theme: string): void {
        this.stage.className = `quiz-stage ${theme}`;
    }

    private renderMenu(): void {
        this.current?.stop();
        this.current = null;
        this.setTheme('theme-menu');
        this.stage.innerHTML = '';
        const menu = createElement('div', { className: 'games-menu' });
        GAMES.forEach(g => {
            const btn = createElement('button', { type: 'button', className: `games-menu__item ${g.theme}`, dataset: { game: g.id } });
            btn.appendChild(createElement('span', { className: 'games-menu__title' }, t(g.titleKey)));
            btn.appendChild(createElement('span', { className: 'games-menu__desc' }, t(g.descKey)));
            btn.addEventListener('click', () => {
                this.setTheme(g.theme);
                this.current = g.make(this.stage, () => this.renderMenu());
                this.current.start();
            });
            menu.appendChild(btn);
        });
        this.stage.appendChild(menu);
    }
}
