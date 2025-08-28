import { supabase } from './supabase'
import toast from 'react-hot-toast'

class NotificationService {
  private registration: ServiceWorkerRegistration | null = null
  private permission: NotificationPermission = 'default'

  async init(): Promise<void> {
    // Check if service workers and notifications are supported
    if (!('serviceWorker' in navigator) || !('Notification' in window)) {
      console.warn('Notifications not supported in this browser')
      return
    }

    // Register service worker
    try {
      this.registration = await navigator.serviceWorker.register('/sw.js')
      console.log('Service Worker registered successfully')
    } catch (error) {
      console.error('Service Worker registration failed:', error)
    }

    // Check current permission
    this.permission = Notification.permission
  }

  async requestPermission(): Promise<boolean> {
    if (!('Notification' in window)) {
      return false
    }

    if (this.permission === 'granted') {
      return true
    }

    const permission = await Notification.requestPermission()
    this.permission = permission

    if (permission === 'granted') {
      toast.success('Notifications enabled! You\'ll receive reminders for your tasks.')
      return true
    } else {
      toast.error('Notifications blocked. You can enable them in your browser settings.')
      return false
    }
  }

  async createReminder(reminderData: {
    taskId?: string
    type: 'task_due' | 'check_in' | 'break' | 'custom'
    title: string
    message: string
    scheduledFor: string
    isRecurring?: boolean
    recurrencePattern?: any
  }): Promise<any> {
    try {
      const { data, error } = await supabase.functions.invoke('reminder-manager', {
        body: {
          action: 'create',
          reminderData
        }
      })

      if (error) {
        throw error
      }

      return data?.data?.reminder
    } catch (error) {
      console.error('Error creating reminder:', error)
      throw error
    }
  }

  async getReminders(): Promise<any[]> {
    try {
      const { data, error } = await supabase.functions.invoke('reminder-manager', {
        body: {
          action: 'list'
        }
      })

      if (error) {
        throw error
      }

      return data?.data?.reminders || []
    } catch (error) {
      console.error('Error fetching reminders:', error)
      return []
    }
  }

  async updateReminder(reminderId: string, reminderData: any): Promise<void> {
    try {
      const { error } = await supabase.functions.invoke('reminder-manager', {
        body: {
          action: 'update',
          reminderId,
          reminderData
        }
      })

      if (error) {
        throw error
      }
    } catch (error) {
      console.error('Error updating reminder:', error)
      throw error
    }
  }

  async deleteReminder(reminderId: string): Promise<void> {
    try {
      const { error } = await supabase.functions.invoke('reminder-manager', {
        body: {
          action: 'delete',
          reminderId
        }
      })

      if (error) {
        throw error
      }
    } catch (error) {
      console.error('Error deleting reminder:', error)
      throw error
    }
  }

  async showNotification(title: string, message: string, data?: any): Promise<void> {
    if (this.permission !== 'granted') {
      // Fallback to in-app notification
      toast(message, {
        icon: '🔔',
        duration: 5000
      })
      return
    }

    if (this.registration) {
      // Show notification via service worker
      await this.registration.showNotification(title, {
        body: message,
        icon: '/icon-192.png',
        badge: '/icon-72.png',
        tag: 'focusflow-reminder',
        requireInteraction: true,
        data: data || {}
      })
    } else {
      // Fallback to basic notification
      new Notification(title, {
        body: message,
        icon: '/icon-192.png'
      })
    }
  }

  // Quick reminder methods
  async scheduleTaskReminder(taskId: string, taskTitle: string, dueDate: string): Promise<void> {
    const reminderTime = new Date(new Date(dueDate).getTime() - 30 * 60000) // 30 minutes before
    
    await this.createReminder({
      taskId,
      type: 'task_due',
      title: 'Task Due Soon',
      message: `"${taskTitle}" is due in 30 minutes. Time to focus!`,
      scheduledFor: reminderTime.toISOString()
    })
  }

  async scheduleCheckIn(hours: number = 2): Promise<void> {
    const checkInTime = new Date(Date.now() + hours * 60 * 60 * 1000)
    
    await this.createReminder({
      type: 'check_in',
      title: 'Progress Check-in',
      message: 'How are you doing with your tasks? Take a moment to review your progress.',
      scheduledFor: checkInTime.toISOString()
    })
  }

  async scheduleBreakReminder(minutes: number = 30): Promise<void> {
    const breakTime = new Date(Date.now() + minutes * 60 * 1000)
    
    await this.createReminder({
      type: 'break',
      title: 'Time for a Break',
      message: 'You\'ve been working hard! Take a short break to recharge.',
      scheduledFor: breakTime.toISOString()
    })
  }

  // Subscribe to real-time notifications
  subscribeToNotifications(userId: string, callback: (notification: any) => void) {
    const channel = supabase
      .channel(`notifications:user_id=eq.${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`
        },
        (payload) => {
          callback(payload.new)
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }
}

export const notificationService = new NotificationService()