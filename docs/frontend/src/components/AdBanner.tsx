import { useLocale } from '../lib/i18n'

export default function AdBanner({ slot }: { slot: 'top' | 'middle' | 'bottom' }) {
  const { t } = useLocale()
  return <aside data-slot={slot} aria-label={t('ad')} className="grid h-11 place-items-center rounded-lg border border-dashed border-line bg-panel/45 px-4 text-center">
    <span className="text-xs font-semibold tracking-[.12em] text-muted uppercase">{t('ad')}</span>
  </aside>
}
