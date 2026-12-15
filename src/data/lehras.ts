/**
 * LEHRAS DATA
 * Add new practice loops here
 */

import type { Lehra } from '../types';

export const LEHRAS: Lehra[] = [
    // Dadra
    { taal: 'dadra', label: '80 BPM - 9 mins', url: 'https://www.youtube.com/embed/yQMJTiumpJo' },
    // Deepchandi
    { taal: 'deepchandi', label: 'Radha Krishna Garba Raas - 5 mins', url: 'https://www.youtube.com/embed/q8JTIvKktT0' },
    // Teental
    { taal: 'teental', label: '80 BPM - 108 ciclos - 22 mins', url: 'https://www.youtube.com/embed/gMnk1T5zto4' },
    { taal: 'teental', label: '105 BPM - 108 ciclos - 16 mins', url: 'https://www.youtube.com/embed/HmGBJYfuBN0' },
    { taal: 'teental', label: '150 BPM - 108 ciclos - 11 mins', url: 'https://www.youtube.com/embed/jWwqVRdznO0' },
    { taal: 'teental', label: '180 BPM - 108 ciclos - 10 mins', url: 'https://www.youtube.com/embed/RaDLca0pHDs' },
    { taal: 'teental', label: '200 BPM - 108 ciclos - 9 mins', url: 'https://www.youtube.com/embed/_iPJmUH0zqA' },
    { taal: 'teental', label: '240 BPM - 108 ciclos - 7 mins', url: 'https://www.youtube.com/embed/6cPQfV7ymY4' },
    { taal: 'teental', label: '260 BPM - 108 ciclos - 6 mins', url: 'https://www.youtube.com/embed/XZEsZMeCzno' },
    { taal: 'teental', label: '300 BPM - 108 ciclos - 6 mins', url: 'https://www.youtube.com/embed/TTRBT2roFvw' }
];

/**
 * Taals that can also be practised over another taal's lehras.
 * Keherwa (8) fits Teental (16): two Keherwa cycles = one Teental cycle, sam aligns.
 */
export const LEHRA_SHARED_TAALS: Record<string, string[]> = {
    keherwa: ['teental'],
};
