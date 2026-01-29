import { motion } from 'framer-motion'
import { Heart, Activity, TrendingUp, MapPin, Clock, Award, Shield } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useState, useEffect } from 'react'

export function PublicStats() {
  const [currentStoryIndex, setCurrentStoryIndex] = useState(0)
  const [realTimeData, setRealTimeData] = useState({
    donors: 1250,
    livesSaved: 89,
    activeRequests: 45,
    successRate: 94.2,
    avgWaitTime: 12.5,
    totalHospitals: 156,
    onlineNow: 2847,
    todayMatches: 7
  })

  // Simulate real-time updates
  useEffect(() => {
    const interval = setInterval(() => {
      setRealTimeData(prev => ({
        ...prev,
        onlineNow: prev.onlineNow + Math.floor(Math.random() * 10 - 5),
        todayMatches: prev.todayMatches + (Math.random() > 0.8 ? 1 : 0)
      }))
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  const keyStats = [
    {
      title: "Registered Donors",
      value: realTimeData.donors.toLocaleString(),
      change: "+12% this month",
      icon: <Heart className="h-8 w-8 text-red-500" />,
      color: "text-red-600",
      bgColor: "bg-red-50"
    },
    {
      title: "Lives Saved",
      value: realTimeData.livesSaved,
      change: "+3 this week",
      icon: <Award className="h-8 w-8 text-green-500" />,
      color: "text-green-600",
      bgColor: "bg-green-50"
    },
    {
      title: "Active Requests",
      value: realTimeData.activeRequests,
      change: "-2 today",
      icon: <Activity className="h-8 w-8 text-blue-500" />,
      color: "text-blue-600",
      bgColor: "bg-blue-50"
    },
    {
      title: "Success Rate",
      value: `${realTimeData.successRate}%`,
      change: "+0.5% vs last month",
      icon: <TrendingUp className="h-8 w-8 text-purple-500" />,
      color: "text-purple-600",
      bgColor: "bg-purple-50"
    }
  ]

  const organAvailability = [
    { organ: "Kidney", available: 28, waiting: 145, compatibility: 85 },
    { organ: "Heart", available: 8, waiting: 67, compatibility: 72 },
    { organ: "Liver", available: 15, waiting: 89, compatibility: 78 },
    { organ: "Lung", available: 12, waiting: 52, compatibility: 69 },
    { organ: "Cornea", available: 45, waiting: 23, compatibility: 95 },
    { organ: "Pancreas", available: 6, waiting: 34, compatibility: 65 }
  ]

  const successStories = [
    {
      title: "Sarah's Second Chance",
      story: "After 18 months on the waiting list, Sarah received a kidney through MedLink's efficient matching system. Now she's back to her favorite hobby - mountain hiking.",
      image: "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=200&h=150&fit=crop",
      outcome: "Kidney Transplant Success"
    },
    {
      title: "Michael's New Heart",
      story: "MedLink's real-time matching connected Michael with a compatible heart donor in just 6 hours. The blockchain verification ensured complete transparency.",
      image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=150&fit=crop",
      outcome: "Heart Transplant Success"
    },
    {
      title: "Emma's Gift of Sight",
      story: "Thanks to MedLink's donor network, Emma received corneal transplants that restored her vision. She can now pursue her dream of becoming a graphic designer.",
      image: "https://images.unsplash.com/photo-1494790108755-2616c94a3c1e?w=200&h=150&fit=crop",
      outcome: "Corneal Transplant Success"
    }
  ]

  const regionData = [
    { region: "North America", donors: 425, recipients: 318, hospitals: 45 },
    { region: "Europe", donors: 387, recipients: 295, hospitals: 52 },
    { region: "Asia Pacific", donors: 298, recipients: 187, hospitals: 38 },
    { region: "Latin America", donors: 140, recipients: 89, hospitals: 21 }
  ]

  useEffect(() => {
    const storyInterval = setInterval(() => {
      setCurrentStoryIndex((prev) => (prev + 1) % successStories.length)
    }, 8000)
    return () => clearInterval(storyInterval)
  }, [successStories.length])

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-8"
      >
        <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
          MedLink Public Statistics
        </h1>
        <p className="text-xl text-gray-600 max-w-3xl mx-auto">
          Real-time insights into our global organ donation network and healthcare impact
        </p>
        <div className="flex items-center justify-center mt-4 space-x-2">
          <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse"></div>
          <span className="text-sm text-gray-500">Live Data • {realTimeData.onlineNow} users online</span>
        </div>
      </motion.div>

      {/* Key Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {keyStats.map((stat, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card className="hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-500">{stat.title}</p>
                    <p className={`text-3xl font-bold ${stat.color} mt-1`}>
                      {stat.value}
                    </p>
                    <p className="text-xs text-gray-500 mt-2">{stat.change}</p>
                  </div>
                  <div className={`${stat.bgColor} p-3 rounded-full`}>
                    {stat.icon}
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Organ Availability Dashboard */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="mb-8"
      >
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Organ Availability & Matching</CardTitle>
            <p className="text-gray-600">Current inventory and compatibility rates</p>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {organAvailability.map((organ, index) => (
                <div key={index} className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-semibold text-lg mb-2">{organ.organ}</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Available:</span>
                      <span className="font-medium text-green-600">{organ.available}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Waiting:</span>
                      <span className="font-medium text-orange-600">{organ.waiting}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Compatibility:</span>
                      <div className="flex items-center">
                        <div className="w-16 h-2 bg-gray-200 rounded-full mr-2">
                          <div 
                            className="h-2 bg-blue-500 rounded-full" 
                            style={{ width: `${organ.compatibility}%` }}
                          ></div>
                        </div>
                        <span className="text-sm font-medium">{organ.compatibility}%</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        {/* Global Distribution Map */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.6 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <MapPin className="h-5 w-5 mr-2" />
                Global Network
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {regionData.map((region, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <h4 className="font-medium">{region.region}</h4>
                      <p className="text-sm text-gray-600">{region.hospitals} partner hospitals</p>
                    </div>
                    <div className="text-right">
                      <div className="text-sm">
                        <span className="text-green-600 font-medium">{region.donors}</span> donors
                      </div>
                      <div className="text-sm">
                        <span className="text-blue-600 font-medium">{region.recipients}</span> recipients
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Real-time Activity */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.8 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Activity className="h-5 w-5 mr-2" />
                Real-time Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                  <div className="flex items-center">
                    <div className="w-3 h-3 bg-green-500 rounded-full mr-3"></div>
                    <span className="font-medium">Today's Matches</span>
                  </div>
                  <span className="text-2xl font-bold text-green-600">{realTimeData.todayMatches}</span>
                </div>
                
                <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                  <div className="flex items-center">
                    <Clock className="h-4 w-4 text-blue-500 mr-3" />
                    <span className="font-medium">Avg. Wait Time</span>
                  </div>
                  <span className="text-lg font-bold text-blue-600">{realTimeData.avgWaitTime} days</span>
                </div>
                
                <div className="flex items-center justify-between p-3 bg-purple-50 rounded-lg">
                  <div className="flex items-center">
                    <Shield className="h-4 w-4 text-purple-500 mr-3" />
                    <span className="font-medium">Platform Uptime</span>
                  </div>
                  <span className="text-lg font-bold text-purple-600">99.97%</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Success Stories Carousel */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.0 }}
      >
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Success Stories</CardTitle>
            <p className="text-gray-600">Real lives transformed through MedLink</p>
          </CardHeader>
          <CardContent>
            <div className="relative overflow-hidden">
              <motion.div
                key={currentStoryIndex}
                initial={{ opacity: 0, x: 100 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -100 }}
                transition={{ duration: 0.5 }}
                className="flex items-center space-x-6 p-6 bg-gradient-to-r from-blue-50 to-green-50 rounded-lg"
              >
                <img 
                  src={successStories[currentStoryIndex].image}
                  alt="Success Story"
                  className="w-32 h-24 object-cover rounded-lg flex-shrink-0"
                />
                <div className="flex-1">
                  <h3 className="text-xl font-semibold mb-2">
                    {successStories[currentStoryIndex].title}
                  </h3>
                  <p className="text-gray-700 mb-3">
                    {successStories[currentStoryIndex].story}
                  </p>
                  <span className="inline-block px-3 py-1 bg-green-100 text-green-800 text-sm font-medium rounded-full">
                    {successStories[currentStoryIndex].outcome}
                  </span>
                </div>
              </motion.div>
              
              <div className="flex justify-center mt-4 space-x-2">
                {successStories.map((_, index) => (
                  <button
                    key={index}
                    onClick={() => setCurrentStoryIndex(index)}
                    className={`w-2 h-2 rounded-full transition-colors ${
                      index === currentStoryIndex ? 'bg-blue-500' : 'bg-gray-300'
                    }`}
                  />
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}