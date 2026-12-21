import { Outlet } from 'react-router-dom'

// Latar foto blur untuk halaman About, Login, dan Register.
// Menembus ke bawah header (-mt-16) dan sidebar desktop (md:-ml-64) agar efek kaca keduanya terlihat.
export default function PhotoBackdrop() {
  return (
    <div className="relative isolate -mt-16 min-h-screen pt-16 md:-ml-64 md:pl-64">
      <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
        <img
          src="/images/rektorat.jpg"
          alt=""
          className="h-full w-full scale-110 object-cover blur-sm"
        />
        <div className="absolute inset-0 bg-white/70" />
      </div>
      <Outlet />
    </div>
  )
}