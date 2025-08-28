import React, { createContext, useContext, useEffect, useState } from 'react'
import { notificationService } from '../lib/notificationService'
import toast from 'react-hot-toast'

interface PWAContextType {
  isInstallable: boolean
  isInstalled: boolean
  promptInstall: () => Promise<void>
  notificationsEnabled: boolean
  requestNotifications: () => Promise<void>
}

const PWAContext = createContext<PWAContextType | undefined>(undefined)

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed'
    platform: string
  }>
  prompt(): Promise<void>
}

export function PWAProvider({ children }: { children: React.ReactNode }) {
  const [isInstallable, setIsInstallable] = useState(false)
  const [isInstalled, setIsInstalled] = useState(false)
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [notificationsEnabled, setNotificationsEnabled] = useState(false)

  useEffect(() => {
    initPWA()
  }, [])

  const initPWA = async () => {
    // Check if app is installed
    if (window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as any).standalone === true) {
      setIsInstalled(true)
    }

    // Register service worker
    if ('serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js')
        console.log('Service Worker registered successfully:', registration)
        
        // Check for updates
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                toast('App updated! Refresh to use the latest version.', {
                  duration: 5000,
                  icon: '🔄'
                })
              }
            })
          }
        })
      } catch (error) {
        console.error('Service Worker registration failed:', error)
      }
    }

    // Initialize notification service
    try {
      await notificationService.init()
      setNotificationsEnabled(Notification.permission === 'granted')
    } catch (error) {
      console.error('Notification service initialization failed:', error)
    }

    // Listen for install prompt
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault()
      setInstallPrompt(e as BeforeInstallPromptEvent)
      setIsInstallable(true)
      
      // Show install banner after a delay
      setTimeout(() => {
        if (!isInstalled) {
          showInstallBanner()
        }
      }, 10000) // Show after 10 seconds
    })

    // Listen for successful installation
    window.addEventListener('appinstalled', () => {
      setIsInstalled(true)
      setIsInstallable(false)
      toast.success('FocusFlow has been installed successfully!')
      hideInstallBanner()
    })
  }

  const promptInstall = async () => {
    if (!installPrompt) return

    try {
      await installPrompt.prompt()
      const choice = await installPrompt.userChoice
      
      if (choice.outcome === 'accepted') {
        console.log('User accepted the install prompt')
      } else {
        console.log('User dismissed the install prompt')
      }
      
      setInstallPrompt(null)
      setIsInstallable(false)
    } catch (error) {
      console.error('Error during install prompt:', error)
    }
  }

  const requestNotifications = async () => {
    try {
      const granted = await notificationService.requestPermission()
      setNotificationsEnabled(granted)
      
      if (granted) {
        // Schedule a welcome check-in
        await notificationService.scheduleCheckIn(1) // In 1 hour
      }
    } catch (error) {
      console.error('Error requesting notifications:', error)
    }
  }

  const showInstallBanner = () => {
    if (document.getElementById('install-banner')) return
    
    const banner = document.createElement('div')
    banner.id = 'install-banner'
    banner.className = 'install-banner'
    banner.innerHTML = `
      <div style="display: flex; align-items: center; gap: 12px;">
        <img src="/icon-72.png" width="24" height="24" style="border-radius: 4px;" />
        <div>
          <div style="font-weight: 600; font-size: 14px;">Install FocusFlow</div>
          <div style="font-size: 12px; opacity: 0.9;">Get the full app experience</div>
        </div>
        <button id="install-btn" style="
          background: rgba(255,255,255,0.2);
          border: 1px solid rgba(255,255,255,0.3);
          color: white;
          padding: 8px 16px;
          border-radius: 8px;
          font-size: 12px;
          cursor: pointer;
          font-weight: 500;
        ">Install</button>
        <button id="close-banner" style="
          background: none;
          border: none;
          color: rgba(255,255,255,0.8);
          font-size: 18px;
          cursor: pointer;
          padding: 4px;
        ">&times;</button>
      </div>
    `
    
    document.body.appendChild(banner)
    
    // Add event listeners
    const installBtn = document.getElementById('install-btn')
    const closeBtn = document.getElementById('close-banner')
    
    installBtn?.addEventListener('click', () => {
      promptInstall()
      hideInstallBanner()
    })
    
    closeBtn?.addEventListener('click', hideInstallBanner)
  }

  const hideInstallBanner = () => {
    const banner = document.getElementById('install-banner')
    if (banner) {
      banner.remove()
    }
  }

  return (
    <PWAContext.Provider value={{
      isInstallable,
      isInstalled,
      promptInstall,
      notificationsEnabled,
      requestNotifications
    }}>
      {children}
    </PWAContext.Provider>
  )
}

export function usePWA() {
  const context = useContext(PWAContext)
  if (context === undefined) {
    throw new Error('usePWA must be used within a PWAProvider')
  }
  return context
}