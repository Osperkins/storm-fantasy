interface Props {
  search: string
  setSearch: (v: string) => void
  role: string
  setRole: (v: string) => void
  sort: string
  setSort: (v: string) => void
}

export default function PlayerFilters({ search, setSearch, role, setRole, sort, setSort }: Props) {
  return (
    <div className="flex flex-col sm:flex-row gap-3 p-4 border-b border-white/5 bg-black/20">

      {/* Search */}
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Поиск игроков или команд..."
        className="flex-1 h-10 rounded-2xl border border-white/10 bg-white/5 px-4 text-sm text-white placeholder-white/30 outline-none focus:border-cyan/40 transition-all"
      />

      {/* Role filter */}
      <select
        value={role}
        onChange={(e) => setRole(e.target.value)}
        className="h-10 rounded-2xl border border-white/10 bg-[#111] px-3 text-sm text-white outline-none"
      >
        <option value="All">Все роли</option>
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
        <option value="mmr">MMR: высокий → низкий</option>
        <option value="mmr_asc">MMR: низкий → высокий</option>
        <option value="points">Очки: больше → меньше</option>
        <option value="name">По алфавиту</option>
        <option value="team">По команде</option>
      </select>
    </div>
  )
}