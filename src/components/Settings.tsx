import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { User, Bell, Clock, Palette, Save } from 'lucide-react'
import { supabase, Profile } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import toast from 'react-hot-toast'

export function Settings() {
  const { user } = useAuth()
  const [profile, setProfile] = useState<Partial<Profile>>({
    full_name: '',
    coach_preference: 'calm',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    notification_preferences: {},
    pomodoro_settings: {
      work_duration: 25,
      break_duration: 5,
      long_break_duration: 15
    }
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (user) {
      loadProfile()
    }
  }, [user])

  const loadProfile = async () => {
    if (!user) return
    
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle()
      
      if (error && error.code !== 'PGRST116') {
        throw error
      }
      
      if (data) {
        setProfile({
          ...data,
          pomodoro_settings: data.pomodoro_settings || {
            work_duration: 25,
            break_duration: 5,
            long_break_duration: 15
          }
        })
      } else {
        // Create profile if it doesn't exist
        await createProfile()
      }
    } catch (error) {
      console.error('Error loading profile:', error)
      toast.error('Failed to load profile')
    } finally {
      setLoading(false)
    }
  }

  const createProfile = async () => {
    if (!user) return
    
    try {
      const newProfile = {
        user_id: user.id,
        full_name: user.user_metadata?.full_name || '',
        email: user.email || '',
        coach_preference: 'calm',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        notification_preferences: {},
        pomodoro_settings: {
          work_duration: 25,
          break_duration: 5,
          long_break_duration: 15
        }
      }
      
      const { data, error } = await supabase
        .from('profiles')
        .insert(newProfile)
        .select()
        .single()
      
      if (error) throw error
      
      if (data) {
        setProfile(data)
      }
    } catch (error) {
      console.error('Error creating profile:', error)
    }
  }

  const saveSettings = async () => {
    if (!user || !profile) return
    
    setSaving(true)
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: profile.full_name,
          coach_preference: profile.coach_preference,
          timezone: profile.timezone,
          notification_preferences: profile.notification_preferences,
          pomodoro_settings: profile.pomodoro_settings,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', user.id)
      
      if (error) throw error
      
      toast.success('Settings saved successfully!')
    } catch (error) {
      console.error('Error saving settings:', error)
      toast.error('Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  const updatePomodoroSetting = (key: string, value: number) => {
    setProfile(prev => ({
      ...prev,
      pomodoro_settings: {
        ...prev.pomodoro_settings!,
        [key]: value
      }
    }))
  }

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center"
      >
        <h1 className="text-4xl font-bold text-gray-900 mb-2">Settings</h1>
        <p className="text-gray-600">Customize your FocusFlow experience</p>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Profile Settings */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/20 shadow-lg"
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center">
              <User className="w-5 h-5 text-purple-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Profile</h2>
          </div>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Full Name
              </label>
              <input
                type="text"
                value={profile.full_name || ''}
                onChange={(e) => setProfile(prev => ({ ...prev, full_name: e.target.value }))}
                className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-100 rounded-xl focus:outline-none focus:border-purple-300 focus:bg-white transition-all duration-200"
                placeholder="Enter your full name"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email
              </label>
              <input
                type="email"
                value={user?.email || ''}
                disabled
                className="w-full px-4 py-3 bg-gray-100 border-2 border-gray-100 rounded-xl text-gray-500 cursor-not-allowed"
              />
              <p className="text-xs text-gray-500 mt-1">Email cannot be changed</p>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Timezone
              </label>
              <input
                type="text"
                value={profile.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone}
                onChange={(e) => setProfile(prev => ({ ...prev, timezone: e.target.value }))}
                className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-100 rounded-xl focus:outline-none focus:border-purple-300 focus:bg-white transition-all duration-200"
                placeholder="e.g., America/New_York"
              />
              <p className="text-xs text-gray-500 mt-1">Your current timezone: {Intl.DateTimeFormat().resolvedOptions().timeZone}</p>
            </div>
          </div>
        </motion.div>

        {/* Coach Preferences */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/20 shadow-lg"
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-teal-100 rounded-xl flex items-center justify-center">
              <Palette className="w-5 h-5 text-teal-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Coach Preference</h2>
          </div>
          
          <div className="space-y-3">
            {[
              { value: 'calm', label: 'Zen - Calm & Mindful', desc: 'Gentle guidance and stress reduction' },
              { value: 'energetic', label: 'Spark - Energetic & Motivating', desc: 'High-energy motivation and celebration' },
              { value: 'structured', label: 'Atlas - Organized & Strategic', desc: 'Systematic approach with clear steps' }
            ].map((coach) => (
              <label
                key={coach.value}
                className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 ${
                  profile.coach_preference === coach.value
                    ? 'border-purple-300 bg-purple-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <input
                  type="radio"
                  name="coach_preference"
                  value={coach.value}
                  checked={profile.coach_preference === coach.value}
                  onChange={(e) => setProfile(prev => ({ ...prev, coach_preference: e.target.value as any }))}
                  className="mt-1 w-4 h-4 text-purple-600"
                />
                <div className="flex-1">
                  <div className="font-medium text-gray-900">{coach.label}</div>
                  <div className="text-sm text-gray-600">{coach.desc}</div>
                </div>
              </label>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Pomodoro Settings */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 border border-white/20 shadow-lg"
      >
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-orange-100 rounded-xl flex items-center justify-center">
            <Clock className="w-5 h-5 text-orange-600" />
          </div>
          <h2 className="text-xl font-semibold text-gray-900">Focus Timer Settings</h2>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Work Duration: {profile.pomodoro_settings?.work_duration || 25} minutes
            </label>
            <input
              type="range"
              min="15"
              max="60"
              step="5"
              value={profile.pomodoro_settings?.work_duration || 25}
              onChange={(e) => updatePomodoroSetting('work_duration', parseInt(e.target.value))}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
            />
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>15m</span>
              <span>60m</span>
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Short Break: {profile.pomodoro_settings?.break_duration || 5} minutes
            </label>
            <input
              type="range"
              min="3"
              max="15"
              step="1"
              value={profile.pomodoro_settings?.break_duration || 5}
              onChange={(e) => updatePomodoroSetting('break_duration', parseInt(e.target.value))}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
            />
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>3m</span>
              <span>15m</span>
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Long Break: {profile.pomodoro_settings?.long_break_duration || 15} minutes
            </label>
            <input
              type="range"
              min="10"
              max="30"
              step="5"
              value={profile.pomodoro_settings?.long_break_duration || 15}
              onChange={(e) => updatePomodoroSetting('long_break_duration', parseInt(e.target.value))}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
            />
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>10m</span>
              <span>30m</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Save Button */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="flex justify-center"
      >
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={saveSettings}
          disabled={saving}
          className="flex items-center gap-2 px-8 py-3 bg-gradient-to-r from-purple-500 to-teal-500 text-white font-semibold rounded-xl hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? (
            <>
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="w-5 h-5" />
              Save Settings
            </>
          )}
        </motion.button>
      </motion.div>
    </div>
  )
}