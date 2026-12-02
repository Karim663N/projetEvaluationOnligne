'use client';

// Tableau de bord du diagnostic de CV : score global, score par dimension, adequation aux metiers,
// parcours d'apprentissage, competences detectees et checklist recruteur.

import React from 'react';
import type { CvInsights as Insights } from '@/lib/cv-local';
import { Icon } from '@/components/ui/Icon';
import { ProgressRing } from '@/components/ui/kit';
import { Meter } from '@/components/ui/charts';
import { DynamicText, useT } from '@/lib/dynamic-text';

const RING_COLOR = { A: '#34d399', B: '#a5b4fc', C: '#fbbf24', D: '#fb7185' } as const;
const meterTone = (s: number) => (s >= 70 ? 'green' : s >= 50 ? 'brand' : s >= 30 ? 'amber' : 'red') as 'green' | 'brand' | 'amber' | 'red';
const ROADMAP_COLS: Record<number, string> = { 2: 'xl:grid-cols-2', 3: 'xl:grid-cols-3', 4: 'xl:grid-cols-4', 5: 'xl:grid-cols-5' };
const DIFFICULTY_BADGE: Record<string, string> = { Débutant: 'eg-badge-green', Intermédiaire: 'eg-badge-amber', Avancé: 'eg-badge-red' };

function CardTitle({ icon, title, aside, tone = 'text-brand-600 bg-brand-50' }: { icon: string; title: string; aside?: React.ReactNode; tone?: string }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h3 className="flex items-center gap-2 text-[15px] font-semibold text-slate-900 dark:text-white">
        <span className={`grid h-7 w-7 place-items-center rounded-lg ${tone}`}><Icon name={icon} className="h-4 w-4" /></span>{title}
      </h3>
      {aside}
    </div>
  );
}

