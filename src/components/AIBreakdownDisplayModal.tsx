import React, { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Brain, Clock, CheckCircle, AlertCircle, Lightbulb, Zap, CheckSquare } from 'lucide-react'
import { Task } from '../lib/supabase'
import { formatDuration } from '../lib/utils'
import { useModal } from '../contexts/ModalContext'

interface AIBreakdownDisplayModalProps {
  isOpen: boolean
  onClose: () => void
  task: Task | null
}

interface SubTask {
  title: string
  description: string
  estimatedDuration: number
  materials: string[]
  focusTip?: string
}

interface AIBreakdown {
  originalTask: string
  summary: string
  totalEstimatedTime: string
  subtasks: SubTask[]
  motivationalNote: string
}

export function AIBreakdownDisplayModal({ isOpen, onClose, task }: AIBreakdownDisplayModalProps) {
  const { setModalOpen } = useModal()

  useEffect(() => {
    setModalOpen(isOpen)
    return () => setModalOpen(false)
  }, [isOpen, setModalOpen])

  if (!isOpen || !task || !task.ai_breakdown) return null

  const breakdown = task.ai_breakdown as AIBreakdown

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 30 }}
          transition={{ duration: 0.4, ease: [0.34, 1.56, 0.64, 1] }}
          className="bg-white/90 backdrop-blur-2xl rounded-3xl shadow-2xl w-full max-w-lg md:max-w-2xl lg:max-w-4xl flex flex-col overflow-hidden border border-white/40 m-auto max-h-[95vh] md:max-h-[90vh]"
        >
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.4 }}
            className="flex items-center justify-between p-6 border-b border-white/20 bg-gradient-to-r from-purple-50/70 to-teal-50/70 backdrop-blur-sm flex-shrink-0"
          >
            <div className="flex items-center gap-4">
              <motion.div
                whileHover={{ rotate: 5, scale: 1.05 }}
                className="w-12 h-12 bg-gradient-to-r from-purple-500 to-teal-500 rounded-2xl flex items-center justify-center shadow-lg backdrop-blur-sm"
              >
                <Brain className="w-6 h-6 text-white" />
              </motion.div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">AI Task Breakdown</h2>
                <p className="text-sm text-gray-600 line-clamp-1 max-w-md">{task.title}</p>
              </div>
            </div>
            <motion.button
              whileHover={{ scale: 1.1, rotate: 90 }}
              whileTap={{ scale: 0.9 }}
              onClick={onClose}
              className="w-10 h-10 flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-white/50 rounded-xl transition-all backdrop-blur-sm"
            >
              <X className="w-5 h-5" />
            </motion.button>
          </motion.div>

          <div className="flex-1 p-6 overflow-y-auto space-y-6">
            {/* Task Overview */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.4 }}
              className="bg-gradient-to-r from-purple-50/70 to-teal-50/70 backdrop-blur-sm rounded-2xl p-6 border border-white/20"
            >
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-gradient-to-r from-purple-500 to-teal-500 rounded-xl flex items-center justify-center flex-shrink-0 backdrop-blur-sm">
                  <Zap className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-gray-900 mb-3 text-lg">Task Overview</h3>
                  <p className="text-gray-700 mb-4 leading-relaxed">{breakdown.summary}</p>
                  <div className="flex items-center gap-6 text-sm">
                    <div className="flex items-center gap-2 text-purple-700 bg-white/70 backdrop-blur-sm px-3 py-2 rounded-xl">
                      <Clock className="w-4 h-4" />
                      <span className="font-medium">
                        {formatDuration(parseInt(breakdown.totalEstimatedTime) || 0)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-teal-700 bg-white/70 backdrop-blur-sm px-3 py-2 rounded-xl">
                      <CheckCircle className="w-4 h-4" />
                      <span className="font-medium">
                        {breakdown.subtasks.length} steps
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
            
            {/* Subtasks */}
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                <CheckSquare className="w-5 h-5 text-purple-500" />
                Breakdown Steps
              </h3>
              
              <div className="space-y-4">
                {breakdown.subtasks.map((subtask, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 + (index * 0.1), duration: 0.4 }}
                    whileHover={{ scale: 1.01, x: 4 }}
                    className="bg-white/80 backdrop-blur-sm border border-white/30 rounded-2xl p-5 transition-all duration-300 hover:border-purple-200/50 hover:shadow-lg"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-8 h-8 bg-gradient-to-r from-purple-400 to-teal-400 rounded-xl flex items-center justify-center flex-shrink-0 text-white font-bold text-sm backdrop-blur-sm">
                        {index + 1}
                      </div>
                      
                      <div className="flex-1">
                        <h4 className="font-bold text-gray-900 mb-2 text-lg">{subtask.title}</h4>
                        <p className="text-gray-700 mb-4 leading-relaxed">{subtask.description}</p>
                        
                        <div className="flex items-center gap-4 text-xs text-gray-600 mb-3 flex-wrap">
                          <div className="flex items-center gap-1 bg-white/70 backdrop-blur-sm px-2 py-1 rounded-lg">
                            <Clock className="w-3 h-3" />
                            <span className="font-medium">{formatDuration(subtask.estimatedDuration)}</span>
                          </div>
                          
                          {subtask.materials.length > 0 && (
                            <div className="flex items-center gap-1 bg-orange-50/70 backdrop-blur-sm px-2 py-1 rounded-lg text-orange-700">
                              <AlertCircle className="w-3 h-3" />
                              <span className="font-medium">{subtask.materials.join(', ')}</span>
                            </div>
                          )}
                          
                          {subtask.focusTip && (
                            <div className="flex items-center gap-1 bg-yellow-50/70 backdrop-blur-sm px-2 py-1 rounded-lg text-yellow-700">
                              <Lightbulb className="w-3 h-3" />
                              <span className="font-medium">Focus tip included</span>
                            </div>
                          )}
                        </div>
                        
                        {subtask.focusTip && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            className="bg-gradient-to-r from-yellow-50/70 to-orange-50/70 backdrop-blur-sm border border-yellow-200/50 rounded-xl p-3"
                          >
                            <p className="text-sm text-yellow-800 flex items-start gap-2">
                              <Lightbulb className="w-4 h-4 flex-shrink-0 mt-0.5 text-yellow-600" />
                              <span>{subtask.focusTip}</span>
                            </p>
                          </motion.div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
            
            {/* Motivational Note */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, duration: 0.4 }}
              className="bg-gradient-to-r from-orange-50/70 to-pink-50/70 backdrop-blur-sm rounded-2xl p-6 border border-white/20"
            >
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-gradient-to-r from-orange-400 to-pink-400 rounded-xl flex items-center justify-center flex-shrink-0 backdrop-blur-sm">
                  <Zap className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 mb-2 text-lg">Motivation Boost</h3>
                  <p className="text-gray-700 leading-relaxed">{breakdown.motivationalNote}</p>
                </div>
              </div>
            </motion.div>
          </div>
          
          {/* Footer */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.4 }}
            className="px-6 py-4 border-t border-white/20 bg-white/50 backdrop-blur-sm"
          >
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onClose}
              className="w-full py-3 px-4 bg-gradient-to-r from-purple-500 to-teal-500 text-white font-semibold rounded-xl hover:shadow-lg transition-all duration-300 backdrop-blur-sm"
            >
              Got it, let's focus!
            </motion.button>
          </motion.div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  )
}