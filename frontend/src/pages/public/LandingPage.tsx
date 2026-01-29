import { motion } from 'framer-motion'
import { Heart, Shield, Users, ArrowRight, Star, Quote, Zap, Database, Lock, Globe, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'

export function LandingPage() {
  const navigate = useNavigate()

  const handleGetStarted = async () => {
    console.log('[LandingPage] Get Started clicked. Navigating to connect page...')
    // Navigate to the connect page where user will authenticate
    navigate('/connect')
  }

  const features = [
    {
      icon: <Shield className="h-8 w-8 text-medical-blue" />,
      title: "Blockchain Security",
      description: "Immutable, tamper-proof medical records secured by Ethereum blockchain technology with multi-signature validation."
    },
    {
      icon: <Heart className="h-8 w-8 text-medical-red" />,
      title: "Smart Organ Matching",
      description: "AI-powered organ allocation system with real-time compatibility matching and transparent queue management."
    },
    {
      icon: <Lock className="h-8 w-8 text-medical-green" />,
      title: "Zero-Knowledge Privacy",
      description: "Advanced cryptographic proofs enable data verification without exposing sensitive patient information."
    },
    {
      icon: <Globe className="h-8 w-8 text-medical-yellow" />,
      title: "FHIR Interoperability",
      description: "Seamless integration with global healthcare systems through HL7 FHIR R4 standards compliance."
    },
    {
      icon: <Database className="h-8 w-8 text-blue-500" />,
      title: "Decentralized Storage",
      description: "IPFS-based secure file storage with encryption and redundancy for critical medical documents."
    },
    {
      icon: <Zap className="h-8 w-8 text-yellow-500" />,
      title: "Real-time Updates",
      description: "Instant notifications and live tracking of organ availability, matches, and allocation status."
    },
    {
      icon: <Users className="h-8 w-8 text-purple-500" />,
      title: "Multi-Role Access",
      description: "Sophisticated permission system for patients, doctors, administrators, and healthcare institutions."
    },
    {
      icon: <FileText className="h-8 w-8 text-green-500" />,
      title: "Smart Contracts",
      description: "Automated consent management and compliance verification through blockchain smart contracts."
    }
  ]

  const stats = [
    { number: 1250, display: "1,250+", label: "Registered Donors" },
    { number: 89, display: "89", label: "Lives Saved" },
    { number: 45, display: "45", label: "Partner Hospitals" },
    { number: 99.9, display: "99.9%", label: "Uptime" }
  ]

  const testimonials = [
    {
      name: "Dr. Sarah Johnson",
      role: "Chief of Cardiology, Metro Hospital",
      image: "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=100&h=100&fit=crop&crop=face",
      content: "MedLink has revolutionized how we access patient data while maintaining the highest privacy standards. The zero-knowledge proofs ensure patient confidentiality without compromising care quality.",
      rating: 5
    },
    {
      name: "Michael Chen",
      role: "Kidney Recipient",
      image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop&crop=face",
      content: "Thanks to MedLink's transparent organ allocation system, I received my kidney transplant in record time. The platform gave me complete visibility into the process and peace of mind.",
      rating: 5
    },
    {
      name: "Dr. Amanda Rodriguez",
      role: "Transplant Coordinator",
      image: "https://images.unsplash.com/photo-1594824919608-29b96de09c96?w=100&h=100&fit=crop&crop=face",
      content: "The blockchain-based verification system has eliminated fraud in our organ allocation process. MedLink ensures that every donor and recipient is properly verified and matched.",
      rating: 5
    },
    {
      name: "Robert Williams",
      role: "Registered Organ Donor",
      image: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&h=100&fit=crop&crop=face",
      content: "I love how MedLink gives me complete control over my donor information. I can update my preferences anytime and track how my registration is helping save lives.",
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

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTestimonial((prev) => (prev + 1) % testimonials.length)
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white">
      {/* Hero Section */}
      <section className="relative px-4 pt-20 pb-16">
        <div className="max-w-6xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <h1 className="text-5xl md:text-7xl font-bold bg-gradient-to-r from-medical-blue to-medical-green bg-clip-text text-transparent mb-6">
              MedLink
            </h1>
            <p className="text-xl md:text-2xl text-gray-600 mb-8 max-w-3xl mx-auto">
              Secure Organ Donation and Healthcare Data Sharing through Blockchain Interoperability
            </p>
            <p className="text-lg text-gray-500 mb-10 max-w-2xl mx-auto">
              Revolutionizing healthcare with blockchain technology, zero-knowledge proofs, 
              and FHIR interoperability for secure, private medical data management.
            </p>
            <Button 
              onClick={handleGetStarted}
              size="lg"
              className="medical-gradient text-white px-8 py-4 text-lg font-semibold shadow-lg hover:shadow-xl transition-shadow"
            >
              Get Started
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="px-4 py-16 bg-white">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Healthcare Innovation Through Blockchain
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Our platform combines cutting-edge blockchain technology with healthcare standards 
              to create a secure, interoperable ecosystem for medical data.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: index * 0.1 }}
              >
                <Card className="h-full hover:shadow-lg transition-all duration-300 cursor-pointer hover:-translate-y-2">
                  <CardHeader className="text-center">
                    <div className="mx-auto mb-4 p-3 bg-gradient-to-br from-gray-50 to-gray-100 rounded-full w-fit shadow-inner">
                      {feature.icon}
                    </div>
                    <CardTitle className="text-lg font-semibold">{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-gray-600 text-center text-sm leading-relaxed">{feature.description}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="px-4 py-16 bg-gray-50">
        <div className="max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Making a Real Impact
            </h2>
            <p className="text-lg text-gray-600">
              Our platform is already transforming lives and improving healthcare outcomes
            </p>
          </motion.div>

          <div className="grid md:grid-cols-4 gap-8">
            {stats.map((stat, index) => {
              const { count, setIsInView } = useAnimatedCounter(stat.number)
              
              return (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  onViewportEnter={() => setIsInView(true)}
                  transition={{ duration: 0.8, delay: index * 0.1 }}
                  className="text-center"
                >
                  <div className="text-4xl md:text-5xl font-bold text-medical-blue mb-2">
                    {typeof stat.number === 'number' && !stat.display.includes('%') ? 
                      count.toLocaleString() + (stat.display.includes('+') ? '+' : '') :
                      stat.display.includes('%') ? count.toFixed(1) + '%' : stat.display
                    }
                  </div>
                  <div className="text-gray-600 font-medium">{stat.label}</div>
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
                <div className="w-16 h-16 bg-medical-blue text-white rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">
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
      <section className="px-4 py-16 bg-gray-50">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Trusted by Healthcare Professionals
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              See what doctors, patients, and healthcare institutions are saying about MedLink
            </p>
          </motion.div>

          <div className="relative">
            <motion.div
              key={currentTestimonial}
              initial={{ opacity: 0, x: 100 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -100 }}
              transition={{ duration: 0.5 }}
              className="max-w-4xl mx-auto"
            >
              <Card className="p-8 shadow-xl">
                <CardContent className="text-center">
                  <Quote className="h-12 w-12 text-medical-blue mx-auto mb-6 opacity-20" />
                  <p className="text-lg text-gray-700 mb-6 leading-relaxed italic">
                    "{testimonials[currentTestimonial].content}"
                  </p>
                  <div className="flex items-center justify-center mb-4">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="h-5 w-5 text-yellow-400 fill-current" />
                    ))}
                  </div>
                  <div className="flex items-center justify-center">
                    <img 
                      src={testimonials[currentTestimonial].image} 
                      alt={testimonials[currentTestimonial].name}
                      className="w-16 h-16 rounded-full mr-4 object-cover"
                    />
                    <div className="text-left">
                      <h4 className="font-semibold text-gray-900">
                        {testimonials[currentTestimonial].name}
                      </h4>
                      <p className="text-gray-600 text-sm">
                        {testimonials[currentTestimonial].role}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* Testimonial Indicators */}
            <div className="flex justify-center mt-8 space-x-2">
              {testimonials.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentTestimonial(index)}
                  className={`w-3 h-3 rounded-full transition-colors ${
                    index === currentTestimonial ? 'bg-medical-blue' : 'bg-gray-300'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Technology Section */}
      <section className="px-4 py-16 bg-white">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Built on Cutting-Edge Technology
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              MedLink leverages the latest blockchain and healthcare technologies to ensure security, privacy, and interoperability
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.1 }}
              className="text-center"
            >
              <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-6 rounded-full w-24 h-24 mx-auto mb-6 flex items-center justify-center">
                <Database className="h-10 w-10 text-blue-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">Ethereum Blockchain</h3>
              <p className="text-gray-600">Secure, decentralized infrastructure with smart contract automation and immutable record keeping.</p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="text-center"
            >
              <div className="bg-gradient-to-br from-green-50 to-green-100 p-6 rounded-full w-24 h-24 mx-auto mb-6 flex items-center justify-center">
                <Lock className="h-10 w-10 text-green-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">Zero-Knowledge Proofs</h3>
              <p className="text-gray-600">Advanced cryptographic techniques that verify data without revealing sensitive information.</p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.3 }}
              className="text-center"
            >
              <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-6 rounded-full w-24 h-24 mx-auto mb-6 flex items-center justify-center">
                <Globe className="h-10 w-10 text-purple-600" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">FHIR R4 Standard</h3>
              <p className="text-gray-600">Full compliance with HL7 FHIR for seamless integration with healthcare systems worldwide.</p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="px-4 py-16 bg-gradient-to-r from-medical-blue to-medical-green">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              Ready to Transform Healthcare?
            </h2>
            <p className="text-xl text-blue-100 mb-8 max-w-2xl mx-auto">
              Join thousands of patients, doctors, and donors who are already using MedLink 
              to securely manage and share medical data.
            </p>
            <Button 
              onClick={handleGetStarted}
              size="lg"
              variant="secondary"
              className="bg-white text-medical-blue hover:bg-gray-100 px-8 py-4 text-lg font-semibold"
            >
              Get Started Now
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </motion.div>
        </div>
      </section>
    </div>
  )
}