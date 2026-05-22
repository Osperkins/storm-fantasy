interface Props {
  title?: string
  description?: string
  onRetry?: () => void
}

export default function ErrorState({
  title = 'Something went wrong',
  description,
  onRetry,
}: Props) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 p-10 text-center">
      <div className="text-4xl">⚠️</div>
      <div>
        <p className="font-bold text-white">{title}</p>
        {description && <p className="mt-1 text-sm text-white/40">{description}</p>}
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="px-4 py-2 rounded-xl bg-cyan/10 text-cyan text-sm hover:bg-cyan/20 transition-all"
        >
          Try again
        </button>
      )}
    </div>
  )
}