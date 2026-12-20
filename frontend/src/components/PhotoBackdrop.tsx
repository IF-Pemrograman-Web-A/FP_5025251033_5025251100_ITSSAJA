import { Outlet } from 'react-router-dom'

export default function PhotoBackdrop() {
  return (
    <div className="relative isolate -mt-16 min-h-screen pt-16 md:-ml-64 md:pl-64">
      <div aria-hidden="true" className="fixed inset-0 -z-10 overflow-hidden">
        <img src="/images/rektorat.jpg" alt="" className="h-full w-full scale-110 object-cover blur-sm" />
        <div className="absolute inset-0 bg-white/50" />
      </div>
      <Outlet />
    </div>
  )
}