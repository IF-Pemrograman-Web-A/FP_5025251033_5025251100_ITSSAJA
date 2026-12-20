export default function AboutPage() {
  return (
    <div className="p-3 md:p-5">
      <div className="max-w-4xl rounded-lg bg-white/85 p-6 shadow-md backdrop-blur-sm space-y-3">
        <h1 className="text-2xl md:text-4xl font-bold text-blue-800">About</h1>
        <p className="text-gray-700">
          ITSSaja is an e-commerce platform built by ITS students to solve the everyday buying and selling needs of ITS students. Founded by Jeremee (TC'25) and Yudith (TC'25), ITSSaja was created to accommodate the trading needs of the ITS academic community (civitas akademika). Instead of relying on scattered chat groups or fragmented social media posts, we provide a centralized, campus-focused marketplace that makes buying and selling simpler, safer, and more convenient for everyone at ITS.
        </p>
        <p></p>
        <p className="text-gray-700">
          Whether you are looking for pre-loved textbooks, dorm essentials, electronics, or offering products and services from student-run businesses, ITSSaja connects buyers and sellers directly within our campus community—turning everyday campus transactions into a seamless experience. 
        </p>
        <div className="pt-2 space-y-1">
      <h2 className="text-lg md:text-xl font-bold text-blue-800">Our Mission</h2>
      <p className="text-gray-700">
        To empower the ITS academic community with a single, trusted platform that simplifies peer-to-peer transactions and supports student entrepreneurship.
      </p>
    </div>

    <div className="pt-2 space-y-1">
      <h2 className="text-lg md:text-xl font-bold text-blue-800">Built By Students, For Students</h2>
      <ul className="list-disc list-inside text-gray-700 space-y-1">
        <li>
          <span className="font-semibold">Jeremee (TC'25)</span> – Co-Founder
        </li>
        <li>
          <span className="font-semibold">Yudith (TC'25)</span> – Co-Founder
        </li>
      </ul>
    </div>
      </div>
    </div>
  )
}