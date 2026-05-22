export default function Loader({ text = 'Loading...' }: { text?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 p-10 text-white/40">
      <div className="w-5 h-5 rounded-full border-2 border-cyan/30 border-t-cyan animate-spin" />
      <span className="text-sm">{text}</span>
    </div>
  )
}