export default function Banner() {
  return (
    <div className="pt-6 px-2 pb-2 rounded-lg w-full">
      <div className="relative overflow-hidden rounded-lg w-full h-32 sm:h-48 md:h-64">
        <img
          src="/images/rektorat.jpg"
          alt="Gedung Rektorat ITS"
          className="absolute inset-0 h-full w-full object-cover"
        />
        {}
        <div className="absolute inset-0 bg-linear-to-t from-blue-950/70 via-blue-900/40 to-blue-800/30" />
        <p className="relative flex h-full items-center justify-center text-2xl md:text-4xl font-bold text-white drop-shadow-md">
          ITSSaja
        </p>
      </div>
    </div>
  )
}