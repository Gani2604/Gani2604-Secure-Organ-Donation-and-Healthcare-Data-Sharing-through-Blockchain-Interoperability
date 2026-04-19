import { Outlet, Link } from 'react-router-dom'
import { Heart } from 'lucide-react'

export function PublicLayout() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-white/95 backdrop-blur-sm sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center space-x-3 group">
            {/* Organ Donation Logo */}
            <div className="relative">
              <img src="/logo.svg" alt="MedLink Logo" className="w-12 h-12 transition-transform group-hover:scale-110" />
            </div>
            <div>
              <span className="text-2xl font-bold text-[#0B1E3D]">MedLink</span>
              <p className="text-xs text-gray-500 -mt-1">Organ Donation Platform</p>
            </div>
          </Link>
          
          <nav className="hidden md:flex items-center space-x-6">
            <Link to="/" className="text-gray-700 hover:text-[#0B1E3D] transition-all font-medium relative group">
              Home
              <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-[#0B1E3D] group-hover:w-full transition-all duration-300"></span>
            </Link>
            <Link to="/stats" className="text-gray-700 hover:text-[#0B1E3D] transition-all font-medium relative group">
              Statistics
              <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-[#0B1E3D] group-hover:w-full transition-all duration-300"></span>
            </Link>
            <Link to="/about" className="text-gray-700 hover:text-[#0B1E3D] transition-all font-medium relative group">
              About
              <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-[#0B1E3D] group-hover:w-full transition-all duration-300"></span>
            </Link>
            <Link 
              to="/connect" 
              className="bg-[#0B1E3D] text-white px-6 py-2.5 rounded-lg hover:bg-blue-600 hover:shadow-lg hover:scale-105 transition-all duration-300 font-medium"
            >
              Connect Wallet
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main>
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-[#0B1E3D] text-white py-12">
        <div className="max-w-6xl mx-auto px-4">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center space-x-3 mb-4">
                <img src="/logo.svg" alt="MedLink Logo" className="w-12 h-12 brightness-0 invert" />
                <span className="text-xl font-bold">MedLink</span>
              </div>
              <p className="text-gray-300 text-sm leading-relaxed">
                Secure organ donation and healthcare data sharing through blockchain technology.
              </p>
            </div>
            
            <div>
              <h3 className="font-semibold mb-4">Platform</h3>
              <ul className="space-y-2 text-sm text-gray-400">
                <li><a href="/about" className="hover:text-white transition-colors">About</a></li>
                <li><a href="/public/stats" className="hover:text-white transition-colors">Statistics</a></li>
                <li><a href="/connect" className="hover:text-white transition-colors">Get Started</a></li>
              </ul>
            </div>
            
            <div>
              <h3 className="font-semibold mb-4">Technology</h3>
              <ul className="space-y-2 text-sm text-gray-400">
                <li>Ethereum Blockchain</li>
                <li>FHIR Standards</li>
                <li>Zero-Knowledge Proofs</li>
                <li>IPFS Storage</li>
              </ul>
            </div>
            
            <div>
              <h3 className="font-semibold mb-4">Contact</h3>
              <ul className="space-y-2 text-sm text-gray-400">
                <li>support@medlink.health</li>
                <li>Discord Community</li>
                <li>GitHub Repository</li>
              </ul>
            </div>
          </div>
          
          <div className="border-t border-gray-800 mt-8 pt-8 text-center text-sm text-gray-400">
            <p>&copy; 2025 MedLink. All rights reserved. Built with ❤️ for better healthcare.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}