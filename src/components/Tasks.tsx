import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Plus, Filter, Search, Calendar, Clock, Flag } from 'lucide-react'
import { supabase, Task } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { TaskCard } from './TaskCard'
import { TaskBreakdownModal } from './TaskBreakdownModal'
import toast from 'react-hot-toast'

type TaskFilter = 'all' | 'todo' | 'in_progress' | 'completed'
type TaskSort = 'created_at' | 'due_date' | 'priority'

export function Tasks() {
  const { user } = useAuth()
  const [tasks, setTasks] = useState<Task[]>([])
  const [filteredTasks, setFilteredTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [showTaskBreakdown, setShowTaskBreakdown] = useState(false)
  const [filter, setFilter] = useState<TaskFilter>('all')
  const [sortBy, setSortBy] = useState<TaskSort>('created_at')
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    if (user) {
      loadTasks()
    }
  }, [user])

  useEffect(() => {
    filterAndSortTasks()
  }, [tasks, filter, sortBy, searchQuery])

  const loadTasks = async () => {
    if (!user) return
    
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_subtask', false) // Only load main tasks, not subtasks
        .order('created_at', { ascending: false })
      
      if (error) throw error
      
      if (data) {
        setTasks(data)
      }
    } catch (error) {
      console.error('Error loading tasks:', error)
      toast.error('Failed to load tasks')
    } finally {
      setLoading(false)
    }
  }

  const filterAndSortTasks = () => {
    let filtered = tasks
    
    // Apply status filter
    if (filter !== 'all') {
      filtered = filtered.filter(task => task.status === filter)
    }
    
    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(task => 
        task.title.toLowerCase().includes(query) ||
        (task.description && task.description.toLowerCase().includes(query))
      )
    }
    
    // Apply sorting
    filtered = filtered.sort((a, b) => {
      switch (sortBy) {
        case 'due_date':
          if (!a.due_date && !b.due_date) return 0
          if (!a.due_date) return 1
          if (!b.due_date) return -1
          return new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
        
        case 'priority':
          const priorityOrder = { high: 3, medium: 2, low: 1 }
          return priorityOrder[b.priority] - priorityOrder[a.priority]
        
        case 'created_at':
        default:
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      }
    })
    
    setFilteredTasks(filtered)
  }

  const completeTask = async (taskId: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('task-completion', {
        body: { taskId }
      })
      
      if (error) throw error
      
      // Update local state
      setTasks(prev => prev.map(task => 
        task.id === taskId 
          ? { ...task, status: 'completed', completed_at: new Date().toISOString() }
          : task
      ))
      
      if (data?.data?.newAchievements?.length > 0) {
        data.data.newAchievements.forEach((achievement: any) => {
          toast.success(`Achievement unlocked: ${achievement.achievement_name}!`)
        })
      } else {
        toast.success('Task completed!')
      }
    } catch (error) {
      console.error('Error completing task:', error)
      toast.error('Failed to complete task')
    }
  }

  const deleteTask = async (taskId: string) => {
    if (!confirm('Are you sure you want to delete this task?')) return
    
    try {
      const { error } = await supabase
        .from('tasks')
        .delete()
        .eq('id', taskId)
      
      if (error) throw error
      
      setTasks(prev => prev.filter(task => task.id !== taskId))
      toast.success('Task deleted')
    } catch (error) {
      console.error('Error deleting task:', error)
      toast.error('Failed to delete task')
    }
  }

  const getFilterCounts = () => {
    return {
      all: tasks.length,
      todo: tasks.filter(t => t.status === 'todo').length,
      in_progress: tasks.filter(t => t.status === 'in_progress').length,
      completed: tasks.filter(t => t.status === 'completed').length
    }
  }

  const filterCounts = getFilterCounts()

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
          <h1 className="text-4xl font-bold text-gray-900 mb-2">My Tasks</h1>
          <p className="text-gray-600">Organize and manage your tasks efficiently</p>
        </motion.div>
        
        <motion.button
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setShowTaskBreakdown(true)}
          className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-500 to-teal-500 text-white font-semibold rounded-xl hover:shadow-lg transition-all duration-200"
        >
          <Plus className="w-5 h-5" />
          Add Task
        </motion.button>
      </div>

      {/* Filters and Search */}
      <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/20 shadow-lg">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          {/* Status Filters */}
          <div className="flex items-center gap-2 overflow-x-auto">
            {[
              { key: 'all', label: 'All Tasks', count: filterCounts.all },
              { key: 'todo', label: 'To Do', count: filterCounts.todo },
              { key: 'in_progress', label: 'In Progress', count: filterCounts.in_progress },
              { key: 'completed', label: 'Completed', count: filterCounts.completed }
            ].map((item) => (
              <button
                key={item.key}
                onClick={() => setFilter(item.key as TaskFilter)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl font-medium transition-all duration-200 whitespace-nowrap ${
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
          
          <div className="flex items-center gap-3">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search tasks..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-purple-300 focus:bg-white transition-all duration-200"
              />
            </div>
            
            {/* Sort */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as TaskSort)}
              className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-purple-300 focus:bg-white transition-all duration-200"
            >
              <option value="created_at">Sort by Created</option>
              <option value="due_date">Sort by Due Date</option>
              <option value="priority">Sort by Priority</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tasks Grid */}
      <div className="space-y-4">
        {filteredTasks.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/80 backdrop-blur-sm rounded-2xl p-12 text-center border border-white/20 shadow-lg"
          >
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Calendar className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {filter === 'all' ? 'No tasks found' : `No ${filter.replace('_', ' ')} tasks`}
            </h3>
            <p className="text-gray-600 mb-6">
              {searchQuery.trim() 
                ? 'Try adjusting your search terms'
                : 'Create your first task to get started'
              }
            </p>
            {filter === 'all' && !searchQuery.trim() && (
              <button
                onClick={() => setShowTaskBreakdown(true)}
                className="px-6 py-3 bg-gradient-to-r from-purple-500 to-teal-500 text-white font-semibold rounded-xl hover:shadow-lg transition-all duration-200"
              >
                Create Your First Task
              </button>
            )}
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {filteredTasks.map((task, index) => (
              <motion.div
                key={task.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <TaskCard
                  task={task}
                  onComplete={() => completeTask(task.id)}
                  showProject={true}
                />
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Task Breakdown Modal */}
      {showTaskBreakdown && (
        <TaskBreakdownModal
          isOpen={showTaskBreakdown}
          onClose={() => setShowTaskBreakdown(false)}
          onTaskCreated={loadTasks}
        />
      )}
    </div>
  )
}