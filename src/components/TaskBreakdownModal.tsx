import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Brain, Clock, CheckCircle, AlertCircle, Lightbulb, Timer, Zap } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { useModal } from '../contexts/ModalContext'
import { formatDuration } from '../lib/utils'
import toast from 'react-hot-toast'

interface TaskBreakdownModalProps {
  isOpen: boolean
  onClose: () => void
  onTaskCreated: () => void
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

interface TimeEstimation {
  originalTask: string
  estimatedDuration: number
  reasoning: string
  focusNote: string
}

type AIMode = 'full' | 'estimation'

export function TaskBreakdownModal({ isOpen, onClose, onTaskCreated }: TaskBreakdownModalProps) {
  const { user } = useAuth()
  const { setModalOpen } = useModal()
  const [taskInput, setTaskInput] = useState('')
  const [context, setContext] = useState('')
  const [loading, setLoading] = useState(false)
  const [aiMode, setAiMode] = useState<AIMode>('full')
  const [breakdown, setBreakdown] = useState<AIBreakdown | null>(null)
  const [timeEstimation, setTimeEstimation] = useState<TimeEstimation | null>(null)
  const [creatingTasks, setCreatingTasks] = useState(false)
  const [selectedSubtasks, setSelectedSubtasks] = useState<Set<number>>(new Set())

  useEffect(() => {
    setModalOpen(isOpen)
    return () => setModalOpen(false)
  }, [isOpen, setModalOpen])

  const generateAIResponse = async () => {
    if (!taskInput.trim() || !user) return
    
    setLoading(true)
    try {
      if (aiMode === 'full') {
        // Generate full breakdown
        const { data, error } = await supabase.functions.invoke('ai-task-breakdown', {
          body: {
            taskInput: taskInput.trim(),
            context: context.trim() || undefined
          }
        })
        
        if (error) {
          toast.error('Failed to generate task breakdown')
          return
        }
        
        if (data?.data) {
          setBreakdown(data.data)
          setTimeEstimation(null)
          // Select all subtasks by default
          setSelectedSubtasks(new Set(data.data.subtasks.map((_: any, index: number) => index)))
          toast.success('Task breakdown generated successfully!')
        }
      } else {
        // Generate time estimation only
        const { data, error } = await supabase.functions.invoke('ai-time-estimation', {
          body: {
            taskInput: taskInput.trim(),
            context: context.trim() || undefined
          }
        })
        
        if (error) {
          toast.error('Failed to generate time estimation')
          return
        }
        
        if (data?.data) {
          setTimeEstimation(data.data)
          setBreakdown(null)
          toast.success('Time estimation generated successfully!')
        }
      }
    } catch (error) {
      console.error('Error generating AI response:', error)
      toast.error(aiMode === 'full' ? 'Failed to generate task breakdown' : 'Failed to generate time estimation')
    } finally {
      setLoading(false)
    }
  }

  const createTasks = async () => {
    if (!user || (!breakdown && !timeEstimation)) return
    
    setCreatingTasks(true)
    try {
      if (breakdown && selectedSubtasks.size > 0) {
        // Create task with full breakdown
        const mainTaskData = {
          user_id: user.id,
          title: breakdown.originalTask,
          description: breakdown.summary,
          original_input: taskInput.trim(),
          ai_breakdown: breakdown,
          is_subtask: false,
          status: 'todo',
          priority: 'medium',
          estimated_duration: parseInt(breakdown.totalEstimatedTime) || null,
          position: 0
        }
        
        const { data: mainTaskResponse, error: mainTaskError } = await supabase
          .from('tasks')
          .insert(mainTaskData)
          .select()
          .single()
        
        if (mainTaskError) {
          throw mainTaskError
        }
        
        const mainTask = mainTaskResponse
        
        // Create selected subtasks
        const subtaskPromises = Array.from(selectedSubtasks).map((index) => {
          const subtask = breakdown.subtasks[index]
          return supabase
            .from('tasks')
            .insert({
              user_id: user.id,
              title: subtask.title,
              description: subtask.description,
              parent_task_id: mainTask.id,
              is_subtask: true,
              status: 'todo',
              priority: 'medium',
              estimated_duration: subtask.estimatedDuration,
              position: index
            })
        })
        
        await Promise.all(subtaskPromises)
        
        toast.success(`Created task with ${selectedSubtasks.size} subtasks!`)
      } else if (timeEstimation) {
        // Create simple task with time estimation
        const taskData = {
          user_id: user.id,
          title: taskInput.trim(),
          description: timeEstimation.reasoning,
          original_input: taskInput.trim(),
          ai_breakdown: null, // No breakdown, just estimation
          is_subtask: false,
          status: 'todo',
          priority: 'medium',
          estimated_duration: timeEstimation.estimatedDuration,
          position: 0
        }
        
        const { error } = await supabase
          .from('tasks')
          .insert([taskData])
        
        if (error) throw error
        
        toast.success('Task created with AI time estimation!')
      }
      
      onTaskCreated()
      onClose()
      resetModal()
    } catch (error) {
      console.error('Error creating tasks:', error)
      toast.error('Failed to create tasks')
    } finally {
      setCreatingTasks(false)
    }
  }

  const resetModal = () => {
    setTaskInput('')
    setContext('')
    setBreakdown(null)
    setTimeEstimation(null)
    setSelectedSubtasks(new Set())
    setAiMode('full')
  }

  const toggleSubtask = (index: number) => {
    const newSelected = new Set(selectedSubtasks)
    if (newSelected.has(index)) {
      newSelected.delete(index)
    } else {
      newSelected.add(index)
    }
    setSelectedSubtasks(newSelected)
  }

  if (!isOpen) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-r from-purple-500 to-teal-500 rounded-xl flex items-center justify-center">
                <Brain className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">AI Task Breakdown</h2>
                <p className="text-sm text-gray-600">Break down complex tasks into manageable steps</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
            {!breakdown && !timeEstimation ? (
              /* Input Form */
              <div className="space-y-6">
                <div>
                  <label htmlFor="task-input" className="block text-sm font-medium text-gray-700 mb-2">
                    What do you need to accomplish?
                  </label>
                  <textarea
                    id="task-input"
                    value={taskInput}
                    onChange={(e) => setTaskInput(e.target.value)}
                    placeholder="e.g., Write a research paper on climate change, Plan my wedding, Learn Python programming..."
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-purple-300 resize-none"
                    rows={3}
                  />
                </div>
                
                <div>
                  <label htmlFor="context-input" className="block text-sm font-medium text-gray-700 mb-2">
                    Additional context (optional)
                  </label>
                  <textarea
                    id="context-input"
                    value={context}
                    onChange={(e) => setContext(e.target.value)}
                    placeholder="Any deadlines, specific requirements, or constraints..."
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-purple-300 resize-none"
                    rows={2}
                  />
                </div>
                
                {/* AI Mode Toggle */}
                <div className="bg-gray-50 rounded-xl p-4">
                  <h3 className="text-sm font-medium text-gray-700 mb-3">AI Assistance Level</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setAiMode('full')}
                      className={`p-4 rounded-xl border-2 transition-all duration-200 ${
                        aiMode === 'full'
                          ? 'border-purple-300 bg-purple-50 text-purple-900'
                          : 'border-gray-200 bg-white text-gray-700 hover:border-purple-200'
                      }`}
                    >
                      <div className="flex items-center gap-3 mb-2">
                        <Brain className="w-5 h-5" />
                        <span className="font-semibold">Full Breakdown</span>
                      </div>
                      <p className="text-sm text-left leading-relaxed">
                        Complete task breakdown with subtasks, materials, and focus tips
                      </p>
                    </motion.button>
                    
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setAiMode('estimation')}
                      className={`p-4 rounded-xl border-2 transition-all duration-200 ${
                        aiMode === 'estimation'
                          ? 'border-teal-300 bg-teal-50 text-teal-900'
                          : 'border-gray-200 bg-white text-gray-700 hover:border-teal-200'
                      }`}
                    >
                      <div className="flex items-center gap-3 mb-2">
                        <Timer className="w-5 h-5" />
                        <span className="font-semibold">Time Estimation</span>
                      </div>
                      <p className="text-sm text-left leading-relaxed">
                        Quick time estimate and focus note without detailed breakdown
                      </p>
                    </motion.button>
                  </div>
                </div>
                
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={generateAIResponse}
                  disabled={!taskInput.trim() || loading}
                  className="w-full py-3 px-4 bg-gradient-to-r from-purple-500 to-teal-500 text-white font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-lg transition-all duration-200"
                >
                  {loading ? (
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      {aiMode === 'full' ? 'Analyzing task...' : 'Estimating time...'}
                    </div>
                  ) : (
                    <div className="flex items-center justify-center gap-2">
                      {aiMode === 'full' ? (
                        <>
                          <Brain className="w-5 h-5" />
                          Generate Full Breakdown
                        </>
                      ) : (
                        <>
                          <Timer className="w-5 h-5" />
                          Get Time Estimate
                        </>
                      )}
                    </div>
                  )}
                </motion.button>
              </div>
            ) : timeEstimation ? (
              /* Time Estimation Results */
              <div className="space-y-6">
                {/* Time Estimation Summary */}
                <div className="bg-gradient-to-r from-teal-50 to-green-50 rounded-xl p-6 border border-teal-200">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-gradient-to-r from-teal-500 to-green-500 rounded-xl flex items-center justify-center flex-shrink-0">
                      <Timer className="w-6 h-6 text-white" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-bold text-gray-900 mb-2 text-lg">Estimated Time</h3>
                      <div className="flex items-center gap-4 mb-3">
                        <div className="bg-white/60 px-4 py-2 rounded-xl border border-teal-200">
                          <div className="flex items-center gap-2 text-teal-700">
                            <Clock className="w-5 h-5" />
                            <span className="text-xl font-bold">
                              {formatDuration(timeEstimation.estimatedDuration)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <p className="text-gray-700 leading-relaxed mb-3">{timeEstimation.reasoning}</p>
                    </div>
                  </div>
                </div>
                
                {/* Focus Note */}
                <div className="bg-gradient-to-r from-yellow-50 to-orange-50 rounded-xl p-6 border border-yellow-200">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 bg-gradient-to-r from-yellow-500 to-orange-500 rounded-xl flex items-center justify-center flex-shrink-0">
                      <Lightbulb className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900 mb-2">Focus Tip</h3>
                      <p className="text-gray-700 leading-relaxed">{timeEstimation.focusNote}</p>
                    </div>
                  </div>
                </div>
                
                {/* Action Buttons */}
                <div className="flex gap-3 pt-4">
                  <button
                    onClick={() => {
                      setTimeEstimation(null)
                      resetModal()
                    }}
                    className="flex-1 py-3 px-4 border-2 border-gray-200 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition-colors"
                  >
                    Start Over
                  </button>
                  
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={createTasks}
                    disabled={creatingTasks}
                    className="flex-1 py-3 px-4 bg-gradient-to-r from-teal-500 to-green-500 text-white font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-lg transition-all duration-200"
                  >
                    {creatingTasks ? (
                      <div className="flex items-center justify-center gap-2">
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Creating task...
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-2">
                        <Zap className="w-5 h-5" />
                        Create Task
                      </div>
                    )}
                  </motion.button>
                </div>
              </div>
            ) : (
              /* Breakdown Results */
              <div className="space-y-6">
                {/* Summary */}
                <div className="bg-gradient-to-r from-purple-50 to-teal-50 rounded-xl p-4">
                  <h3 className="font-semibold text-gray-900 mb-2">Task Summary</h3>
                  <p className="text-gray-700 mb-3">{breakdown.summary}</p>
                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-1 text-purple-600">
                      <Clock className="w-4 h-4" />
                      {formatDuration(parseInt(breakdown.totalEstimatedTime) || 0)}
                    </div>
                    <div className="flex items-center gap-1 text-teal-600">
                      <CheckCircle className="w-4 h-4" />
                      {breakdown.subtasks.length} steps
                    </div>
                  </div>
                </div>
                
                {/* Subtasks */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">Breakdown Steps</h3>
                    <p className="text-sm text-gray-600">
                      {selectedSubtasks.size} of {breakdown.subtasks.length} selected
                    </p>
                  </div>
                  
                  <div className="space-y-4">
                    {breakdown.subtasks.map((subtask, index) => (
                      <motion.div
                        key={index}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                        className={`border-2 rounded-xl p-4 transition-all duration-200 cursor-pointer ${
                          selectedSubtasks.has(index)
                            ? 'border-purple-200 bg-purple-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                        onClick={() => toggleSubtask(index)}
                      >
                        <div className="flex items-start gap-3">
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 transition-colors ${
                            selectedSubtasks.has(index)
                              ? 'border-purple-500 bg-purple-500'
                              : 'border-gray-300'
                          }`}>
                            {selectedSubtasks.has(index) && (
                              <CheckCircle className="w-3 h-3 text-white" />
                            )}
                          </div>
                          
                          <div className="flex-1">
                            <h4 className="font-medium text-gray-900 mb-1">{subtask.title}</h4>
                            <p className="text-gray-600 text-sm mb-3">{subtask.description}</p>
                            
                            <div className="flex items-center gap-4 text-xs text-gray-500">
                              <div className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {formatDuration(subtask.estimatedDuration)}
                              </div>
                              
                              {subtask.materials.length > 0 && (
                                <div className="flex items-center gap-1">
                                  <AlertCircle className="w-3 h-3" />
                                  {subtask.materials.join(', ')}
                                </div>
                              )}
                              
                              {subtask.focusTip && (
                                <div className="flex items-center gap-1 text-purple-600">
                                  <Lightbulb className="w-3 h-3" />
                                  Tip included
                                </div>
                              )}
                            </div>
                            
                            {subtask.focusTip && (
                              <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded-lg">
                                <p className="text-xs text-yellow-800">
                                  <Lightbulb className="w-3 h-3 inline mr-1" />
                                  {subtask.focusTip}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
                
                {/* Motivational Note */}
                <div className="bg-gradient-to-r from-orange-50 to-pink-50 rounded-xl p-4">
                  <h3 className="font-semibold text-gray-900 mb-2">Motivation</h3>
                  <p className="text-gray-700">{breakdown.motivationalNote}</p>
                </div>
                
                {/* Action Buttons */}
                <div className="flex gap-3 pt-4">
                  <button
                    onClick={() => {
                      setBreakdown(null)
                      resetModal()
                    }}
                    className="flex-1 py-3 px-4 border-2 border-gray-200 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition-colors"
                  >
                    Start Over
                  </button>
                  
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={createTasks}
                    disabled={selectedSubtasks.size === 0 || creatingTasks}
                    className="flex-1 py-3 px-4 bg-gradient-to-r from-purple-500 to-teal-500 text-white font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-lg transition-all duration-200"
                  >
                    {creatingTasks ? (
                      <div className="flex items-center justify-center gap-2">
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Creating tasks...
                      </div>
                    ) : (
                      `Create ${selectedSubtasks.size} Task${selectedSubtasks.size !== 1 ? 's' : ''}`
                    )}
                  </motion.button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}