/**
 * LEHRA RAMP TESTS
 * Warm-up lehra speed ramp: from → to, one step every N minutes of playback.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
    rampRateAt, secsToNextStep, loadRampSettings, renderLehraRamp, DEFAULT_RAMP,
} from '../src/views/riyaz/lehraRamp';

const S = { startRate: 1, maxRate: 1.4, stepRate: 0.1, intervalMin: 2 };

describe('rampRateAt', () => {
    it('starts at x1 and rises one step per interval', () => {
        expect(rampRateAt(0, S)).toBe(1);
        expect(rampRateAt(119, S)).toBe(1);
        expect(rampRateAt(120, S)).toBe(1.1);
        expect(rampRateAt(240, S)).toBe(1.2);
        expect(rampRateAt(360, S)).toBe(1.3);
    });

    it('starts from the chosen speed, below or above x1', () => {
        const slow = { startRate: 0.8, maxRate: 1.2, stepRate: 0.1, intervalMin: 2 };
        expect(rampRateAt(0, slow)).toBe(0.8);
        expect(rampRateAt(120, slow)).toBe(0.9);
        expect(rampRateAt(240, slow)).toBe(1);
        expect(rampRateAt(10_000, slow)).toBe(1.2);
        expect(rampRateAt(0, { ...slow, startRate: 1.1, maxRate: 1.4 })).toBe(1.1);
    });

    it('stops at the maximum', () => {
        expect(rampRateAt(480, S)).toBe(1.4);
        expect(rampRateAt(10_000, S)).toBe(1.4);
    });

    it('caps a step that would overshoot the maximum', () => {
        expect(rampRateAt(240, { startRate: 1, maxRate: 1.4, stepRate: 0.25, intervalMin: 2 })).toBe(1.4);
    });

    it('has no float drift with small steps', () => {
        expect(rampRateAt(60 * 3, { startRate: 1, maxRate: 2, stepRate: 0.05, intervalMin: 1 })).toBe(1.15);
    });
});

describe('secsToNextStep', () => {
    it('counts down to the next step and is null at the maximum', () => {
        expect(secsToNextStep(0, S)).toBe(120);
        expect(secsToNextStep(130, S)).toBe(110);
        expect(secsToNextStep(480, S)).toBeNull();
    });
});

describe('loadRampSettings', () => {
    beforeEach(() => localStorage.clear());

    it('defaults to x1.4, +0.1 every 2 min', () => {
        expect(loadRampSettings()).toEqual(DEFAULT_RAMP);
    });

    it('rejects values outside the offered options', () => {
        localStorage.setItem('dholak_lehra_ramp', JSON.stringify({ startRate: 0.8, maxRate: 1.5, stepRate: 9, intervalMin: 3 }));
        expect(loadRampSettings()).toEqual({ startRate: 0.8, maxRate: 1.5, stepRate: 0.1, intervalMin: 3 });
        localStorage.setItem('dholak_lehra_ramp', JSON.stringify({ startRate: 1.5, maxRate: 1.2, stepRate: 0.1, intervalMin: 3 }));
        expect(loadRampSettings()).toEqual(DEFAULT_RAMP);
        localStorage.setItem('dholak_lehra_ramp', '{broken');
        expect(loadRampSettings()).toEqual(DEFAULT_RAMP);
    });
});

describe('renderLehraRamp', () => {
    it('enables the JS API on YouTube lehras and shows the ramp controls', () => {
        const el = renderLehraRamp('https://www.youtube.com/embed/HmGBJYfuBN0');
        expect(el.querySelector('iframe')?.getAttribute('src')).toContain('enablejsapi=1');
        expect(el.querySelectorAll('select')).toHaveLength(4);
        expect(el.querySelector('.lehra-ramp__toggle')).not.toBeNull();
    });

    it('keeps "from" below "to" when they cross', () => {
        localStorage.clear();
        const el = renderLehraRamp('https://www.youtube.com/embed/HmGBJYfuBN0');
        const [from, to] = Array.from(el.querySelectorAll('select'));
        from.value = '1.5';
        from.dispatchEvent(new Event('change'));
        expect(to.value).toBe('1.6');
        expect(el.querySelector('.lehra-ramp__speed')?.textContent).toBe('x1.5');
        to.value = '0.6';
        to.dispatchEvent(new Event('change'));
        expect(from.value).toBe('0.5');
    });

    it('shows only the video for a non-YouTube URL', () => {
        const el = renderLehraRamp('https://example.com/lehra');
        expect(el.querySelector('iframe')?.getAttribute('src')).toBe('https://example.com/lehra');
        expect(el.querySelector('.lehra-ramp__panel')).toBeNull();
    });
});
