import { motion } from 'framer-motion'
import { Heart, Shield, Users, ArrowRight, Star, Quote, Zap, Database, Lock, Globe, FileText, Phone, Mail, MapPin, Clock, Award, CheckCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'

type PublicDashboardStats = {
  overview: {
    totalUsers: number
    totalUsersGrowth?: number
    verifiedDonors: number
    verifiedDonorsGrowth?: number
    completedAllocations: number
    completedAllocationsGrowth?: number
    ehrRecords: number
    ehrRecordsGrowth?: number
    blockchainTransactions: number
  }
}

export function LandingPage() {
  const navigate = useNavigate()

  const [publicStats, setPublicStats] = useState<PublicDashboardStats | null>(null)

  const handleGetStarted = async () => {
    console.log('[LandingPage] Get Started clicked. Navigating to connect page...')
    // Navigate to the connect page where user will authenticate
    navigate('/connect')
  }

  const features = [
    {
      icon: <Shield className="h-12 w-12 text-white" />,
      title: "Blockchain Security",
      description: "Immutable, tamper-proof medical records secured by Ethereum blockchain technology."
    },
    {
      icon: <Heart className="h-12 w-12 text-white" />,
      title: "Smart Organ Matching",
      description: "AI-powered organ allocation system with real-time compatibility matching."
    },
    {
      icon: <Lock className="h-12 w-12 text-white" />,
      title: "Zero-Knowledge Privacy",
      description: "Advanced cryptographic proofs enable data verification without exposing sensitive information."
    },
    {
      icon: <Globe className="h-12 w-12 text-white" />,
      title: "FHIR Interoperability",
      description: "Seamless integration with global healthcare systems through HL7 FHIR R4 standards."
    }
  ]

  useEffect(() => {
    const loadPublicStats = async () => {
      try {
        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000'
        const response = await fetch(`${baseUrl}/api/public/dashboard/stats`)
        if (!response.ok) return

        const payload = await response.json()
        if (payload?.success && payload?.data?.overview) {
          setPublicStats(payload.data)
        }
      } catch {
        // Keep fallback values if fetch fails
      }
    }

    loadPublicStats()
  }, [])

  const overview = publicStats?.overview

  const stats = [
    { number: overview?.totalUsers ?? 0, display: String(overview?.totalUsers ?? 0), label: 'Total Users', icon: <Users className="h-8 w-8" /> },
    { number: overview?.verifiedDonors ?? 0, display: String(overview?.verifiedDonors ?? 0), label: 'Verified Donors', icon: <Heart className="h-8 w-8" /> },
    { number: overview?.completedAllocations ?? 0, display: String(overview?.completedAllocations ?? 0), label: 'Completed Allocations', icon: <Award className="h-8 w-8" /> },
    { number: overview?.ehrRecords ?? 0, display: String(overview?.ehrRecords ?? 0), label: 'EHR Records', icon: <FileText className="h-8 w-8" /> },
    { number: overview?.blockchainTransactions ?? 0, display: String(overview?.blockchainTransactions ?? 0), label: 'Blockchain Transactions', icon: <CheckCircle className="h-8 w-8" /> }
  ]

  const services = [
    {
      title: "Organ Donation",
      description: "Register as an organ donor and save lives through our secure blockchain-based platform.",
      image: "https://images.unsplash.com/photo-1615461065929-4f8ffed6ca40?w=600&h=400&fit=crop"
    },
    {
      title: "Medical Records",
      description: "Secure, encrypted storage of your medical records with full control and privacy protection.",
      image: "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=600&h=400&fit=crop"
    },
    {
      title: "Organ Matching",
      description: "Advanced AI algorithms ensure optimal organ-patient matching for better transplant outcomes.",
      image: "https://images.unsplash.com/photo-1579154204601-01588f351e67?w=600&h=400&fit=crop"
    }
  ]

  const testimonials = [
    {
      name: "Dr. Sarah Johnson",
      role: "Chief of Cardiology",
      image: "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=150&h=150&fit=crop&crop=face",
      content: "MedLink has revolutionized how we access patient data while maintaining the highest privacy standards.",
      rating: 5
    },
    {
      name: "Michael Chen",
      role: "Kidney Recipient",
      image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face",
      content: "Thanks to MedLink's transparent system, I received my transplant in record time with complete visibility.",
      rating: 5
    },
    {
      name: "Dr. Amanda Rodriguez",
      role: "Transplant Coordinator",
      image: "https://images.unsplash.com/photo-1594824919608-29b96de09c96?w=150&h=150&fit=crop&crop=face",
      content: "The blockchain-based verification has eliminated fraud and ensures proper matching every time.",
      rating: 5
    }
  ]

  // Animated counter hook
  const useAnimatedCounter = (end: number, duration: number = 2000) => {
    const [count, setCount] = useState(0)
    const [isInView, setIsInView] = useState(false)

    useEffect(() => {
      if (!isInView) return

      let startTime: number
      let animationFrame: number

      const animate = (currentTime: number) => {
        if (!startTime) startTime = currentTime
        const progress = Math.min((currentTime - startTime) / duration, 1)
        
        setCount(Math.floor(progress * end))
        
        if (progress < 1) {
          animationFrame = requestAnimationFrame(animate)
        }
      }

      animationFrame = requestAnimationFrame(animate)
      
      return () => {
        if (animationFrame) {
          cancelAnimationFrame(animationFrame)
        }
      }
    }, [end, duration, isInView])

    return { count, setIsInView }
  }

  const [currentTestimonial, setCurrentTestimonial] = useState(0)
  const [currentHeroImage, setCurrentHeroImage] = useState(0)

  // Hero images - AI-generated organ donation themed images
  const heroImages = [
    "/hero-heart.jpg",        // Hands holding heart - organ donation
    "/hero-hospitals.jpg",    // Hospital A & B interoperability
    "/hero-system.jpg",       // Complete system overview with organ network
    "/hero-blockchain.jpg",   // Blockchain security with encrypted data
    "/hero-rbac.jpg",        // Doctor/Admin role-based access
    "/hero-awareness.jpg"     // Heart connected to people - awareness
  ]

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTestimonial((prev) => (prev + 1) % testimonials.length)
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentHeroImage((prev) => (prev + 1) % heroImages.length)
    }, 4000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="min-h-screen bg-white">
      {/* Hero Section - Medical Template Style */}
      <section className="relative bg-[#0B1E3D] text-white overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1E3D] to-[#1a3a5c] opacity-90"></div>
        
        <div className="container mx-auto px-4 py-12 md:py-24 relative z-10">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            {/* Left Content */}
            <motion.div
              initial={{ opacity: 0, x: -50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8 }}
            >
              <div className="mb-4">
                <span className="inline-block px-4 py-2 bg-white/10 backdrop-blur-sm rounded-full text-sm font-semibold">
                  🏥 Blockchain-Powered Healthcare
                </span>
              </div>
              <h1 className="text-5xl md:text-6xl font-bold mb-6 leading-tight">
                Secure Organ Donation<br />
                <span className="text-blue-400">& Healthcare Data Sharing</span>
              </h1>
              <p className="text-xl text-gray-300 mb-8 leading-relaxed">
                Revolutionary blockchain platform for secure organ allocation, 
                medical record management, and healthcare data sharing using Zero-Knowledge Proofs for complete privacy.
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <Button 
                  onClick={handleGetStarted}
                  size="lg"
                  className="bg-blue-500 hover:bg-blue-600 text-white px-10 py-6 text-lg font-semibold hover:scale-105 hover:shadow-xl transition-all duration-300"
                >
                  Get Started
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
                <Button 
                  size="lg"
                  className="border-2 border-white bg-transparent text-white hover:bg-white hover:text-[#0B1E3D] px-10 py-6 text-lg font-semibold hover:scale-105 hover:shadow-xl transition-all duration-300"
                  onClick={() => document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' })}
                >
                  Learn More
                </Button>
              </div>
              
              {/* Quick Info */}
              <div className="grid grid-cols-3 gap-6 mt-12">
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-400">{(overview?.totalUsers ?? 0).toLocaleString()}</div>
                  <div className="text-sm text-gray-400 mt-1">Total Users</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-400">{(overview?.verifiedDonors ?? 0).toLocaleString()}</div>
                  <div className="text-sm text-gray-400 mt-1">Verified Donors</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-400">{(overview?.ehrRecords ?? 0).toLocaleString()}</div>
                  <div className="text-sm text-gray-400 mt-1">EHR Records</div>
                </div>
              </div>
            </motion.div>

            {/* Right Image with Carousel */}
            <motion.div
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="relative"
            >
              <div className="relative rounded-2xl overflow-hidden shadow-2xl h-[500px]">
                {heroImages.map((image, index) => (
                  <motion.img
                    key={index}
                    src={image}
                    alt={`Organ donation ${index + 1}`}
                    className="absolute inset-0 w-full h-full object-cover"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: currentHeroImage === index ? 1 : 0 }}
                    transition={{ duration: 1 }}
                  />
                ))}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B1E3D]/60 to-transparent"></div>
                
                {/* Image Indicators */}
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex gap-2">
                  {heroImages.map((_, index) => (
                    <button
                      key={index}
                      onClick={() => setCurrentHeroImage(index)}
                      className={`w-2 h-2 rounded-full transition-all ${
                        currentHeroImage === index ? 'bg-white w-8' : 'bg-white/50'
                      }`}
                    />
                  ))}
                </div>
              </div>
              
              {/* 24/7 Floating Card */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{
                  opacity: 1,
                  y: [0, -10, 0],
                  boxShadow: [
                    '0 8px 32px 0 rgba(31, 38, 135, 0.15)',
                    '0 16px 32px 0 rgba(31, 38, 135, 0.25)',
                    '0 8px 32px 0 rgba(31, 38, 135, 0.15)'
                  ]
                }}
                transition={{
                  delay: 1,
                  duration: 2,
                  repeat: Infinity,
                  repeatType: 'loop',
                  ease: 'easeInOut'
                }}
                className="absolute -bottom-6 -left-6 bg-white text-gray-900 p-6 rounded-xl shadow-2xl"
              >
                <div className="flex items-center gap-4">
                  <div className="bg-[#0B1E3D] text-white p-3 rounded-lg">
                    <img src="/logo-white.svg" alt="MedLink" className="h-8 w-8" />
                  </div>
                  <div>
                    <div className="text-2xl font-bold animate-pulse">24/7</div>
                    <div className="text-sm text-gray-600">Emergency Support</div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* About / Services Section with Images */}
      <section id="about" className="py-20 bg-gray-50">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold text-[#0B1E3D] mb-4">
              Our Services
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Comprehensive healthcare solutions powered by blockchain technology
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8">
            {services.map((service, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: index * 0.2 }}
              >
                <Card className="overflow-hidden hover:shadow-2xl transition-all duration-300 border-none">
                  <div className="relative h-64 overflow-hidden">
                    <img 
                      src={service.image} 
                      alt={service.title}
                      className="w-full h-full object-cover transition-transform duration-300 hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B1E3D] to-transparent opacity-60"></div>
                  </div>
                  <CardContent className="p-6">
                    <h3 className="text-2xl font-bold text-[#0B1E3D] mb-3">{service.title}</h3>
                    <p className="text-gray-600 leading-relaxed">{service.description}</p>
                    <Button 
                      variant="link" 
                      className="mt-4 text-blue-500 p-0 hover:text-blue-700"
                      onClick={() => navigate('/connect')}
                    >
                      Learn More <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 bg-white">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold text-[#0B1E3D] mb-4">
              Why Choose MedLink?
            </h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              Advanced blockchain technology meets healthcare excellence
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                className="text-center"
              >
                <div className="bg-[#0B1E3D] text-white p-6 rounded-2xl mb-4 inline-block hover:bg-blue-600 transition-colors duration-300">
                  {feature.icon}
                </div>
                <h3 className="text-xl font-bold text-[#0B1E3D] mb-3">{feature.title}</h3>
                <p className="text-gray-600 leading-relaxed">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-20 bg-[#0B1E3D] text-white">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8">
            {stats.map((stat, index) => {
              const { count, setIsInView } = useAnimatedCounter(stat.number)
              
              return (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  onViewportEnter={() => setIsInView(true)}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="text-center"
                >
                  <div className="flex flex-col items-center">
                    <div className="mb-4 text-blue-400">
                      {stat.icon}
                    </div>
                    <div className="text-5xl font-bold text-white mb-2">
                      {typeof stat.number === 'number' && !stat.display.includes('%') ? 
                        count.toLocaleString() + (stat.display.includes('+') ? '+' : '') :
                        stat.display.includes('%') ? count.toFixed(1) + '%' : stat.display
                      }
                    </div>
                    <div className="text-gray-300 font-medium">{stat.label}</div>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="px-4 py-16 bg-white">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              How MedLink Works
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Three simple steps to secure, blockchain-powered healthcare
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                step: "01",
                title: "Connect Your Wallet",
                description: "Securely connect your MetaMask wallet to access the platform with blockchain-based authentication."
              },
              {
                step: "02", 
                title: "Manage Your Data",
                description: "Upload medical records, register as a donor, or request organs with full privacy and security controls."
              },
              {
                step: "03",
                title: "Share Securely",
                description: "Grant consent-based access to healthcare providers while maintaining complete control over your data."
              }
            ].map((item, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: index * 0.2 }}
                className="text-center"
              >
                <div className="w-16 h-16 bg-[#0B1E3D] text-white rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">
                  {item.step}
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-3">{item.title}</h3>
                <p className="text-gray-600">{item.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-20 bg-white">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-12"
          >
            <h2 className="text-4xl md:text-5xl font-bold text-[#0B1E3D] mb-4">
              What Our Users Say
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Trusted by healthcare professionals and patients worldwide
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {testimonials.map((testimonial, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: index * 0.2 }}
              >
                <Card className="p-6 hover:shadow-xl transition-all duration-300 h-full">
                  <CardContent className="p-0">
                    <div className="flex items-center mb-4">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className="h-4 w-4 text-yellow-400 fill-current" />
                      ))}
                    </div>
                    <p className="text-gray-600 mb-6 italic leading-relaxed">
                      "{testimonial.content}"
                    </p>
                    <div className="flex items-center gap-4">
                      <img 
                        src={testimonial.image} 
                        alt={testimonial.name}
                        className="w-14 h-14 rounded-full object-cover"
                      />
                      <div>
                        <h4 className="font-bold text-[#0B1E3D]">{testimonial.name}</h4>
                        <p className="text-sm text-gray-500">{testimonial.role}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-r from-[#0B1E3D] to-[#1a3a5c] text-white">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center max-w-3xl mx-auto"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-6">
              Ready to Transform Healthcare?
            </h2>
            <p className="text-xl text-gray-300 mb-10">
              Join thousands of patients, doctors, and donors who trust MedLink 
              for secure medical data management and organ allocation.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button 
                onClick={handleGetStarted}
                size="lg"
                className="bg-blue-500 hover:bg-blue-600 text-white px-10 py-6 text-lg font-semibold hover:scale-105 hover:shadow-xl transition-all duration-300"
              >
                Get Started Now
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
              <Button 
                size="lg"
                className="bg-white text-[#0B1E3D] hover:bg-gray-100 hover:scale-105 hover:shadow-xl px-10 py-6 text-lg font-semibold transition-all duration-300"
                onClick={() => window.location.href = 'mailto:support@medlink.com'}
              >
                Contact Us
              </Button>
            </div>
          </motion.div>
        </div>
      </section>
      </div>
  );
}