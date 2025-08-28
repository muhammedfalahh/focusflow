import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Target, Plus, Trash2, Calendar, Clock, Flag, TrendingUp, Award, CheckCircle2, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { useModal } from '../contexts/ModalContext'
import { formatRelativeDate } from '../lib/utils'
import toast from 'react-hot-toast'

interface Goal {
  id: string
  user_id: string
  title: string
  description?: string
  category: 'productivity' | 'learning' | 'health' | 'creative' | 'personal'
  status: 'active' | 'completed' | 'paused'
  priority: 'low' | 'medium' | 'high'
  target_date?: string
  progress: number
  milestones: string[]
  completed_milestones: string[]
  created_at: string
  updated_at: string
  completed_at?: string
}

const categories = [
  { key: 'productivity', label: 'Productivity', icon: '📈', color: 'purple' },
  { key: 'learning', label: 'Learning', icon: '📚', color: 'blue' },
  { key: 'health', label: 'Health', icon: '💪', color: 'green' },
  { key: 'creative', label: 'Creative', icon: '🎨', color: 'pink' },
  { key: 'personal', label: 'Personal', icon: '🌱', color: 'teal' }
]

export function Goals() {
  const { user } = useAuth()
  const { setModalOpen } = useModal()
  const [goals, setGoals] = useState<Goal[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newGoal, setNewGoal] = useState({
    title: '',
    description: '',
    category: 'productivity' as Goal['category'],
    priority: 'medium' as Goal['priority'],
    target_date: '',
    milestones: [''] as string[]
  })

  useEffect(() => {
    setModalOpen(showCreateForm)
    return () => setModalOpen(false)
  }, [showCreateForm, setModalOpen])
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('active')

  useEffect(() => {
    if (user) {
      loadGoals()
    }
  }, [user])

  const loadGoals = async () => {
    if (!user) return
    
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('goals')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
      
      if (error) {
        console.error('Error loading goals:', error)
        // Create goals table if it doesn't exist
        await createGoalsTable()
        setGoals([])
      } else {
        setGoals(data || [])
      }
    } catch (error) {
      console.error('Error loading goals:', error)
      setGoals([])
    } finally {
      setLoading(false)
    }
  }

  const createGoalsTable = async () => {
    try {
      const { error } = await supabase.rpc('create_goals_table')
      if (!error) {
        console.log('Goals table created successfully')
      }
    } catch (error) {
      console.log('Goals table might already exist')
    }
  }

  const createGoal = async () => {
    if (!newGoal.title.trim() || !user) return
    
    try {
      const goalData = {
        user_id: user.id,
        title: newGoal.title.trim(),
        description: newGoal.description.trim() || null,
        category: newGoal.category,
        priority: newGoal.priority,
        status: 'active' as const,
        target_date: newGoal.target_date || null,
        progress: 0,
        milestones: newGoal.milestones.filter(m => m.trim()).map(m => m.trim()),
        completed_milestones: [] as string[]
      }
      
      const { error } = await supabase
        .from('goals')
        .insert([goalData])
      
      if (error) throw error
      
      toast.success('Goal created successfully!')
      setShowCreateForm(false)
      setNewGoal({
        title: '',
        description: '',
        category: 'productivity',
        priority: 'medium',
        target_date: '',
        milestones: ['']
      })
      loadGoals()
    } catch (error) {
      console.error('Error creating goal:', error)
      toast.error('Failed to create goal')
    }
  }

  const updateGoalProgress = async (goalId: string, newProgress: number) => {
    try {
      const { error } = await supabase
        .from('goals')
        .update({ 
          progress: Math.min(100, Math.max(0, newProgress)),
          status: newProgress >= 100 ? 'completed' : 'active',
          completed_at: newProgress >= 100 ? new Date().toISOString() : null
        })
        .eq('id', goalId)
      
      if (error) throw error
      
      if (newProgress >= 100) {
        toast.success('Goal completed! Congratulations! 🎉')
      }
      
      loadGoals()
    } catch (error) {
      console.error('Error updating goal progress:', error)
      toast.error('Failed to update progress')
    }
  }

  const deleteGoal = async (goalId: string) => {
    if (!confirm('Are you sure you want to delete this goal?')) return
    
    try {
      const { error } = await supabase
        .from('goals')
        .delete()
        .eq('id', goalId)
      
      if (error) throw error
      
      toast.success('Goal deleted')
      loadGoals()
    } catch (error) {
      console.error('Error deleting goal:', error)
      toast.error('Failed to delete goal')
    }
  }

  const addMilestone = () => {
    setNewGoal(prev => ({ ...prev, milestones: [...prev.milestones, ''] }))
  }

  const removeMilestone = (index: number) => {
    setNewGoal(prev => ({ 
      ...prev, 
      milestones: prev.milestones.filter((_, i) => i !== index) 
    }))
  }

  const updateMilestone = (index: number, value: string) => {
    setNewGoal(prev => ({ 
      ...prev, 
      milestones: prev.milestones.map((m, i) => i === index ? value : m) 
    }))
  }

  const getPriorityColor = (priority: Goal['priority']) => {
    switch (priority) {
      case 'high': return 'text-red-600 bg-red-50 border-red-200'
      case 'medium': return 'text-yellow-600 bg-yellow-50 border-yellow-200'
      case 'low': return 'text-green-600 bg-green-50 border-green-200'
      default: return 'text-gray-600 bg-gray-50 border-gray-200'
    }
  }

  const getCategoryColor = (category: Goal['category']) => {
    const cat = categories.find(c => c.key === category)
    switch (cat?.color) {
      case 'purple': return 'bg-purple-100 text-purple-800'
      case 'blue': return 'bg-blue-100 text-blue-800'
      case 'green': return 'bg-green-100 text-green-800'
      case 'pink': return 'bg-pink-100 text-pink-800'
      case 'teal': return 'bg-teal-100 text-teal-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const filteredGoals = goals.filter(goal => {
    if (filter === 'all') return true
    if (filter === 'active') return goal.status === 'active'
    if (filter === 'completed') return goal.status === 'completed'
    return true
  })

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
      <div className="flex items-center justify-between">
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
        >
          <h1 className="text-4xl font-bold text-gray-900 mb-2 flex items-center gap-3">
            <Target className="w-10 h-10 text-purple-500" />
            My Goals
          </h1>
          <p className="text-gray-600">Set and track your long-term objectives</p>
        </motion.div>
        
        <motion.button
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setShowCreateForm(true)}
          className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-500 to-teal-500 text-white font-semibold rounded-xl hover:shadow-lg transition-all duration-200"
        >
          <Plus className="w-5 h-5" />
          Add Goal
        </motion.button>
      </div>

      {/* Filters */}
      <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/20 shadow-lg">
        <div className="flex items-center gap-4">
          {[
            { key: 'active', label: 'Active Goals', count: goals.filter(g => g.status === 'active').length },
            { key: 'completed', label: 'Completed', count: goals.filter(g => g.status === 'completed').length },
            { key: 'all', label: 'All Goals', count: goals.length }
          ].map((item) => (
            <button
              key={item.key}
              onClick={() => setFilter(item.key as typeof filter)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-medium transition-all duration-200 ${
                filter === item.key
                  ? 'bg-gradient-to-r from-purple-500 to-teal-500 text-white shadow-lg'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <span>{item.label}</span>
              <span className={`px-2 py-0.5 text-xs rounded-full ${
                filter === item.key
                  ? 'bg-white/20 text-white'
                  : 'bg-gray-200 text-gray-600'
              }`}>
                {item.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Goals Grid */}
      <div className="space-y-6">
        {filteredGoals.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/80 backdrop-blur-sm rounded-2xl p-12 text-center border border-white/20 shadow-lg"
          >
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Target className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {filter === 'all' ? 'No goals found' : `No ${filter} goals`}
            </h3>
            <p className="text-gray-600 mb-6">
              Create your first goal to start tracking your progress
            </p>
            <button
              onClick={() => setShowCreateForm(true)}
              className="px-6 py-3 bg-gradient-to-r from-purple-500 to-teal-500 text-white font-semibold rounded-xl hover:shadow-lg transition-all duration-200"
            >
              Create Your First Goal
            </button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredGoals.map((goal, index) => (
              <motion.div
                key={goal.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/20 shadow-lg hover:shadow-xl transition-all duration-200"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-lg">
                        {categories.find(c => c.key === goal.category)?.icon || '📌'}
                      </span>
                      <span className={`px-2 py-1 text-xs font-medium rounded-lg ${getCategoryColor(goal.category)}`}>
                        {categories.find(c => c.key === goal.category)?.label}
                      </span>
                    </div>
                    <h3 className="font-bold text-gray-900 mb-2 line-clamp-2">
                      {goal.title}
                    </h3>
                    {goal.description && (
                      <p className="text-gray-600 text-sm mb-4 line-clamp-3">
                        {goal.description}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => deleteGoal(goal.id)}
                    className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Progress Bar */}
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-gray-700">Progress</span>
                    <span className="text-sm text-gray-600">{Math.round(goal.progress)}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${goal.progress}%` }}
                      transition={{ duration: 0.5, delay: index * 0.1 }}
                      className="h-full bg-gradient-to-r from-purple-500 to-teal-500 rounded-full"
                    />
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={goal.progress}
                      onChange={(e) => updateGoalProgress(goal.id, parseInt(e.target.value))}
                      className="flex-1 slider"
                    />
                  </div>
                </div>

                {/* Meta Information */}
                <div className="space-y-2 text-xs text-gray-500">
                  <div className={`flex items-center gap-1 px-2 py-1 rounded-lg border ${getPriorityColor(goal.priority)}`}>
                    <Flag className="w-3 h-3" />
                    <span className="capitalize font-medium">{goal.priority} priority</span>
                  </div>
                  
                  {goal.target_date && (
                    <div className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      <span>Target: {formatRelativeDate(goal.target_date)}</span>
                    </div>
                  )}
                  
                  {goal.status === 'completed' && goal.completed_at && (
                    <div className="flex items-center gap-1 text-green-600">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Completed {formatRelativeDate(goal.completed_at)}</span>
                    </div>
                  )}
                </div>

                {/* Milestones */}
                {goal.milestones.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    <h4 className="text-xs font-medium text-gray-700 mb-2">Milestones</h4>
                    <div className="space-y-1">
                      {goal.milestones.slice(0, 3).map((milestone, idx) => (
                        <div key={idx} className="flex items-center gap-2 text-xs text-gray-600">
                          <div className="w-2 h-2 bg-gray-300 rounded-full" />
                          <span className="line-clamp-1">{milestone}</span>
                        </div>
                      ))}
                      {goal.milestones.length > 3 && (
                        <div className="text-xs text-gray-500">
                          +{goal.milestones.length - 3} more milestones
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Create Goal Modal */}
      {showCreateForm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden"
          >
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-r from-purple-500 to-teal-500 rounded-xl flex items-center justify-center">
                  <Target className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Create New Goal</h2>
                  <p className="text-sm text-gray-600">Set a new objective to work towards</p>
                </div>
              </div>
              <button
                onClick={() => setShowCreateForm(false)}
                className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)] space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Goal Title *
                </label>
                <input
                  type="text"
                  value={newGoal.title}
                  onChange={(e) => setNewGoal(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g., Learn Spanish, Get fit, Write a book..."
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-purple-300"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description
                </label>
                <textarea
                  value={newGoal.description}
                  onChange={(e) => setNewGoal(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Describe what you want to achieve..."
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-purple-300 resize-none"
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Category
                  </label>
                  <select
                    value={newGoal.category}
                    onChange={(e) => setNewGoal(prev => ({ ...prev, category: e.target.value as Goal['category'] }))}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-purple-300"
                  >
                    {categories.map(cat => (
                      <option key={cat.key} value={cat.key}>
                        {cat.icon} {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Priority
                  </label>
                  <select
                    value={newGoal.priority}
                    onChange={(e) => setNewGoal(prev => ({ ...prev, priority: e.target.value as Goal['priority'] }))}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-purple-300"
                  >
                    <option value="low">🟢 Low</option>
                    <option value="medium">🟡 Medium</option>
                    <option value="high">🔴 High</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Target Date (optional)
                </label>
                <input
                  type="date"
                  value={newGoal.target_date}
                  onChange={(e) => setNewGoal(prev => ({ ...prev, target_date: e.target.value }))}
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-purple-300"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Milestones
                </label>
                {newGoal.milestones.map((milestone, index) => (
                  <div key={index} className="flex items-center gap-2 mb-2">
                    <input
                      type="text"
                      value={milestone}
                      onChange={(e) => updateMilestone(index, e.target.value)}
                      placeholder={`Milestone ${index + 1}...`}
                      className="flex-1 px-4 py-2 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-purple-300"
                    />
                    {newGoal.milestones.length > 1 && (
                      <button
                        onClick={() => removeMilestone(index)}
                        className="w-8 h-8 flex items-center justify-center text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  onClick={addMilestone}
                  className="flex items-center gap-2 px-3 py-2 text-purple-600 hover:bg-purple-50 rounded-lg transition-colors text-sm"
                >
                  <Plus className="w-4 h-4" />
                  Add Milestone
                </button>
              </div>
            </div>

            <div className="flex gap-3 p-6 border-t border-gray-100">
              <button
                onClick={() => setShowCreateForm(false)}
                className="flex-1 py-3 px-4 border-2 border-gray-200 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={createGoal}
                disabled={!newGoal.title.trim()}
                className="flex-1 py-3 px-4 bg-gradient-to-r from-purple-500 to-teal-500 text-white font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-lg transition-all duration-200"
              >
                Create Goal
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  )
}