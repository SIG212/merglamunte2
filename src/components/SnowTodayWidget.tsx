import { useEffect, useState } from 'react';

const SNOW_HISTORY_URL = 'https://raw.githubusercontent.com/SIG212/scraper-zapada-anm-homepage/main/public/snow_history.json';
const BAR_COLORS = ['#059669', '#2d9d7c', '#3fa88c', '#52b39c', '#65beac'];

const STATIONS = [
    { key: 'Vârful Omu', alt: 2504, masiv: 'Bucegi' },
    { key: 'Țarcu', alt: 2180, masiv: 'Munții Țarcu' },
    { key: 'Bâlea Lac', alt: 2070, masiv: 'Făgăraș' },
    { key: 'Călimani – Rețițiș', alt: 2022, masiv: 'Călimani' },
    { key: 'Ceahlău – Toaca', alt: 1897, masiv: 'Ceahlău' },
    { key: 'Vlădeasa 1800', alt: 1836, masiv: 'Apuseni' },
    { key: 'Iezer', alt: 1785, masiv: 'Rodnei' },
    { key: 'Lăcăuți', alt: 1776, masiv: 'Vrancea' },
    { key: 'Parâng', alt: 1548, masiv: 'Parâng' },
    { key: 'Sinaia 1500', alt: 1500, masiv: 'Bucegi' },
    { key: 'Cuntu', alt: 1456, masiv: 'Munții Țarcu' },
    { key: 'Păltiniș', alt: 1453, masiv: 'Cindrel' },
    { key: 'Semenic', alt: 1432, masiv: 'Semenic' },
    { key: 'Băișoara', alt: 1360, masiv: 'Muntele Mare' },
    { key: 'Stâna de Vale', alt: 1102, masiv: 'Apuseni' },
    { key: 'Predeal', alt: 1090, masiv: 'Bucegi–Baiului' },
];

type SnowEntry = { date?: string; [station: string]: string | number | null | undefined };
type SnowRow = { key: string; alt?: number; masiv?: string; val: number };

export default function SnowTodayWidget() {
    const [rows, setRows] = useState<SnowRow[]>([]);
    const [dateLabel, setDateLabel] = useState('');
    const [note, setNote] = useState('Se încarcă...');

    useEffect(() => {
        let active = true;
        fetch(SNOW_HISTORY_URL)
            .then(response => {
                if (!response.ok) throw new Error('snow history unavailable');
                return response.json();
            })
            .then((data: SnowEntry[]) => {
                if (!active) return;
                const entry = data.at(-1);
                if (!entry) throw new Error('snow history empty');

                const ranked = Object.entries(entry)
                    .flatMap(([key, value]) => {
                        if (key === 'date' || typeof value !== 'number') return [];
                        const station = STATIONS.find(item => item.key === key);
                        return [{ key, alt: station?.alt, masiv: station?.masiv, val: value }];
                    })
                    .sort((a, b) => b.val - a.val)
                    .slice(0, 5);

                setRows(ranked);
                setDateLabel(entry.date
                    ? new Date(`${entry.date}T12:00:00`).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' })
                    : '');
                setNote(ranked.length > 0 ? 'Sursa: ANM' : 'Date indisponibile momentan.');
            })
            .catch(() => {
                if (active) setNote('Date indisponibile momentan.');
            });

        return () => {
            active = false;
        };
    }, []);

    const maxVal = Math.max(...rows.map(row => row.val), 1);

    return (
        <section className="w-full max-w-2xl bg-white border border-black/[0.07] rounded-[0.875rem] px-6 py-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
            <div className="flex items-start justify-between gap-3 mb-5">
                <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-zinc-400 mb-1">Stratul de zăpadă astăzi</div>
                    <div className="text-[17px] font-extrabold tracking-tight text-alpine-slate">{dateLabel}</div>
                </div>
                <div className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-alpine-emerald">ANM</div>
            </div>
            <div className="flex flex-col gap-3">
                {rows.map((row, index) => {
                    const color = BAR_COLORS[index];
                    return (
                        <div key={row.key} className="flex items-center gap-2.5">
                            <div className="w-36 shrink-0">
                                <div className="truncate text-[13px] font-bold text-alpine-slate">{row.key}</div>
                                {(row.alt || row.masiv) && (
                                    <div className="text-[10px] font-medium text-zinc-400">{[row.alt ? `${row.alt} m` : '', row.masiv].filter(Boolean).join(' · ')}</div>
                                )}
                            </div>
                            <div className="h-[22px] flex-1 overflow-hidden rounded-full bg-zinc-100">
                                <div className="h-full rounded-full transition-all" style={{ width: `${(row.val / maxVal) * 100}%`, background: color }} />
                            </div>
                            <div className="w-12 shrink-0 text-right text-sm font-extrabold" style={{ color }}>{row.val} cm</div>
                        </div>
                    );
                })}
            </div>
            <div className="mt-4 text-[11px] text-zinc-400">{note}</div>
        </section>
    );
}
