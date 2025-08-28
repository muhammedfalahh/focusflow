import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { CheckCircle, Clock, Flag, Calendar, Brain } from 'lucide-react'
import { Task } from '../lib/supabase'
import { formatDuration, getPriorityColor, formatRelativeDate } from '../lib/utils'
import { AIBreakdownDisplayModal } from './AIBreakdownDisplayModal'

interface TaskCardProps {
  task: Task
  onComplete: () => void
  showProject?: boolean
}

export function TaskCard({ task, onComplete, showProject = false }: TaskCardProps) {
  const [showBreakdown, setShowBreakdown] = useState(false)
  const priorityColorClass = getPriorityColor(task.priority)

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      className="bg-white/70 backdrop-blur-sm border border-white/30 rounded-xl p-4 hover:shadow-md transition-all duration-200 group"
    >
      <div className="flex items-start gap-3">
        {/* Completion Button */}
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={onComplete}
          className="w-6 h-6 rounded-full border-2 border-gray-300 hover:border-green-400 flex items-center justify-center transition-colors group-hover:border-green-400"
        >
          <CheckCircle className="w-4 h-4 text-gray-300 group-hover:text-green-400 transition-colors" />
        </motion.button>
        
        {/* Task Content */}
        <div className="flex-1 min-w-0">
          <h3 className="font-medium text-gray-900 mb-1 line-clamp-2">
            {task.title}
          </h3>
          
          {task.description && (
            <p className="text-gray-600 text-sm mb-2 line-clamp-2">
              {task.description}
            </p>
          )}
          
          {/* Task Meta */}
          <div className="flex items-center gap-3 text-xs text-gray-500">
            {/* Priority */}
            <div className={`flex items-center gap-1 px-2 py-1 rounded-lg border ${priorityColorClass}`}>
              <Flag className="w-3 h-3" />
              <span className="capitalize font-medium">{task.priority}</span>
            </div>
            
            {/* Duration */}
            {task.estimated_duration && (
              <div className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                <span>{formatDuration(task.estimated_duration)}</span>
              </div>
            )}
            
            {/* Due Date */}
            {task.due_date && (
              <div className="flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                <span>{formatRelativeDate(task.due_date)}</span>
              </div>
            )}
          </div>
          
          {/* AI Breakdown Indicator */}
          {task.ai_breakdown && (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={(e) => {
                e.stopPropagation()
                setShowBreakdown(true)
              }}
              className="mt-2 flex items-center gap-2 text-xs text-purple-600 hover:text-purple-700 bg-purple-50 hover:bg-purple-100 px-3 py-2 rounded-lg transition-all duration-200 group"
            >
              <Brain className="w-3 h-3 group-hover:animate-pulse" />
              <span className="font-medium">View AI breakdown</span>
            </motion.button>
          )}
        </div>
      </div>
      
      {/* AI Breakdown Modal */}
      <AIBreakdownDisplayModal
        isOpen={showBreakdown}
        onClose={() => setShowBreakdown(false)}
        task={task}
      />
    </motion.div>
  )
}