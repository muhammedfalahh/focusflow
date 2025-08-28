import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { MessageCircle, User, Zap, BookOpen, Send, Sparkles } from 'lucide-react'
import { supabase, CoachingMessage } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import toast from 'react-hot-toast'

type CoachType = 'calm' | 'energetic' | 'structured'
type MessageType = 'encouragement' | 'check_in' | 'celebration' | 'guidance'

interface CoachProfile {
  type: CoachType
  name: string
  personality: string
  description: string
  icon: React.ReactNode
  color: string
  gradient: string
}

const coachProfiles: CoachProfile[] = [
  {
    type: 'calm',
    name: 'Zen',
    personality: 'Mindful & Supportive',
    description: 'Focuses on gentle guidance, stress reduction, and self-compassion. Perfect for when you need a calming presence.',
    icon: <User className="w-6 h-6" />,
    color: 'text-blue-600',
    gradient: 'from-blue-500 to-indigo-500'
  },
  {
    type: 'energetic',
    name: 'Spark',
    personality: 'Enthusiastic & Motivating',
    description: 'High-energy motivation and celebration-focused approach. Great for building momentum and staying excited.',
    icon: <Zap className="w-6 h-6" />,
    color: 'text-orange-600',
    gradient: 'from-orange-500 to-pink-500'
  },
  {
    type: 'structured',
    name: 'Atlas',
    personality: 'Organized & Strategic',
    description: 'Systematic approach with clear steps and strategic planning. Ideal for complex projects and goal achievement.',
    icon: <BookOpen className="w-6 h-6" />,
    color: 'text-green-600',
    gradient: 'from-green-500 to-teal-500'
  }
]

