import { useT } from '../../i18n'

interface Props {
  search: string
  setSearch: (v: string) => void
  role: string
  setRole: (v: string) => void
  sort: string
  setSort: (v: string) => void
}

export default function PlayerFilters({ search, setSearch, role, setRole, sort, setSort }: Props) {
  const { t } = useT()

  return (
    <div className="flex flex-col sm:flex-row gap-3 p-4 border-b border-white/5 bg-black/20">

      {/* Search */}
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t('players_search_placeholder')}
        className="flex-1 h-10 rounded-2xl border border-white/10 bg-white/5 px-4 text-sm text-white placeholder-white/30 outline-none focus:border-cyan/40 transition-all"
      />

      {/* Role filter */}
      <select
        value={role}
        onChange={(e) => setRole(e.target.value)}
        className="h-10 rounded-2xl border border-white/10 bg-[#111] px-3 text-sm text-white outline-none"
      >
        <option value="All">{t('role_all')}</option>
        <option value="Carry">Carry</option>
        <option value="Mid">Mid</option>
        <option value="Offlane">Offlane</option>
        <option value="Support">Support</option>
      </select>

      {/* Sort */}
      <select
        value={sort}
        onChange={(e) => setSort(e.target.value)}
        className="h-10 rounded-2xl border border-white/10 bg-[#111] px-3 text-sm text-white outline-none"
      >
        <option value="mmr">{t('sort_mmr_high')}</option>
        <option value="mmr_asc">{t('sort_mmr_low')}</option>
        <option value="points">{t('sort_pts')}</option>
        <option value="name">{t('sort_alpha')}</option>
        <option value="team">{t('sort_team')}</option>
      </select>
    </div>
  )
}
