// Service Worker for FocusFlow PWA
const CACHE_NAME = 'focusflow-v1'
const urlsToCache = [
  '/',
  '/static/js/bundle.js',
  '/static/css/main.css',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png'
]

// Install event - cache resources
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Opened cache')
        return cache.addAll(urlsToCache)
      })
      .catch((error) => {
        console.log('Cache addAll failed:', error)
      })
  )
})

// Fetch event - serve cached content when offline
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        // Return cached version or fetch from network
        return response || fetch(event.request)
      })
      .catch(() => {
        // If both cache and network fail, return offline page for navigation requests
        if (event.request.destination === 'document') {
          return caches.match('/')
        }
      })
  )
})

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('Deleting old cache:', cacheName)
            return caches.delete(cacheName)
          }
        })
      )
    })
  )
})

// Handle notification click
self.addEventListener('notificationclick', (event) => {
  console.log('Notification clicked:', event)
  
  event.notification.close()
  
  if (event.action === 'view') {
    // Open the app and navigate to the relevant task
    event.waitUntil(
      clients.openWindow('/?notification=' + event.notification.tag)
    )
  } else if (event.action === 'dismiss') {
    // Just close the notification
    console.log('Notification dismissed')
  } else {
    // Default action - open the app
    event.waitUntil(
      clients.openWindow('/')
    )
  }
})

// Handle push events (for web push notifications)
self.addEventListener('push', (event) => {
  console.log('Push event received:', event)
  
  let notificationData = {
    title: 'FocusFlow Reminder',
    body: 'You have a task reminder!',
    icon: '/icon-192.png',
    badge: '/icon-72.png',
    tag: 'focusflow-reminder',
    requireInteraction: true,
    actions: [
      {
        action: 'view',
        title: 'View Task'
      },
      {
        action: 'dismiss',
        title: 'Dismiss'
      }
    ]
  }
  
  if (event.data) {
    try {
      const data = event.data.json()
      notificationData = {
        ...notificationData,
        ...data
      }
    } catch (error) {
      console.log('Error parsing push data:', error)
    }
  }
  
  event.waitUntil(
    self.registration.showNotification(notificationData.title, notificationData)
  )
})

// Handle background sync (for offline actions)
self.addEventListener('sync', (event) => {
  console.log('Background sync event:', event.tag)
  
  if (event.tag === 'task-sync') {
    event.waitUntil(
      syncTasks()
    )
  }
})

// Sync tasks when online
async function syncTasks() {
  try {
    // Get pending offline tasks from IndexedDB and sync them
    console.log('Syncing offline tasks...')
    // Implementation would depend on your offline storage strategy
  } catch (error) {
    console.error('Task sync failed:', error)
  }
}

// Handle periodic background sync (if supported)
self.addEventListener('periodicsync', (event) => {
  console.log('Periodic sync event:', event.tag)
  
  if (event.tag === 'reminder-check') {
    event.waitUntil(
      checkReminders()
    )
  }
})

// Check for due reminders in the background
async function checkReminders() {
  try {
    console.log('Checking for due reminders...')
    // This would typically call your reminder service
    // and show notifications for due reminders
  } catch (error) {
    console.error('Reminder check failed:', error)
  }
}