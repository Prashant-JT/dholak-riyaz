/**
 * DEEPCHANDI TAAL
 * 14 beats — estructura 3+4+3+4
 * Add new Deepchandi variations here
 */

import type { Taal } from '../../types';

export const deepchandi: Taal = {
    name: 'Deepchandi Taal',
    beats: 14,
    description: 'Métrica compleja',
    description_en: 'Complex metre',
    subtitle: 'Estructura 3+4+3+4 beats',
    subtitle_en: '3+4+3+4 beat structure',
    rows: [
        [
            { matra: 1, bol: 'Dha', technique: 'Taali' },
            { matra: 2, bol: 'Dhin', technique: '' },
            { matra: 3, bol: '—', technique: '' },
            { matra: 4, bol: 'Dha', technique: 'Taali' },
            { matra: 5, bol: 'Dha', technique: '' },
            { matra: 6, bol: 'Tin', technique: '' },
            { matra: 7, bol: '—', technique: '' }
        ],
        [
            { matra: 8, bol: 'Ta', technique: 'Khali' },
            { matra: 9, bol: 'Tin', technique: '' },
            { matra: 10, bol: '—', technique: '' },
            { matra: 11, bol: 'Dha', technique: 'Taali' },
            { matra: 12, bol: 'Dha', technique: '' },
            { matra: 13, bol: 'Dhin', technique: '' },
            { matra: 14, bol: '—', technique: '' }
        ]
    ],
    songs: [
        { title: 'Aaj Jaane Ki Zid Na Karo', url: 'https://www.youtube.com/watch?v=CfUDuYAasjE' },
    ],
    notes: [
        'El significado de _',
        '',
        'Concepto: En la notación musical de los Taals, el guion bajo representa una Matra vacía, un silencio.',
        '¿Qué significa al tocar?: Significa que durante ese tiempo exacto del metrónomo no se ejecuta ningún golpe físico nuevo en el dholak.'
    ],
    notes_en: [
        'The meaning of —',
        '',
        'Concept: In the musical notation of Taals, the dash represents an empty Matra — a silence.',
        'What does it mean when playing?: It means that during that exact metronome beat, no new physical stroke is executed on the dholak.'
    ],
    tip: {
        title: 'Estructura Compleja',
        title_en: 'Complex Structure',
        text: 'Deepchandi es un taal de 14 beats con estructura asimétrica 3+4+3+4. Los silencios (—) son parte integral del ritmo y deben sentirse internamente. Practica primero cada sección por separado antes de unirlas.',
        text_en: 'Deepchandi is a 14-beat taal with an asymmetric 3+4+3+4 structure. The rests (—) are an integral part of the rhythm and must be felt internally. Practise each section separately before joining them together.',
        color: 'indigo'
    },
    variations: [
        {
            name: 'Deepchandi variación 1 (Ta Tin Ta Tin)',
            name_en: 'Deepchandi variation 1 (Ta Tin Ta Tin)',
            rows: [
                [
                    { matra: 1, bol: 'Dha', technique: 'Taali' },
                    { matra: 2, bol: 'Dhin', technique: '' },
                    { matra: 3, bol: '—', technique: '' },
                    { matra: 4, bol: 'Dha', technique: 'Taali' },
                    { matra: 5, bol: 'Dha', technique: '' },
                    { matra: 6, bol: 'Tin', technique: '' },
                    { matra: 7, bol: '—', technique: '' }
                ],
                [
                    { matra: 8, bol: 'Ta', technique: 'Khali' },
                    { matra: 9, bol: '—', technique: '' },
                    { matra: 10, bol: '—', technique: '' },
                    { matra: 11, bol: 'Ta', technique: 'Taali' },
                    { matra: 12, bol: 'Tin', technique: '' },
                    { matra: 13, bol: 'Ta', technique: '' },
                    { matra: 14, bol: 'Tin', technique: '' }
                ]
            ],
            description: '3+4+3+4 — variación con Ta Tin Ta Tin al cierre',
            description_en: '3+4+3+4 — variation with Ta Tin Ta Tin at the close',
            songs: [
                { title: 'Tera Chehra Jab Nazar Aaye', url: 'https://youtu.be/zNUs54J3mKo?si=gJeNGyxSXGYt_ymX' }
            ]
        },
        {
            name: 'Deepchandi variación 2 (NaNa TeTe)',
            name_en: 'Deepchandi variation 2 (NaNa TeTe)',
            rows: [
                [
                    { matra: 1, bol: 'Dha', technique: 'Taali' },
                    { matra: 2, bol: 'Dhin', technique: '' },
                    { matra: 3, bol: '—', technique: '' },
                    { matra: 4, bol: 'Dha', technique: 'Taali' },
                    { matra: 5, bol: 'Dha', technique: '' },
                    { matra: 6, bol: 'Tin', technique: '' },
                    { matra: 7, bol: '—', technique: '' }
                ],
                [
                    { matra: 8, bol: 'Ta', technique: 'Khali' },
                    { matra: 9, bol: '—', technique: '' },
                    { matra: 10, bol: '—', technique: '' },
                    { matra: 11, bol: 'NaNa', technique: 'Taali' },
                    { matra: 12, bol: 'TeTe', technique: '' },
                    { matra: 13, bol: 'NaNa', technique: '' },
                    { matra: 14, bol: 'TeTe', technique: '' }
                ]
            ],
            description: '3+4+3+4 — variación con Na Na Te Te al cierre',
            description_en: '3+4+3+4 — variation with Na Na Te Te at the close',
            songs: [
                {title: 'Pakhiyun Akhero Chadiyo', url: 'https://www.youtube.com/watch?v=UoWMQimowm8' }
            ]
        },
        {
            name: 'Deepchandi variación 3 (simple)',
            name_en: 'Deepchandi variation 3 (simple)',
            rows: [
                [
                    { matra: 1, bol: 'Dha', technique: 'Taali' },
                    { matra: 2, bol: 'Dhin', technique: '' },
                    { matra: 3, bol: '—', technique: '' },
                    { matra: 4, bol: 'Dha', technique: 'Taali' },
                    { matra: 5, bol: 'Dha', technique: '' },
                    { matra: 6, bol: 'Ti', technique: '' },
                    { matra: 7, bol: '—', technique: '' }
                ],
                [
                    { matra: 8, bol: 'Ta', technique: 'Khali' },
                    { matra: 9, bol: 'Tin', technique: '' },
                    { matra: 10, bol: '—', technique: '' },
                    { matra: 11, bol: 'Dha', technique: 'Taali' },
                    { matra: 12, bol: 'Dha', technique: '' },
                    { matra: 13, bol: '—', technique: '' },
                    { matra: 14, bol: '—', technique: '' }
                ]
            ],
            description: '3+4+3+4 — Dha Dhin — Dha Dha Ti — / Ta Tin — Dha Dha — —',
            songs: [
                { title: 'Aji Rooth Kar Ab Kahan Jaiyega', url: 'https://www.youtube.com/watch?v=tbVKu36_4ZU' },
                { title: 'Phero Na Nazar Se Najariya', url: 'https://www.youtube.com/watch?v=1_WaSnOnu1Q' }
            ]
        },
        {
            name: 'Deepchandi variación 4 (Thapki pattern)',
            name_en: 'Deepchandi variation 4 (Thapki pattern)',
            rows: [
                [
                    { matra: 1, bol: 'Dhi (thapki)(ghuisa)', technique: 'Taali' },
                    { matra: 2, bol: 'Dhi', technique: '' },
                    { matra: 3, bol: 'Na', technique: '' },
                    { matra: 4, bol: 'Dhi (ghuisa)', technique: 'Taali' },
                    { matra: 5, bol: 'Dhi', technique: '' },
                    { matra: 6, bol: 'Na', technique: '' },
                    { matra: 7, bol: 'Na', technique: '' }
                ],
                [
                    { matra: 8, bol: 'Dha', technique: 'Khali' },
                    { matra: 9, bol: 'Ti (thapki)', technique: '' },
                    { matra: 10, bol: '—', technique: '' },
                    { matra: 11, bol: 'TaTa', technique: 'Taali' },
                    { matra: 12, bol: 'KeTe', technique: '' },
                    { matra: 13, bol: 'TaTa', technique: '' },
                    { matra: 14, bol: 'KeTe', technique: '' }
                ]
            ],
            description: '3+4+3+4 — variación con tutorial en video',
            description_en: '3+4+3+4 — variation with video tutorial',
            tutorials: ['https://www.youtube.com/watch?v=HOZXYb-RjS0']
        },
        {
            name: 'Deepchandi variación 5 (Dha Te Te)',
            name_en: 'Deepchandi variation 5 (Dha Te Te)',
            rows: [
                [
                    { matra: 1,  bol: 'Dha',  technique: 'Taali' },
                    { matra: 2,  bol: 'Te',   technique: '' },
                    { matra: 3,  bol: 'Te',   technique: '' },
                    { matra: 4,  bol: 'Dha',  technique: 'Taali' },
                    { matra: 5,  bol: 'Dha',  technique: '' },
                    { matra: 6,  bol: 'Te',   technique: '' },
                    { matra: 7,  bol: 'Te',   technique: '' }
                ],
                [
                    { matra: 8,  bol: 'Dha',  technique: 'Khali' },
                    { matra: 9,  bol: 'Te',   technique: '' },
                    { matra: 10, bol: 'Te',   technique: '' },
                    { matra: 11, bol: 'NaNa', technique: 'Taali' },
                    { matra: 12, bol: 'KeTe', technique: '' },
                    { matra: 13, bol: 'NaNa', technique: '' },
                    { matra: 14, bol: 'KeTe', technique: '' }
                ]
            ],
            description: '3+4+3+4 — Dha Te Te / Dha Dha Te Te / Dha Te Te / NaNa KeTe NaNa KeTe',
            tutorials: ['https://www.youtube.com/shorts/FIjx_CDM2P4']
        },
        {
            name: 'Laagi Deepchandi/Rupak',
            name_en: 'Laagi Deepchandi/Rupak',
            group: 'laggi',
            rows: [
                [
                    { matra: 1,  bol: 'Dha',          technique: 'Taali' },
                    { matra: 2,  bol: 'Tirekite',     technique: '' },
                    { matra: 3,  bol: 'TaTa',         technique: '' },
                    { matra: 4,  bol: 'Tirekite',     technique: 'Taali' },
                    { matra: 5,  bol: 'Ta',           technique: '' },
                    { matra: 6,  bol: 'Tirekite Dha', technique: '' },
                    { matra: 7,  bol: 'Dha Tirekite', technique: '' }
                ],
                [
                    { matra: 8,  bol: 'Dha',          technique: 'Khali' },
                    { matra: 9,  bol: 'Tirekite',     technique: '' },
                    { matra: 10, bol: 'TaTa',         technique: '' },
                    { matra: 11, bol: 'Tirekite',     technique: 'Taali' },
                    { matra: 12, bol: 'Ta',           technique: '' },
                    { matra: 13, bol: 'Tirekite Dha', technique: '' },
                    { matra: 14, bol: 'Dha Tirekite', technique: '' }
                ]
            ],
            description: 'Laggi de 7 matras (3+2+2, como Rupak) tocada dos veces por ciclo: Dha Tirekite TaTa / Tirekite Ta / Tirekite Dha Dha Tirekite',
            description_en: '7-matra laggi (3+2+2, like Rupak) played twice per cycle: Dha Tirekite TaTa / Tirekite Ta / Tirekite Dha Dha Tirekite'
        },
    ]
};
