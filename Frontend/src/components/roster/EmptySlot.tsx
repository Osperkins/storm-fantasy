interface Props {
  role: string
}

export default function EmptySlot({
  role,
}: Props) {
  return (
    <div className="rounded-2xl border border-dashed border-white/10 bg-white/5 p-4 h-[110px] flex flex-col justify-center items-center text-center">
      
      <div className="text-3xl text-white/20">
        +
      </div>

      <div className="mt-2 text-sm text-white/40">
        Add {role}
      </div>
    </div>
  )
}