export default function CvInsights({ insights, source }: { insights: Insights; source: 'ai' | 'local' | null }) {
  const t = useT();
  const passed = insights.checklist.filter((c) => c.ok).length;
  const target = insights.roles[0];

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Diagnostic global */}
      <section className="relative overflow-hidden rounded-2xl eg-aurora p-6 text-white sm:p-7">
        <div className="eg-grid-bg absolute inset-0" />
        <div className="relative flex flex-col gap-6 xl:flex-row xl:items-center">
          <ProgressRing value={insights.score / 100} size={132} stroke={11} color={RING_COLOR[insights.grade]}>
            <span className="text-center text-white">
              <span className="block text-4xl font-bold leading-none tabular-nums">{insights.score}</span>
              <span className="mt-1 block text-[11px] font-medium text-slate-300">/ 100</span>
            </span>
          </ProgressRing>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-glow-400">{t('Diagnostic du CV')}</p>
            <h3 className="mt-1.5 text-2xl font-semibold tracking-tight"><DynamicText text={insights.headline} /></h3>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-300"><DynamicText text={insights.summary} /></p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full px-3 py-1 text-ink-950" style={{ background: RING_COLOR[insights.grade] }}>{t('Note')} {insights.grade} · <DynamicText text={insights.gradeLabel} /></span>
              <span className="rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/20">{t('Niveau')} : <DynamicText text={insights.level} /></span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/20">
                <Icon name="sparkles" className="h-3.5 w-3.5" />{source === 'ai' ? t('IA + moteur ExamGuard') : t('Moteur ExamGuard (hors ligne)')}
              </span>
            </div>
          </div>
          <dl className="grid grid-cols-3 gap-3 xl:w-[300px]">
            {[
              [insights.stats.skills, t('compétences')],
              [insights.stats.areas, t('domaines')],
              [`${insights.totalWeeks}`, t('semaines de parcours')],
            ].map(([v, k]) => (
              <div key={String(k)} className="rounded-xl bg-white/[0.07] p-3 text-center ring-1 ring-white/10">
                <dt className="sr-only">{k}</dt>
                <dd className="text-2xl font-bold tabular-nums">{v}</dd>
                <p className="mt-0.5 text-[11px] leading-tight text-slate-300">{k}</p>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        {/* Score detaille */}
        <section className="eg-card p-6">
          <CardTitle icon="chart" title={t('Score détaillé')} />
          <ul className="space-y-4">
            {insights.dimensions.map((d) => (
              <li key={d.key}>
                <div className="mb-1.5 flex items-baseline justify-between gap-3">
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-200">{t(d.label)}</span>
                  <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">{d.score}</span>
                </div>
                <Meter value={d.score / 100} tone={meterTone(d.score)} />
                <p className="mt-1 text-xs text-slate-500"><DynamicText text={d.hint} /></p>
              </li>
            ))}
          </ul>
        </section>

        {/* Metiers compatibles */}
        <section className="eg-card p-6">
          <CardTitle icon="target" title={t('Métiers compatibles')} tone="text-violet-600 bg-violet-50" />
          <div className="space-y-3">
            {insights.roles.map((r, i) => (
              <article key={r.role} className={`rounded-xl p-4 ring-1 ${i === 0 ? 'bg-brand-50/60 ring-brand-200 dark:bg-brand-950/20 dark:ring-brand-800' : 'ring-slate-200 dark:ring-slate-700'}`}>
                <div className="flex items-center gap-3">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${i === 0 ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}><Icon name={r.icon} className="h-[18px] w-[18px]" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 truncate text-sm font-semibold text-slate-900 dark:text-white">
                      <DynamicText text={r.role} />
                      {i === 0 && <span className="eg-badge eg-badge-brand">{t('Meilleur choix')}</span>}
                    </p>
                    <div className="mt-1.5"><Meter value={r.match / 100} tone={meterTone(r.match)} /></div>
                  </div>
                  <span className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">{r.match}<span className="text-xs font-semibold text-slate-400">%</span></span>
                </div>
                {(r.have.length > 0 || r.missing.length > 0) && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {r.have.slice(0, 4).map((h) => <span key={h} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-100"><Icon name="check" className="h-3 w-3" strokeWidth={2.6} /><DynamicText text={h} /></span>)}
                    {r.missing.map((m) => <span key={m} className="rounded-full border border-dashed border-slate-300 px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:border-slate-600"><DynamicText text={m} /></span>)}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      </div>

      {/* Parcours d'apprentissage */}
      <section className="eg-card p-6">
        <CardTitle icon="flag" title={t('Parcours d’apprentissage personnalisé')} tone="text-amber-600 bg-amber-50"
          aside={<span className="eg-badge eg-badge-slate"><Icon name="clock" className="h-3.5 w-3.5" />≈ {insights.totalWeeks} {t('semaines')}</span>} />
        {target && <p className="-mt-2 mb-5 text-sm text-slate-500">{t('Étapes ordonnées pour atteindre le profil')} <span className="font-semibold text-slate-700 dark:text-slate-200"><DynamicText text={target.role} /></span>.</p>}
        <ol className={`relative grid gap-4 ${ROADMAP_COLS[insights.roadmap.length] ?? 'xl:grid-cols-5'}`}>
          <span aria-hidden className="absolute left-[19px] top-5 hidden h-0.5 w-[calc(100%-40px)] bg-gradient-to-r from-brand-300 via-violet-300 to-amber-300 xl:block" />
          {insights.roadmap.map((s, i) => (
            <li key={s.title} className="relative flex gap-3 xl:flex-col">
              <span className="relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-violet-500 text-sm font-bold text-white shadow-lg shadow-brand-500/30 ring-4 ring-white dark:ring-gray-900">{i + 1}</span>
              <div className="min-w-0 flex-1 rounded-xl bg-slate-50 p-3.5 ring-1 ring-slate-200/70 dark:bg-slate-800/50 dark:ring-slate-700">
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="group inline-flex items-start gap-1 text-sm font-semibold text-slate-900 hover:text-brand-700 dark:text-white">
                  <DynamicText text={s.title} /><Icon name="external" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-brand-600" />
                </a>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400"><DynamicText text={s.why} /></p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <span className={`eg-badge ${DIFFICULTY_BADGE[s.difficulty] || 'eg-badge-slate'}`}><DynamicText text={s.difficulty} /></span>
                  <span className="eg-badge eg-badge-slate"><DynamicText text={s.duration} /></span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        {/* Competences detectees */}
        <section className="eg-card p-6">
          <CardTitle icon="zap" title={t('Compétences détectées')} tone="text-cyan-600 bg-cyan-50" />
          {insights.skillGroups.length === 0 ? (
            <p className="text-sm text-slate-500">{t('Aucune compétence identifiée : ajoutez une section « Compétences » à votre CV.')}</p>
          ) : (
            <div className="space-y-3.5">
              {insights.skillGroups.map((g) => (
                <div key={g.area}>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400"><DynamicText text={g.area} /></p>
                  <div className="flex flex-wrap gap-1.5">
                    {g.skills.map((s) => <span key={s} className="eg-badge eg-badge-brand py-1"><DynamicText text={s} /></span>)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Checklist recruteur */}
        <section className="eg-card p-6">
          <CardTitle icon="check" title={t('Checklist recruteur')} tone="text-emerald-600 bg-emerald-50"
            aside={<span className={`eg-badge ${passed >= 8 ? 'eg-badge-green' : passed >= 5 ? 'eg-badge-amber' : 'eg-badge-red'}`}>{passed} / {insights.checklist.length}</span>} />
          <ul className="grid gap-2 sm:grid-cols-2">
            {insights.checklist.map((c) => (
              <li key={c.label} className={`rounded-xl p-3 text-sm ${c.ok ? 'bg-emerald-50/60 dark:bg-emerald-950/20' : 'bg-amber-50/70 dark:bg-amber-950/20'}`}>
                <p className={`flex items-center gap-2 font-medium ${c.ok ? 'text-emerald-800 dark:text-emerald-300' : 'text-amber-900 dark:text-amber-300'}`}>
                  <Icon name={c.ok ? 'check' : 'alert'} className={`h-4 w-4 shrink-0 ${c.ok ? 'text-emerald-500' : 'text-amber-500'}`} strokeWidth={2.4} />{t(c.label)}
                </p>
                {!c.ok && <p className="mt-1 ps-6 text-xs text-amber-800/80 dark:text-amber-300/80"><DynamicText text={c.tip} /></p>}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="eg-card p-6">
          <CardTitle icon="trending" title={t('Forces')} tone="text-emerald-600 bg-emerald-50" />
          <ul className="space-y-2.5">
            {insights.strengths.map((s) => <li key={s} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300"><Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" strokeWidth={2.4} /><DynamicText text={s} /></li>)}
          </ul>
        </section>
        <section className="eg-card p-6">
          <CardTitle icon="target" title={t('Priorités d’amélioration')} tone="text-amber-600 bg-amber-50" />
          <ol className="space-y-2.5">
            {insights.improvements.map((s, i) => <li key={s} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300"><span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-amber-100 text-[11px] font-bold text-amber-700">{i + 1}</span><DynamicText text={s} /></li>)}
          </ol>
        </section>
      </div>
    </div>
  );
}