export function Coach() {
  const { user } = useAuth()
  const [selectedCoach, setSelectedCoach] = useState<CoachType>('calm')
  const [messages, setMessages] = useState<CoachingMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [messageType, setMessageType] = useState<MessageType>('encouragement')

  useEffect(() => {
    if (user) {
      loadUserCoachPreference()
      loadMessages()
    }
  }, [user])

  const loadUserCoachPreference = async () => {
    if (!user) return
    
    try {
      const { data } = await supabase
        .from('profiles')
        .select('coach_preference')
        .eq('user_id', user.id)
        .maybeSingle()
      
      if (data?.coach_preference) {
        setSelectedCoach(data.coach_preference)
      }
    } catch (error) {
      console.error('Error loading coach preference:', error)
    }
  }

  const loadMessages = async () => {
    if (!user) return
    
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('coaching_messages')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10)
      
      if (error) throw error
      
      if (data) {
        setMessages(data)
      }
    } catch (error) {
      console.error('Error loading messages:', error)
      toast.error('Failed to load coaching messages')
    } finally {
      setLoading(false)
    }
  }

  const updateCoachPreference = async (coachType: CoachType) => {
    if (!user) return
    
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ coach_preference: coachType })
        .eq('user_id', user.id)
      
      if (error) throw error
      
      setSelectedCoach(coachType)
      toast.success('Coach preference updated!')
    } catch (error) {
      console.error('Error updating coach preference:', error)
      toast.error('Failed to update coach preference')
    }
  }

  const generateMessage = async () => {
    if (!user || generating) return
    
    setGenerating(true)
    try {
      // Get current time context
      const now = new Date()
      const hour = now.getHours()
      let timeOfDay = 'morning'
      if (hour >= 12 && hour < 17) timeOfDay = 'afternoon'
      else if (hour >= 17) timeOfDay = 'evening'
      
      const { data, error } = await supabase.functions.invoke('coaching-message', {
        body: {
          coachType: selectedCoach,
          messageType: messageType,
          context: {
            timeOfDay: timeOfDay,
            requestType: 'manual'
          }
        }
      })
      
      if (error) throw error
      
      if (data?.data) {
        // Reload messages to show the new one
        await loadMessages()
        toast.success('New coaching message generated!')
      }
    } catch (error) {
      console.error('Error generating message:', error)
      toast.error('Failed to generate coaching message')
    } finally {
      setGenerating(false)
    }
  }

  const formatMessageTime = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffInHours = Math.abs(now.getTime() - date.getTime()) / (1000 * 60 * 60)
    
    if (diffInHours < 1) {
      return 'Just now'
    } else if (diffInHours < 24) {
      return `${Math.floor(diffInHours)}h ago`
    } else {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    }
  }

  const currentCoachProfile = coachProfiles.find(p => p.type === selectedCoach)!

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center"
      >
        <h1 className="text-4xl font-bold text-gray-900 mb-2">Your AI Coach</h1>
        <p className="text-gray-600">Personalized guidance tailored to your ADHD needs</p>
      </motion.div>

      {/* Coach Selection */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/20 shadow-lg"
      >
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Choose Your Coach</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {coachProfiles.map((coach) => (
            <motion.button
              key={coach.type}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => updateCoachPreference(coach.type)}
              className={`p-6 rounded-xl border-2 transition-all duration-200 text-left ${
                selectedCoach === coach.type
                  ? `border-transparent bg-gradient-to-r ${coach.gradient} text-white shadow-lg`
                  : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  selectedCoach === coach.type
                    ? 'bg-white/20 text-white'
                    : 'bg-gray-100 text-gray-600'
                }`}>
                  {coach.icon}
                </div>
                <div>
                  <h3 className={`font-semibold ${
                    selectedCoach === coach.type ? 'text-white' : 'text-gray-900'
                  }`}>
                    {coach.name}
                  </h3>
                  <p className={`text-sm ${
                    selectedCoach === coach.type ? 'text-white/80' : 'text-gray-600'
                  }`}>
                    {coach.personality}
                  </p>
                </div>
              </div>
              <p className={`text-sm leading-relaxed ${
                selectedCoach === coach.type ? 'text-white/90' : 'text-gray-600'
              }`}>
                {coach.description}
              </p>
            </motion.button>
          ))}
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Message Generator */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
          className="lg:col-span-1 bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/20 shadow-lg"
        >
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Get Coaching</h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Message Type
              </label>
              <select
                value={messageType}
                onChange={(e) => setMessageType(e.target.value as MessageType)}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-purple-300 focus:bg-white transition-all duration-200"
              >
                <option value="encouragement">Encouragement</option>
                <option value="check_in">Progress Check-in</option>
                <option value="celebration">Celebration</option>
                <option value="guidance">Strategic Guidance</option>
              </select>
            </div>
            
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={generateMessage}
              disabled={generating}
              className={`w-full py-3 px-4 font-semibold rounded-xl transition-all duration-200 shadow-lg ${
                generating
                  ? 'bg-gray-400 cursor-not-allowed'
                  : `bg-gradient-to-r ${currentCoachProfile.gradient} hover:shadow-xl`
              } text-white`}
            >
              {generating ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Generating...
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2">
                  <Send className="w-4 h-4" />
                  Get Advice
                </div>
              )}
            </motion.button>
          </div>
          
          {/* Current Coach Display */}
          <div className={`mt-6 p-4 rounded-xl bg-gradient-to-r ${currentCoachProfile.gradient} text-white`}>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center">
                {currentCoachProfile.icon}
              </div>
              <div>
                <h4 className="font-semibold">Coach {currentCoachProfile.name}</h4>
                <p className="text-sm text-white/80">{currentCoachProfile.personality}</p>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Message History */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
          className="lg:col-span-2 bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/20 shadow-lg"
        >
          <div className="flex items-center gap-2 mb-6">
            <MessageCircle className="w-5 h-5 text-purple-600" />
            <h3 className="text-lg font-semibold text-gray-900">Recent Messages</h3>
          </div>
          
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="w-6 h-6 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : messages.length === 0 ? (
              <div className="text-center py-12">
                <Sparkles className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500 mb-4">No coaching messages yet</p>
                <p className="text-sm text-gray-400">Generate your first coaching message to get started!</p>
              </div>
            ) : (
              messages.map((message, index) => {
                const coachProfile = coachProfiles.find(p => p.type === message.coach_type)!
                return (
                  <motion.div
                    key={message.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className="flex gap-3 p-4 bg-gradient-to-r from-gray-50 to-white rounded-xl border border-gray-100"
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center bg-gradient-to-r ${coachProfile.gradient} text-white flex-shrink-0`}>
                      {coachProfile.icon}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium text-gray-900">
                          Coach {coachProfile.name}
                        </h4>
                        <span className="text-xs px-2 py-1 bg-gray-200 text-gray-600 rounded-full capitalize">
                          {message.message_type.replace('_', ' ')}
                        </span>
                        <span className="text-xs text-gray-500 ml-auto">
                          {formatMessageTime(message.created_at)}
                        </span>
                      </div>
                      <p className="text-gray-700 leading-relaxed">
                        {message.content}
                      </p>
                    </div>
                  </motion.div>
                )
              })
            )}
          </div>
        </motion.div>
      </div>
    </div>
  )
}