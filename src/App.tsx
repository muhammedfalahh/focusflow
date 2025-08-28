import React from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { PWAProvider } from './contexts/PWAContext'
import { ModalProvider, useModal } from './contexts/ModalContext'
import { AuthForm } from './components/AuthForm'
import { Layout } from './components/Layout'
import { Dashboard } from './components/Dashboard'
import { Tasks } from './components/Tasks'
import { FocusTimer } from './components/FocusTimer'
import { Goals } from './components/Goals'
import { Coach } from './components/Coach'
import { Settings } from './components/Settings'

function AppRoutes() {
  const { user, loading } = useAuth()
  const { isAnyModalOpen } = useModal()

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-teal-50 to-orange-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading FocusFlow...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <AuthForm />
  }

  return (
    <div className={isAnyModalOpen ? 'backdrop-blur-sm' : ''}>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/focus" element={<FocusTimer />} />
          <Route path="/goals" element={<Goals />} />
          <Route path="/coach" element={<Coach />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </div>
  )
}

export default function App() {
  return (
    <PWAProvider>
      <ThemeProvider>
        <ModalProvider>
          <AuthProvider>
            <Router>
              <div className="App">
                <AppRoutes />
                <Toaster
                  position="top-right"
                  toastOptions={{
                    duration: 4000,
                    style: {
                      background: 'var(--toast-bg)',
                      color: 'var(--toast-color)',
                      borderRadius: '12px',
                      padding: '12px 16px',
                      fontSize: '14px',
                      fontWeight: '500'
                    },
                    success: {
                      iconTheme: {
                        primary: '#10b981',
                        secondary: '#fff'
                      }
                    },
                    error: {
                      iconTheme: {
                        primary: '#ef4444',
                        secondary: '#fff'
                      }
                    }
                  }}
                />
              </div>
            </Router>
          </AuthProvider>
        </ModalProvider>
      </ThemeProvider>
    </PWAProvider>
  )
}