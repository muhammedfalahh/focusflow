import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { 
  Plus, 
  Target, 
  Zap, 
  Calendar,
  Clock,
  CheckCircle,
  TrendingUp,
  MessageCircle,
  Timer as TimerIcon
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { supabase, Task, TaskStreak, Achievement, CoachingMessage } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { formatDuration, getAchievementIcon } from '../lib/utils'
import toast from 'react-hot-toast'
import { TaskBreakdownModal } from './TaskBreakdownModal'
import { TaskCard } from './TaskCard'

export function Dashboard() {
  const { user } = useAuth()
  const [tasks, setTasks] = useState<Task[]>([])
  const [streakData, setStreakData] = useState<TaskStreak | null>(null)
  const [recentAchievements, setRecentAchievements] = useState<Achievement[]>([])
  const [coachingMessage, setCoachingMessage] = useState<CoachingMessage | null>(null)
  const [showTaskBreakdown, setShowTaskBreakdown] = useState(false)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    if (user) {
      loadDashboardData()
      loadCoachingMessage()
    }
  }, [user])

  const loadDashboardData = async () => {
    if (!user) return
    
    try {
      setLoading(true)
      
      // Load today's tasks
      const today = new Date().toISOString().split('T')[0]
      const { data: tasksData } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', user.id)
        .or(`due_date.gte.${today},due_date.is.null`)
        .eq('status', 'todo')
        .order('priority', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(5)
      
      if (tasksData) {
        setTasks(tasksData)
      }
      
      // Load streak data
      const { data: streakData } = await supabase
        .from('task_streaks')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle()
      
      if (streakData) {
        setStreakData(streakData)
      }
      
      // Load recent achievements
      const { data: achievementsData } = await supabase
        .from('achievements')
        .select('*')
        .eq('user_id', user.id)
        .order('unlocked_at', { ascending: false })
        .limit(3)
      
      if (achievementsData) {
        setRecentAchievements(achievementsData)
      }
      
    } catch (error) {
      console.error('Error loading dashboard data:', error)
      toast.error('Failed to load dashboard data')
    } finally {
      setLoading(false)
    }
  }

  const loadCoachingMessage = async () => {
    if (!user) return
    
    try {
      // Get user's coach preference
      const { data: profileData } = await supabase
        .from('profiles')
        .select('coach_preference')
        .eq('user_id', user.id)
        .maybeSingle()
      
      const coachType = profileData?.coach_preference || 'calm'
      
      // Get current hour for context
      const now = new Date()
      const hour = now.getHours()
      let timeOfDay = 'morning'
      if (hour >= 12 && hour < 17) timeOfDay = 'afternoon'
      else if (hour >= 17) timeOfDay = 'evening'
      
      // Generate coaching message
      const { data, error } = await supabase.functions.invoke('coaching-message', {
        body: {
          coachType: coachType,
          messageType: 'encouragement',
          context: {
            timeOfDay: timeOfDay,
            completedToday: tasks.filter(t => t.status === 'completed').length,
            streak: streakData?.current_streak || 0
          }
        }
      })
      
      if (!error && data?.data) {
        const message: CoachingMessage = {
          id: 'dashboard-message',
          user_id: user.id,
          coach_type: coachType,
          message_type: 'encouragement',
          content: data.data.message,
          context: {},
          is_read: false,
          created_at: new Date().toISOString()
        }
        setCoachingMessage(message)
      }
    } catch (error) {
      console.error('Error loading coaching message:', error)
    }
  }

  const completeTask = async (taskId: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('task-completion', {
        body: {
          taskId: taskId
        }
      })
      
      if (error) {
        toast.error('Failed to complete task')
        return
      }
      
      // Update UI
      setTasks(prev => prev.filter(t => t.id !== taskId))
      
      if (data?.data) {
        const { streakData: newStreakData, newAchievements, celebrateStreak } = data.data
        
        if (newStreakData) {
          setStreakData(prev => ({ 
            ...prev, 
            ...newStreakData,
            id: prev?.id || '',
            user_id: user?.id || '',
            streak_milestones: prev?.streak_milestones || [],
            created_at: prev?.created_at || '',
            updated_at: new Date().toISOString()
          }))
        }
        
        if (newAchievements && newAchievements.length > 0) {
          setRecentAchievements(prev => [...newAchievements, ...prev].slice(0, 3))
          newAchievements.forEach((achievement: Achievement) => {
            toast.success(`Achievement unlocked: ${achievement.achievement_name}!`)
          })
        }
        
        if (celebrateStreak) {
          toast.success(`Great! ${newStreakData.currentStreak} day streak!`, {
            icon: '🔥',
            duration: 4000
          })
        } else {
          toast.success('Task completed!', {
            icon: '✅'
          })
        }
      }
    } catch (error) {
      console.error('Error completing task:', error)
      toast.error('Failed to complete task')
    }
  }

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div className="text-center mb-8">
        <motion.h1
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-4xl font-bold text-gray-900 mb-2"
        >
          Welcome back!
        </motion.h1>
        <p className="text-gray-600">Ready to tackle your tasks with focus and clarity?</p>
      </div>

      {/* Coach Message */}
      {coachingMessage && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-gradient-to-r from-purple-500 to-teal-500 rounded-2xl p-6 text-white text-center shadow-lg"
        >
          <MessageCircle className="w-8 h-8 mx-auto mb-3 opacity-80" />
          <p className="text-lg font-medium">{coachingMessage.content}</p>
          <p className="text-sm opacity-80 mt-2 capitalize">Your {coachingMessage.coach_type} Coach</p>
        </motion.div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/20 shadow-lg"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-orange-100 rounded-xl flex items-center justify-center">
              <Zap className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Current Streak</h3>
              <p className="text-2xl font-bold text-orange-600">
                {streakData?.current_streak || 0} days
              </p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/20 shadow-lg"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center">
              <Target className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Total Completed</h3>
              <p className="text-2xl font-bold text-purple-600">
                {streakData?.total_tasks_completed || 0}
              </p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/20 shadow-lg"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-teal-100 rounded-xl flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-teal-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Best Streak</h3>
              <p className="text-2xl font-bold text-teal-600">
                {streakData?.longest_streak || 0} days
              </p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/20 shadow-lg"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Pending Tasks</h3>
              <p className="text-2xl font-bold text-green-600">
                {tasks.length}
              </p>
            </div>
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Today's Tasks */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.5 }}
          className="lg:col-span-2 bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/20 shadow-lg"
        >
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-gray-900">Today's Focus</h2>
            <button
              onClick={() => setShowTaskBreakdown(true)}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-500 to-teal-500 text-white rounded-xl hover:shadow-lg transition-all duration-200"
            >
              <Plus className="w-4 h-4" />
              Add Task
            </button>
          </div>
          
          <div className="space-y-3">
            {tasks.length === 0 ? (
              <div className="text-center py-12">
                <CheckCircle className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500 mb-4">No tasks for today. Great job!</p>
                <button
                  onClick={() => setShowTaskBreakdown(true)}
                  className="text-purple-600 hover:text-purple-700 font-medium"
                >
                  Add your first task
                </button>
              </div>
            ) : (
              tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onComplete={() => completeTask(task.id)}
                />
              ))
            )}
          </div>
        </motion.div>

        {/* Achievements & Quick Actions */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.6 }}
          className="space-y-6"
        >
          {/* Recent Achievements */}
          <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/20 shadow-lg">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Achievements</h3>
            <div className="space-y-3">
              {recentAchievements.length === 0 ? (
                <p className="text-gray-500 text-sm">Complete tasks to unlock achievements!</p>
              ) : (
                recentAchievements.map((achievement) => (
                  <div key={achievement.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                    <div className="text-2xl">
                      {getAchievementIcon(achievement.achievement_type)}
                    </div>
                    <div className="flex-1">
                      <h4 className="font-medium text-gray-900 text-sm">{achievement.achievement_name}</h4>
                      <p className="text-gray-600 text-xs">{achievement.description}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/20 shadow-lg">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => navigate('/focus')}
                className="flex flex-col items-center gap-2 p-4 bg-purple-50 hover:bg-purple-100 rounded-xl transition-colors"
              >
                <TimerIcon className="w-6 h-6 text-purple-600" />
                <span className="text-sm font-medium text-purple-700">Start Focus</span>
              </button>
              
              <button
                onClick={() => navigate('/tasks')}
                className="flex flex-col items-center gap-2 p-4 bg-teal-50 hover:bg-teal-100 rounded-xl transition-colors"
              >
                <Calendar className="w-6 h-6 text-teal-600" />
                <span className="text-sm font-medium text-teal-700">Schedule</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Task Breakdown Modal */}
      {showTaskBreakdown && (
        <TaskBreakdownModal
          isOpen={showTaskBreakdown}
          onClose={() => setShowTaskBreakdown(false)}
          onTaskCreated={loadDashboardData}
        />
      )}
    </div>
  )
}