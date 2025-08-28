import React, { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { Play, Pause, Square, RotateCcw, Settings, Coffee, Timer as TimerIcon, Info, Volume2, VolumeX } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import toast from 'react-hot-toast'
import { Tooltip } from './Tooltip'

interface FocusSession {
  id?: string
  user_id: string
  session_type: 'pomodoro' | 'focus'
  planned_duration: number
  actual_duration?: number
  status: 'active' | 'completed' | 'paused' | 'cancelled'
  started_at: string
  ended_at?: string
  break_count: number
  notes?: string
}

export function FocusTimer() {
  const { user } = useAuth()
  const [timeLeft, setTimeLeft] = useState(25 * 60) // 25 minutes in seconds
  const [isActive, setIsActive] = useState(false)
  const [isBreak, setIsBreak] = useState(false)
  const [sessionType, setSessionType] = useState<'pomodoro' | 'focus'>('pomodoro')
  const [currentSession, setCurrentSession] = useState<FocusSession | null>(null)
  const [settings, setSettings] = useState({
    work_duration: 25,
    break_duration: 5,
    long_break_duration: 15
  })
  const [showSettings, setShowSettings] = useState(false)
  const [completedSessions, setCompletedSessions] = useState(0)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const tickingAudioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    if (user) {
      loadUserSettings()
    }
  }, [user])

  useEffect(() => {
    // Create audio element for notifications
    audioRef.current = new Audio()
    audioRef.current.volume = 0.5

    tickingAudioRef.current = new Audio('/ticking-clock.mp3')
    tickingAudioRef.current.loop = true
    tickingAudioRef.current.volume = 0.3
    
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (isActive && timeLeft > 0) {
      intervalRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            handleTimerComplete()
            return 0
          }
          return prev - 1
        })
      }, 1000)
      
      if (soundEnabled && tickingAudioRef.current?.paused) {
        tickingAudioRef.current?.play().catch(e => console.error("Error playing audio:", e))
      }
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
      tickingAudioRef.current?.pause()
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [isActive, timeLeft, soundEnabled])

  useEffect(() => {
    if (sessionType === 'pomodoro') {
      resetTimer()
    } else {
      setIsActive(false)
      setIsBreak(false)
      setCompletedSessions(0)
      setTimeLeft(settings.work_duration * 60)
    }
  }, [settings, sessionType])

  const toggleSound = () => {
    setSoundEnabled(!soundEnabled)
    if (soundEnabled) {
      tickingAudioRef.current?.pause()
    }
  }

  const loadUserSettings = async () => {
    if (!user) return
    
    try {
      const { data } = await supabase
        .from('profiles')
        .select('pomodoro_settings')
        .eq('user_id', user.id)
        .maybeSingle()
      
      if (data?.pomodoro_settings) {
        setSettings(data.pomodoro_settings)
        setTimeLeft(data.pomodoro_settings.work_duration * 60)
      }
    } catch (error) {
      console.error('Error loading user settings:', error)
    }
  }

  const handleTimerComplete = async () => {
    setIsActive(false)
    
    tickingAudioRef.current?.pause()
    
    // Play notification sound
    try {
      // Create a simple beep using Web Audio API
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)()
      const oscillator = audioContext.createOscillator()
      const gainNode = audioContext.createGain()
      
      oscillator.connect(gainNode)
      gainNode.connect(audioContext.destination)
      
      oscillator.frequency.value = 800
      oscillator.type = 'sine'
      gainNode.gain.setValueAtTime(0.1, audioContext.currentTime)
      
      oscillator.start(audioContext.currentTime)
      oscillator.stop(audioContext.currentTime + 0.3)
    } catch (error) {
      console.log('Audio not available')
    }
    
    if (currentSession) {
      await completeSession()
    }
    
    if (isBreak) {
      // Break completed, start work session
      setIsBreak(false)
      setTimeLeft(settings.work_duration * 60)
      toast.success('Break completed! Ready to focus?', {
        icon: '✨',
        duration: 4000
      })
    } else {
      // Work session completed
      setCompletedSessions(prev => prev + 1)
      const isLongBreak = (completedSessions + 1) % 4 === 0
      const breakDuration = isLongBreak ? settings.long_break_duration : settings.break_duration
      
      setIsBreak(true)
      setTimeLeft(breakDuration * 60)
      
      toast.success(
        isLongBreak 
          ? `Great work! Time for a long break (${settings.long_break_duration}m)`
          : `Session complete! Take a short break (${settings.break_duration}m)`,
        {
          icon: '🎉',
          duration: 5000
        }
      )
    }
  }

  const startTimer = async () => {
    if (!user) return
    
    setIsActive(true)
    
    if (!currentSession) {
      try {
        const sessionData: FocusSession = {
          user_id: user.id,
          session_type: sessionType,
          planned_duration: isBreak ? 
            (completedSessions % 4 === 0 ? settings.long_break_duration : settings.break_duration) :
            settings.work_duration,
          status: 'active',
          started_at: new Date().toISOString(),
          break_count: completedSessions
        }
        
        const { data, error } = await supabase
          .from('focus_sessions')
          .insert(sessionData)
          .select()
          .single()
        
        if (!error && data) {
          setCurrentSession(data)
        }
      } catch (error) {
        console.error('Error creating session:', error)
      }
    }
  }

  const pauseTimer = () => {
    setIsActive(false)
  }

  const resetTimer = async () => {
    setIsActive(false)
    setIsBreak(false)
    setTimeLeft(settings.work_duration * 60)
    setCompletedSessions(0)
    
    if (currentSession) {
      await cancelSession()
    }
    tickingAudioRef.current?.pause()
  }

  const completeSession = async () => {
    if (!currentSession || !user) return
    
    try {
      const actualDuration = Math.round((currentSession.planned_duration * 60 - timeLeft) / 60)
      
      await supabase
        .from('focus_sessions')
        .update({
          status: 'completed',
          actual_duration: actualDuration,
          ended_at: new Date().toISOString()
        })
        .eq('id', currentSession.id)
      
      setCurrentSession(null)
    } catch (error) {
      console.error('Error completing session:', error)
    }
  }

  const cancelSession = async () => {
    if (!currentSession) return
    
    try {
      await supabase
        .from('focus_sessions')
        .update({
          status: 'cancelled',
          ended_at: new Date().toISOString()
        })
        .eq('id', currentSession.id)
      
      setCurrentSession(null)
    } catch (error) {
      console.error('Error cancelling session:', error)
    }
  }

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  const progress = {
    work: ((settings.work_duration * 60 - timeLeft) / (settings.work_duration * 60)) * 100,
    break: isBreak ? ((settings.break_duration * 60 - timeLeft) / (settings.break_duration * 60)) * 100 : 0
  }

  return (
    <div className="p-8 max-w-2xl mx-auto">
      {/* Header */}
      <div className="text-center mb-8">
        <motion.h1
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-4xl font-bold text-gray-900 mb-2"
        >
          Focus Timer
        </motion.h1>
        <p className="text-gray-600">
          {isBreak ? 'Take a well-deserved break' : 'Time to focus and get things done'}
        </p>
      </div>

      {/* Timer Display */}
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white/80 backdrop-blur-sm rounded-3xl p-12 text-center border border-white/20 shadow-xl mb-8"
      >
        {/* Session Type Indicator */}
        <div className="flex items-center justify-center gap-2 mb-6">
          <div className={`w-3 h-3 rounded-full ${isBreak ? 'bg-green-500' : 'bg-purple-500'}`} />
          <span className="text-sm font-medium text-gray-600">
            {isBreak ? 'Break Time' : 'Focus Session'}
          </span>
        </div>
        
        {/* Timer Circle */}
        <div className="relative w-64 h-64 mx-auto mb-8">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
            {/* Background Circle */}
            <circle
              cx="50"
              cy="50"
              r="45"
              fill="none"
              stroke="#e5e7eb"
              strokeWidth="8"
            />
            {/* Progress Circle */}
            <motion.circle
              cx="50"
              cy="50"
              r="45"
              fill="none"
              stroke={isBreak ? '#10b981' : '#8b5cf6'}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={`${2 * Math.PI * 45}`}
              strokeDashoffset={`${2 * Math.PI * 45 * (1 - (isBreak ? progress.break : progress.work) / 100)}`}
              className="transition-all duration-1000 ease-out"
            />
          </svg>
          
          {/* Timer Text */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <div className="text-5xl font-bold text-gray-900 mb-2">
                {formatTime(timeLeft)}
              </div>
              <div className="text-sm text-gray-500">
                {isBreak ? 'Break' : 'Focus'}
              </div>
            </div>
          </div>
        </div>
        
        {/* Session Counter */}
        <div className="flex items-center justify-center gap-4 mb-8">
          <div className="flex items-center gap-2">
            <TimerIcon className="w-5 h-5 text-purple-600" />
            <span className="text-sm font-medium text-gray-700">
              Sessions completed: {completedSessions}
            </span>
          </div>
        </div>
        
        {/* Control Buttons */}
        <div className="flex items-center justify-center gap-4">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={resetTimer}
            className="w-12 h-12 bg-gray-100 hover:bg-gray-200 rounded-full flex items-center justify-center transition-colors"
          >
            <RotateCcw className="w-5 h-5 text-gray-600" />
          </motion.button>
          
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={isActive ? pauseTimer : startTimer}
            className={`w-16 h-16 rounded-full flex items-center justify-center text-white font-semibold transition-all duration-200 shadow-lg ${
              isBreak
                ? 'bg-gradient-to-r from-green-500 to-emerald-500 hover:shadow-green-200'
                : 'bg-gradient-to-r from-purple-500 to-indigo-500 hover:shadow-purple-200'
            }`}
          >
            {isActive ? (
              <Pause className="w-6 h-6" />
            ) : (
              <Play className="w-6 h-6 ml-1" />
            )}
          </motion.button>
          
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setShowSettings(!showSettings)}
            className="w-12 h-12 bg-gray-100 hover:bg-gray-200 rounded-full flex items-center justify-center transition-colors"
          >
            <Settings className="w-5 h-5 text-gray-600" />
          </motion.button>
          
        </div>
      </motion.div>

      {/* Session Type Toggle */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/20 shadow-lg mb-6"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-900">Session Type</h3>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => {
              setSessionType('pomodoro')
              resetTimer()
            }}
            className={`flex-1 py-3 px-4 rounded-xl font-medium transition-all duration-200 ${
              sessionType === 'pomodoro'
                ? 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white shadow-lg'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              <TimerIcon className="w-4 h-4" />
              Pomodoro
              <Tooltip text="Classic Pomodoro technique with structured work and break intervals.">
                <Info className="w-4 h-4 text-white/70" />
              </Tooltip>
            </div>
          </button>
          
          <button
            onClick={() => {
              setSessionType('focus')
              resetTimer()
            }}
            className={`flex-1 py-3 px-4 rounded-xl font-medium transition-all duration-200 ${
              sessionType === 'focus'
                ? 'bg-gradient-to-r from-teal-500 to-cyan-500 text-white shadow-lg'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              <Coffee className="w-4 h-4" />
              Free Focus
              <Tooltip text="A continuous focus session without predefined breaks. You decide when to stop.">
                <Info className="w-4 h-4 text-white/70" />
              </Tooltip>
            </div>
          </button>
        </div>
      </motion.div>

      {/* Settings Panel */}
      {showSettings && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/20 shadow-lg"
        >
          <h3 className="font-semibold text-gray-900 mb-4">Timer Settings</h3>
          <div className="space-y-6">
            <TimeInput
              label="Work Duration"
              value={settings.work_duration}
              onChange={(value) => setSettings(prev => ({ ...prev, work_duration: value }))}
              min={15}
              max={60}
              step={5}
            />
            <TimeInput
              label="Short Break"
              value={settings.break_duration}
              onChange={(value) => setSettings(prev => ({ ...prev, break_duration: value }))}
              min={3}
              max={15}
              step={1}
            />
            <TimeInput
              label="Long Break"
              value={settings.long_break_duration}
              onChange={(value) => setSettings(prev => ({ ...prev, long_break_duration: value }))}
              min={10}
              max={30}
              step={5}
            />
          </div>
        </motion.div>
      )}
    </div>
  )
}
interface TimeInputProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
}

function TimeInput({ label, value, onChange, min, max, step }: TimeInputProps) {
  const handleIncrement = () => {
    onChange(Math.min(max, value + step));
  };

  const handleDecrement = () => {
    onChange(Math.max(min, value - step));
  };

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
      <div className="flex items-center gap-4">
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={handleDecrement}
          className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center"
        >
          -
        </motion.button>
        <input
          type="number"
          value={value}
          onChange={(e) => onChange(parseInt(e.target.value))}
          className="text-lg font-semibold w-20 text-center bg-transparent border-b-2 border-gray-300 focus:outline-none focus:border-purple-500"
        />
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={handleIncrement}
          className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center"
        >
          +
        </motion.button>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseInt(e.target.value))}
          className="w-full"
        />
      </div>
    </div>
  );
}