import { motion } from 'framer-motion'
import { Heart, Shield, Database, Globe, Mail, Phone, MapPin, Github, Linkedin, ExternalLink } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useState } from 'react'

export function AboutPage() {
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    subject: '',
    message: ''
  })

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    // Handle contact form submission
    console.log('Contact form submitted:', contactForm)
    alert('Thank you for your message! We\'ll get back to you soon.')
    setContactForm({ name: '', email: '', subject: '', message: '' })
  }

  const team = [
    {
      name: "Devulapelli Ganesh",
      role: "B.Tech Student",
      image: "/ganesh-avatar.png",
      bio: "Computer Science & Engineering undergraduate working on blockchain-based healthcare solutions.",
      linkedin: ""
    },
    {
      name: "Duddala Reva Sree",
      role: "B.Tech Student",
      image: "/revasree-avatar.png",
      bio: "Computer Science & Engineering undergraduate specializing in healthcare technology and blockchain development.",
      linkedin: ""
    }
  ]

  const timeline = [
    {
      year: "2021",
      title: "Foundation",
      description: "MedLink founded with vision to revolutionize healthcare through blockchain technology"
    },
    {
      year: "2022", 
      title: "MVP Launch",
      description: "Released minimum viable product with basic organ donor registration and EHR management"
    },
    {
      year: "2023",
      title: "Zero-Knowledge Integration",
      description: "Implemented advanced privacy features using zero-knowledge proofs for secure data sharing"
    },
    {
      year: "2024",
      title: "Global Expansion",
      description: "Partnered with 150+ hospitals worldwide and saved over 89 lives through our platform"
    }
  ]

  const partnerships = [
    {
      name: "Mayo Clinic",
      logo: "https://images.unsplash.com/photo-1551884170-09fb70a3a2ed?w=200&h=100&fit=crop",
      type: "Medical Partner"
    },
    {
      name: "Johns Hopkins",
      logo: "https://images.unsplash.com/photo-1559757175-3f9e43a0b0e7?w=200&h=100&fit=crop", 
      type: "Research Partner"
    },
    {
      name: "Ethereum Foundation",
      logo: "https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=200&h=100&fit=crop",
      type: "Technology Partner"
    },
    {
      name: "HL7 International",
      logo: "https://images.unsplash.com/photo-1560472354-b33ff0c44a43?w=200&h=100&fit=crop",
      type: "Standards Partner"
    }
  ]

  const techStack = [
    {
      category: "Blockchain",
      technologies: [
        { name: "Ethereum", description: "Primary blockchain for smart contracts and immutable records" },
        { name: "Solidity", description: "Smart contract development and automated compliance" },
        { name: "Web3.js", description: "Blockchain interaction and wallet integration" },
        { name: "IPFS", description: "Decentralized file storage for medical documents" }
      ]
    },
    {
      category: "Privacy & Security", 
      technologies: [
        { name: "Zero-Knowledge Proofs", description: "Privacy-preserving verification without data exposure" },
        { name: "AES-256 Encryption", description: "Military-grade encryption for sensitive data" }
      ]
    },
    {
      category: "Healthcare Standards",
      technologies: [
        { name: "HL7 FHIR R4", description: "Healthcare interoperability and data exchange" }
      ]
    },
    {
      category: "Frontend & Backend",
      technologies: [
        { name: "React 18", description: "Modern user interface with TypeScript" },
        { name: "Node.js", description: "Scalable backend API development" }
      ]
    }
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Section */}
      <section className="bg-[#0B1E3D] text-white py-20 px-4">
        <div className="max-w-6xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <h1 className="text-5xl md:text-6xl font-bold mb-6">About MedLink</h1>
            <p className="text-xl md:text-2xl mb-8 max-w-4xl mx-auto leading-relaxed">
              We're pioneering the future of healthcare through blockchain innovation, 
              creating a world where medical data is secure, accessible, and life-saving.
            </p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mt-12">
              <div>
                <div className="text-4xl font-bold">2</div>
                <div className="text-blue-100">Partner Hospitals</div>
              </div>
              <div>
                <div className="text-4xl font-bold">10+</div>
                <div className="text-blue-100">Lives Saved</div>
              </div>
              <div>
                <div className="text-4xl font-bold">25+</div>
                <div className="text-blue-100">Registered Donors</div>
              </div>
              <div>
                <div className="text-4xl font-bold">24/7</div>
                <div className="text-blue-100">Emergency Support</div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="py-16 px-4">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="grid md:grid-cols-2 gap-12 items-center"
          >
            <div>
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-6">Our Mission</h2>
              <p className="text-lg text-gray-700 mb-6 leading-relaxed">
                To democratize healthcare access and save lives by creating the world's most secure, 
                transparent, and efficient platform for organ donation and medical data sharing.
              </p>
              <p className="text-lg text-gray-700 leading-relaxed">
                We believe that blockchain technology can eliminate barriers in healthcare, 
                ensuring that critical medical information reaches the right people at the right time, 
                while maintaining the highest standards of privacy and security.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Card className="text-center p-6">
                <Heart className="h-12 w-12 text-red-500 mx-auto mb-4" />
                <h3 className="font-semibold text-gray-900 mb-2">Life-Saving</h3>
                <p className="text-sm text-gray-600">Every feature designed to save and improve lives</p>
              </Card>
              <Card className="text-center p-6">
                <Shield className="h-12 w-12 text-blue-500 mx-auto mb-4" />
                <h3 className="font-semibold text-gray-900 mb-2">Privacy First</h3>
                <p className="text-sm text-gray-600">Advanced cryptography protects patient data</p>
              </Card>
              <Card className="text-center p-6">
                <Globe className="h-12 w-12 text-blue-500 mx-auto mb-4" />
                <h3 className="font-semibold text-gray-900 mb-2">Global Impact</h3>
                <p className="text-sm text-gray-600">Connecting healthcare systems worldwide</p>
              </Card>
              <Card className="text-center p-6">
                <Database className="h-12 w-12 text-purple-500 mx-auto mb-4" />
                <h3 className="font-semibold text-gray-900 mb-2">Interoperable</h3>
                <p className="text-sm text-gray-600">Seamless integration with existing systems</p>
              </Card>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Technology Stack */}
      <section className="py-16 px-4 bg-white">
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
            <p className="text-lg text-gray-600 max-w-3xl mx-auto">
              Our platform leverages the most advanced technologies in blockchain, 
              healthcare standards, and modern web development
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-8">
            {techStack.map((category, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: index * 0.1 }}
              >
                <Card>
                  <CardHeader>
                    <CardTitle className="text-xl">{category.category}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {category.technologies.map((tech, techIndex) => (
                        <div key={techIndex} className="flex items-start space-x-3">
                          <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                          <div>
                            <h4 className="font-medium text-gray-900">{tech.name}</h4>
                            <p className="text-sm text-gray-600">{tech.description}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section className="py-16 px-4 bg-gray-50">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Meet Our Team</h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              World-class experts in healthcare, blockchain technology, and medical research
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-8 max-w-3xl mx-auto">
            {team.map((member, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: index * 0.1 }}
              >
                <Card className="text-center hover:shadow-lg transition-shadow">
                  <CardContent className="p-6">
                    <img 
                      src={member.image} 
                      alt={member.role}
                      className="w-32 h-32 rounded-full mx-auto mb-4 object-cover border-4 border-gray-200"
                    />
                    <h3 className="text-xl font-semibold text-gray-900 mb-1">{member.name}</h3>
                    <p className="text-blue-600 font-medium mb-3">{member.role}</p>
                    <p className="text-sm text-gray-600 mb-4">{member.bio}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Get in Touch</h2>
            <p className="text-lg text-gray-600">Ready to transform healthcare? Let's connect.</p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-12">
            <div>
              <h3 className="text-2xl font-semibold text-gray-900 mb-6">Contact Information</h3>
              <div className="space-y-4">
                <div className="flex items-center space-x-4">
                  <Mail className="h-6 w-6 text-blue-500" />
                  <span className="text-gray-700">contact@medlink.health</span>
                </div>
                <div className="flex items-center space-x-4">
                  <Phone className="h-6 w-6 text-blue-500" />
                  <span className="text-gray-700">+91 (040) 123-4567</span>
                </div>
                <div className="flex items-center space-x-4">
                  <MapPin className="h-6 w-6 text-blue-500" />
                  <span className="text-gray-700">Hyderabad, Telangana, India</span>
                </div>
              </div>

              <div className="mt-8">
                <h4 className="text-lg font-semibold text-gray-900 mb-4">Follow Us</h4>
                <div className="flex space-x-4">
                  <a href="#" className="text-blue-600 hover:text-blue-800">
                    <Linkedin className="h-6 w-6" />
                  </a>
                  <a href="#" className="text-gray-600 hover:text-gray-800">
                    <Github className="h-6 w-6" />
                  </a>
                  <a href="#" className="text-blue-500 hover:text-blue-700">
                    <ExternalLink className="h-6 w-6" />
                  </a>
                </div>
              </div>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Send us a Message</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleContactSubmit} className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <Input
                      placeholder="Your Name"
                      value={contactForm.name}
                      onChange={(e) => setContactForm({...contactForm, name: e.target.value})}
                      required
                    />
                    <Input
                      type="email"
                      placeholder="Your Email"
                      value={contactForm.email}
                      onChange={(e) => setContactForm({...contactForm, email: e.target.value})}
                      required
                    />
                  </div>
                  <Input
                    placeholder="Subject"
                    value={contactForm.subject}
                    onChange={(e) => setContactForm({...contactForm, subject: e.target.value})}
                    required
                  />
                  <Textarea
                    placeholder="Your Message"
                    rows={5}
                    value={contactForm.message}
                    onChange={(e) => setContactForm({...contactForm, message: e.target.value})}
                    required
                  />
                  <Button type="submit" className="w-full bg-[#0B1E3D] hover:bg-blue-600 text-white">
                    Send Message
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </div>
  )
}