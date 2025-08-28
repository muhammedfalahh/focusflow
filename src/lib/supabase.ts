import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Database types
export interface Profile {
  id: string
  user_id: string
  full_name?: string
  email?: string
  coach_preference: 'calm' | 'energetic' | 'structured'
  timezone: string
  notification_preferences: any
  pomodoro_settings: {
    work_duration: number
    break_duration: number
    long_break_duration: number
  }
  created_at: string
  updated_at: string
}

export interface Project {
  id: string
  user_id: string
  title: string
  description?: string
  color: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Task {
  id: string
  user_id: string
  project_id?: string
  title: string
  description?: string
  original_input?: string
  ai_breakdown?: any
  parent_task_id?: string
  is_subtask: boolean
  status: 'todo' | 'in_progress' | 'completed'
  priority: 'low' | 'medium' | 'high'
  due_date?: string
  estimated_duration?: number
  actual_duration?: number
  position: number
  created_at: string
  updated_at: string
  completed_at?: string
}

export interface TaskStreak {
  id: string
  user_id: string
  current_streak: number
  longest_streak: number
  last_completed_date?: string
  total_tasks_completed: number
  streak_milestones: any[]
  created_at: string
  updated_at: string
}

export interface Achievement {
  id: string
  user_id: string
  achievement_type: string
  achievement_name: string
  description: string
  badge_icon: string
  unlocked_at: string
  data: any
}

export interface FocusSession {
  id: string
  user_id: string
  task_id?: string
  session_type: 'pomodoro' | 'focus'
  planned_duration: number
  actual_duration?: number
  status: 'active' | 'completed' | 'paused' | 'cancelled'
  started_at: string
  ended_at?: string
  break_count: number
  notes?: string
  created_at: string
}

export interface CoachingMessage {
  id: string
  user_id: string
  coach_type: 'calm' | 'energetic' | 'structured'
  message_type: 'encouragement' | 'check_in' | 'celebration' | 'guidance'
  content: string
  context: any
  is_read: boolean
  created_at: string
  read_at?: string
}