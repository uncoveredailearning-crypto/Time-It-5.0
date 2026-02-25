'use client'

import React, { useState, useEffect, useMemo, useRef } from 'react'

// Types
interface Stopwatch {
  id: string
  name: string
  category: string
  startTime: number
  elapsed: number
  running: boolean
}

interface TimeRecord {
  id: string
  duration: number
  startedAt: number
  endedAt: number
  name: string
  category: string
  summary?: string
  folderId?: string
}

interface Folder {
  id: string
  name: string
  color: string
}

interface Goal {
  id: string
  name: string
  category: string
  hours: number
  period: 'daily' | 'weekly' | 'monthly'
  pageId: string
}

interface GoalPage {
  id: string
  title: string
}

interface WeeklyGoalSnapshot {
  weekStart: string
  goals: { goalId: string; name: string; target: number; achieved: number; period: string }[]
}

interface ConfirmModal {
  open: boolean
  title: string
  message: string
  onConfirm: () => void
}

// Colors - Light Luxury Theme
const Colors = {
  primary: '#1A1A1A',
  primaryLight: '#333333',
  primaryDark: '#000000',
  primaryGlow: 'rgba(26, 26, 26, 0.06)',
  bg: '#FFFFFF',
  bgSecondary: '#FAFAFA',
  bgTertiary: '#F5F5F5',
  text: '#1A1A1A',
  textSecondary: '#4A4A4A',
  textMuted: '#8A8A8A',
  textLight: '#B5B5B5',
  success: '#2D6A4F',
  successLight: 'rgba(45, 106, 79, 0.08)',
  warning: '#9A7B4F',
  warningLight: 'rgba(154, 123, 79, 0.08)',
  danger: '#8B3A3A',
  dangerLight: 'rgba(139, 58, 58, 0.08)',
  purple: '#6B5B7A',
  purpleLight: 'rgba(107, 91, 122, 0.08)',
  pink: '#8B6B7A',
  pinkLight: 'rgba(139, 107, 122, 0.08)',
  teal: '#4A7A7A',
  tealLight: 'rgba(74, 122, 122, 0.08)',
  orange: '#9A6B4F',
  orangeLight: 'rgba(154, 107, 79, 0.08)',
  border: '#EBEBEB',
  borderLight: '#F5F5F5',
}

// Helpers
const formatTime = (ms: number): string => {
  const totalSeconds = Math.floor(ms / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
}

const formatHours = (ms: number): string => {
  const hours = ms / 3600000
  if (hours === 0) return '0m'
  return hours >= 1 ? `${Math.round(hours * 10) / 10}h` : `${Math.round(ms / 60000)}m`
}

const formatDateShort = (ts: number): string => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const formatDateFull = (ts: number): string => new Date(ts).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
const formatTimeOfDay = (ts: number): string => new Date(ts).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
const generateId = (): string => Date.now().toString(36) + Math.random().toString(36).substr(2)

const getWeekStart = (date: Date): Date => {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - d.getDay())
  return d
}

const getWeekEnd = (date: Date): Date => {
  const d = getWeekStart(date)
  d.setDate(d.getDate() + 6)
  d.setHours(23, 59, 59, 999)
  return d
}

const formatWeekRange = (date: Date): string => {
  const start = getWeekStart(date)
  const end = getWeekEnd(date)
  const startStr = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const endStr = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return `${startStr} - ${endStr}`
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const WEEKDAYS_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

// Storage
const STORAGE_KEY = 'tempo_app_data_v2'
const loadFromStorage = () => {
  if (typeof window === 'undefined') return null
  try {
    const data = localStorage.getItem(STORAGE_KEY)
    return data ? JSON.parse(data) : null
  } catch { return null }
}
const saveToStorage = (data: object): void => {
  if (typeof window === 'undefined') return
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)) } catch {}
}

// Icons
const Icons = {
  Timer: ({ size = 24 }: { size?: number }) => <svg width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
  Archive: ({ size = 24 }: { size?: number }) => <svg width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M21 8v13H3V8"/><path d="M1 3h22v5H1z"/><path d="M10 12h4"/></svg>,
  Target: ({ size = 24 }: { size?: number }) => <svg width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>,
  BarChart: ({ size = 24 }: { size?: number }) => <svg width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></svg>,
  Plus: ({ size = 24 }: { size?: number }) => <svg width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
  Play: ({ size = 20 }: { size?: number }) => <svg width={size} height={size} fill="currentColor" viewBox="0 0 24 24"><polygon points="5 3 19 12 5 21 5 3"/></svg>,
  Pause: ({ size = 20 }: { size?: number }) => <svg width={size} height={size} fill="currentColor" viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>,
  Check: ({ size = 20 }: { size?: number }) => <svg width={size} height={size} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>,
  X: ({ size = 20 }: { size?: number }) => <svg width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
  Trash: ({ size = 18 }: { size?: number }) => <svg width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>,
  Folder: ({ size = 16 }: { size?: number }) => <svg width={size} height={size} fill="currentColor" viewBox="0 0 24 24"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>,
  FolderPlus: ({ size = 20 }: { size?: number }) => <svg width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/></svg>,
  Search: ({ size = 18 }: { size?: number }) => <svg width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>,
  ChevronLeft: ({ size = 20 }: { size?: number }) => <svg width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6"/></svg>,
  ChevronRight: ({ size = 20 }: { size?: number }) => <svg width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>,
  ChevronDown: ({ size = 18 }: { size?: number }) => <svg width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>,
  Move: ({ size = 18 }: { size?: number }) => <svg width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M5 9l-3 3 3 3"/><path d="M9 5l3-3 3 3"/><path d="M15 19l-3 3-3-3"/><path d="M19 9l3 3-3 3"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="12" y1="2" x2="12" y2="22"/></svg>,
  History: ({ size = 18 }: { size?: number }) => <svg width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M3 3v5h5"/><path d="M3.05 13A9 9 0 1 0 6 5.3L3 8"/><path d="M12 7v5l4 2"/></svg>,
}

// Dynamic category colors
const getCategoryColor = (category: string) => {
  const colors = [
    { bg: 'rgba(26, 26, 26, 0.06)', text: '#1A1A1A', solid: '#1A1A1A' },
    { bg: 'rgba(107, 91, 122, 0.08)', text: '#6B5B7A', solid: '#6B5B7A' },
    { bg: 'rgba(139, 107, 122, 0.08)', text: '#8B6B7A', solid: '#8B6B7A' },
    { bg: 'rgba(154, 107, 79, 0.08)', text: '#9A6B4F', solid: '#9A6B4F' },
    { bg: 'rgba(45, 106, 79, 0.08)', text: '#2D6A4F', solid: '#2D6A4F' },
    { bg: 'rgba(74, 122, 122, 0.08)', text: '#4A7A7A', solid: '#4A7A7A' },
  ]
  let hash = 0
  for (let i = 0; i < category.length; i++) hash = category.charCodeAt(i) + ((hash << 5) - hash)
  return colors[Math.abs(hash) % colors.length]
}

export default function TempoApp() {
  const [activeTab, setActiveTab] = useState('timers')
  const [stopwatches, setStopwatches] = useState<Stopwatch[]>([])
  const [archive, setArchive] = useState<TimeRecord[]>([])
  const [folders, setFolders] = useState<Folder[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [goalPages, setGoalPages] = useState<GoalPage[]>([{ id: 'default', title: 'My Goals' }])
  const [activeGoalPage, setActiveGoalPage] = useState(0)
  const [weeklySnapshots, setWeeklySnapshots] = useState<WeeklyGoalSnapshot[]>([])
  const [customCategories, setCustomCategories] = useState<string[]>(['Deep Work', 'Learning', 'Creative', 'Meetings', 'Health', 'Personal'])
  const [isLoaded, setIsLoaded] = useState(false)

  // Modals
  const [nameModal, setNameModal] = useState<{ open: boolean; name: string; category: string }>({ open: false, name: '', category: '' })
  const [confirmModal, setConfirmModal] = useState<ConfirmModal>({ open: false, title: '', message: '', onConfirm: () => {} })
  const [goalModalOpen, setGoalModalOpen] = useState(false)
  const [goalForm, setGoalForm] = useState<{ name: string; category: string; hours: string; period: 'daily' | 'weekly' | 'monthly' }>({ name: '', category: '', hours: '', period: 'weekly' })
  const [folderModalOpen, setFolderModalOpen] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [manualEntryModal, setManualEntryModal] = useState(false)
  const [manualEntry, setManualEntry] = useState({ name: '', category: '', hours: '', minutes: '', summary: '', date: new Date().toISOString().split('T')[0] })
  const [moveModalOpen, setMoveModalOpen] = useState(false)
  const [recordToMove, setRecordToMove] = useState<TimeRecord | null>(null)
  const [editRecordModal, setEditRecordModal] = useState<TimeRecord | null>(null)
  const [dayDetailModal, setDayDetailModal] = useState<Date | null>(null)
  const [goalHistoryModal, setGoalHistoryModal] = useState(false)
  const [goalPageEditModal, setGoalPageEditModal] = useState(false)
  const [newPageTitle, setNewPageTitle] = useState('')

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null)
  const [insightsWeek, setInsightsWeek] = useState(new Date())
  const [insightsMonth, setInsightsMonth] = useState(new Date())
  const [, forceUpdate] = useState(0)

  const goalPagesRef = useRef<HTMLDivElement>(null)

  // Load data
  useEffect(() => {
    const saved = loadFromStorage()
    if (saved) {
      setStopwatches(saved.stopwatches || [])
      setArchive(saved.archive || [])
      setFolders(saved.folders || [])
      setGoals(saved.goals || [])
      setGoalPages(saved.goalPages || [{ id: 'default', title: 'My Goals' }])
      setWeeklySnapshots(saved.weeklySnapshots || [])
      setCustomCategories(saved.customCategories || ['Deep Work', 'Learning', 'Creative', 'Meetings', 'Health', 'Personal'])
    }
    setIsLoaded(true)
  }, [])

  // Save data
  useEffect(() => {
    if (isLoaded) saveToStorage({ stopwatches, archive, folders, goals, goalPages, weeklySnapshots, customCategories })
  }, [stopwatches, archive, folders, goals, goalPages, weeklySnapshots, customCategories, isLoaded])

  // Timer tick
  useEffect(() => {
    const interval = setInterval(() => forceUpdate(n => n + 1), 100)
    return () => clearInterval(interval)
  }, [])

  // Weekly snapshot
  useEffect(() => {
    if (!isLoaded) return
    const now = new Date()
    const weekStart = getWeekStart(now)
    const weekKey = weekStart.toISOString().split('T')[0]
    const existing = weeklySnapshots.find(s => s.weekStart === weekKey)
    if (!existing && goals.length > 0) {
      const snapshot: WeeklyGoalSnapshot = {
        weekStart: weekKey,
        goals: goals.map(g => {
          const progress = getGoalProgress(g)
          return { goalId: g.id, name: g.name, target: g.hours, achieved: progress.current, period: g.period }
        })
      }
      setWeeklySnapshots(prev => [...prev, snapshot])
    }
  }, [isLoaded, goals])

  const getElapsed = (sw: Stopwatch): number => sw.running ? sw.elapsed + (Date.now() - sw.startTime) : sw.elapsed

  // Start new timer with name prompt
  const promptNewTimer = () => setNameModal({ open: true, name: '', category: '' })

  const startTimer = () => {
    if (!nameModal.name.trim()) return
    const newCategory = nameModal.category.trim()
    if (newCategory && !customCategories.includes(newCategory)) {
      setCustomCategories(prev => [...prev, newCategory])
    }
    setStopwatches(prev => [...prev, { 
      id: generateId(), 
      name: nameModal.name.trim(), 
      category: newCategory,
      startTime: Date.now(), 
      elapsed: 0, 
      running: true 
    }])
    setNameModal({ open: false, name: '', category: '' })
  }

  const toggleStopwatch = (id: string) => setStopwatches(prev => prev.map(sw => {
    if (sw.id !== id) return sw
    return sw.running 
      ? { ...sw, elapsed: sw.elapsed + (Date.now() - sw.startTime), running: false }
      : { ...sw, startTime: Date.now(), running: true }
  }))

  const saveStopwatch = (id: string) => {
    const sw = stopwatches.find(s => s.id === id)
    if (!sw) return
    const elapsed = getElapsed(sw)
    setArchive(prev => [{ 
      id: generateId(), 
      duration: elapsed, 
      startedAt: Date.now() - elapsed, 
      endedAt: Date.now(),
      name: sw.name,
      category: sw.category
    }, ...prev])
    setStopwatches(prev => prev.filter(s => s.id !== id))
  }

  const confirmDeleteStopwatch = (id: string) => {
    setConfirmModal({
      open: true,
      title: 'Delete Timer',
      message: 'Are you sure you want to delete this timer? This cannot be undone.',
      onConfirm: () => {
        setStopwatches(prev => prev.filter(s => s.id !== id))
        setConfirmModal(prev => ({ ...prev, open: false }))
      }
    })
  }

  const confirmDeleteRecord = (id: string) => {
    setConfirmModal({
      open: true,
      title: 'Delete Record',
      message: 'Are you sure you want to delete this time record? This cannot be undone.',
      onConfirm: () => {
        setArchive(prev => prev.filter(r => r.id !== id))
        setConfirmModal(prev => ({ ...prev, open: false }))
      }
    })
  }

  const confirmDeleteGoal = (id: string) => {
    setConfirmModal({
      open: true,
      title: 'Delete Goal',
      message: 'Are you sure you want to delete this goal? This cannot be undone.',
      onConfirm: () => {
        setGoals(prev => prev.filter(g => g.id !== id))
        setConfirmModal(prev => ({ ...prev, open: false }))
      }
    })
  }

  const confirmDeleteFolder = (id: string) => {
    setConfirmModal({
      open: true,
      title: 'Delete Folder',
      message: 'Are you sure you want to delete this folder? Records will be moved out.',
      onConfirm: () => {
        setFolders(prev => prev.filter(f => f.id !== id))
        setArchive(prev => prev.map(r => r.folderId === id ? { ...r, folderId: '' } : r))
        if (selectedFolderId === id) setSelectedFolderId(null)
        setConfirmModal(prev => ({ ...prev, open: false }))
      }
    })
  }

  const openMoveModal = (record: TimeRecord) => {
    setRecordToMove(record)
    setMoveModalOpen(true)
  }

  const moveRecordToFolder = (folderId: string | null) => {
    if (!recordToMove) return
    setArchive(prev => prev.map(r => r.id === recordToMove.id ? { ...r, folderId: folderId || '' } : r))
    setMoveModalOpen(false)
    setRecordToMove(null)
  }

  const addManualEntry = () => {
    const hours = parseFloat(manualEntry.hours) || 0
    const minutes = parseFloat(manualEntry.minutes) || 0
    const duration = (hours * 60 + minutes) * 60 * 1000
    if (duration <= 0 || !manualEntry.name.trim()) return
    const newCategory = manualEntry.category.trim()
    if (newCategory && !customCategories.includes(newCategory)) {
      setCustomCategories(prev => [...prev, newCategory])
    }
    const entryDate = new Date(manualEntry.date)
    entryDate.setHours(12, 0, 0, 0)
    setArchive(prev => [{ 
      id: generateId(), 
      duration, 
      startedAt: entryDate.getTime() - duration, 
      endedAt: entryDate.getTime(), 
      name: manualEntry.name.trim(), 
      category: newCategory, 
      summary: manualEntry.summary 
    }, ...prev].sort((a, b) => b.endedAt - a.endedAt))
    setManualEntryModal(false)
    setManualEntry({ name: '', category: '', hours: '', minutes: '', summary: '', date: new Date().toISOString().split('T')[0] })
  }

  const createFolder = () => {
    if (!newFolderName.trim()) return
    const folderColors = [Colors.primary, Colors.purple, Colors.pink, Colors.teal, Colors.orange, Colors.success]
    setFolders(prev => [...prev, { id: generateId(), name: newFolderName.trim(), color: folderColors[prev.length % 6] }])
    setNewFolderName('')
  }

  const addGoal = () => {
    if (!goalForm.name || !goalForm.hours) return
    const newCategory = goalForm.category.trim()
    if (newCategory && !customCategories.includes(newCategory)) {
      setCustomCategories(prev => [...prev, newCategory])
    }
    const currentPage = goalPages[activeGoalPage]
    setGoals(prev => [...prev, { 
      id: generateId(), 
      name: goalForm.name, 
      category: newCategory, 
      hours: parseFloat(goalForm.hours), 
      period: goalForm.period,
      pageId: currentPage.id
    }])
    setGoalModalOpen(false)
    setGoalForm({ name: '', category: '', hours: '', period: 'weekly' })
  }

  const getGoalProgress = (goal: Goal) => {
    const now = new Date()
    let start: Date
    if (goal.period === 'daily') { start = new Date(now); start.setHours(0,0,0,0) }
    else if (goal.period === 'weekly') { start = getWeekStart(now) }
    else { start = new Date(now.getFullYear(), now.getMonth(), 1) }
    const periodRecords = archive.filter(r => (!goal.category || r.category === goal.category) && r.endedAt >= start.getTime())
    const totalHours = periodRecords.reduce((sum, r) => sum + r.duration, 0) / 3600000
    return { progress: Math.min(totalHours / goal.hours, 1), current: totalHours }
  }

  const addGoalPage = () => {
    if (goalPages.length >= 5) return
    const newPage = { id: generateId(), title: newPageTitle.trim() || `Goals ${goalPages.length + 1}` }
    setGoalPages(prev => [...prev, newPage])
    setActiveGoalPage(goalPages.length)
    setNewPageTitle('')
    setGoalPageEditModal(false)
  }

  const updateGoalPageTitle = (id: string, title: string) => {
    setGoalPages(prev => prev.map(p => p.id === id ? { ...p, title } : p))
  }

  const confirmDeleteGoalPage = (id: string) => {
    if (goalPages.length <= 1) return
    setConfirmModal({
      open: true,
      title: 'Delete Goal Page',
      message: 'Are you sure? All goals on this page will be deleted.',
      onConfirm: () => {
        setGoals(prev => prev.filter(g => g.pageId !== id))
        setGoalPages(prev => prev.filter(p => p.id !== id))
        setActiveGoalPage(0)
        setConfirmModal(prev => ({ ...prev, open: false }))
        setGoalPageEditModal(false)
      }
    })
  }

  const filteredArchive = useMemo(() => {
    let records = [...archive].sort((a, b) => b.endedAt - a.endedAt)
    if (selectedFolderId) records = records.filter(r => r.folderId === selectedFolderId)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      records = records.filter(r => r.name?.toLowerCase().includes(q) || r.category?.toLowerCase().includes(q) || r.summary?.toLowerCase().includes(q))
    }
    return records
  }, [archive, selectedFolderId, searchQuery])

  // Week bar chart data
  const weekBarData = useMemo(() => {
    const weekStart = getWeekStart(insightsWeek)
    const days: { date: Date; total: number; byCategory: Record<string, number> }[] = []
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart)
      d.setDate(d.getDate() + i)
      const dayStart = new Date(d); dayStart.setHours(0,0,0,0)
      const dayEnd = new Date(d); dayEnd.setHours(23,59,59,999)
      const dayRecords = archive.filter(r => r.endedAt >= dayStart.getTime() && r.endedAt <= dayEnd.getTime())
      const byCategory: Record<string, number> = {}
      dayRecords.forEach(r => {
        const cat = r.category || 'Uncategorized'
        byCategory[cat] = (byCategory[cat] || 0) + r.duration
      })
      days.push({ date: d, total: dayRecords.reduce((s, r) => s + r.duration, 0), byCategory })
    }
    return days
  }, [archive, insightsWeek])

  const maxWeekHours = Math.max(...weekBarData.map(d => d.total / 3600000), 1)

  const getRecordsForDay = (date: Date): TimeRecord[] => {
    const start = new Date(date); start.setHours(0,0,0,0)
    const end = new Date(date); end.setHours(23,59,59,999)
    return archive.filter(r => r.endedAt >= start.getTime() && r.endedAt <= end.getTime())
  }

  const getCalendarDays = (date: Date): (Date | null)[] => {
    const year = date.getFullYear()
    const month = date.getMonth()
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    const days: (Date | null)[] = []
    for (let i = 0; i < firstDay.getDay(); i++) days.push(null)
    for (let i = 1; i <= lastDay.getDate(); i++) days.push(new Date(year, month, i))
    return days
  }

  const calendarDays = useMemo(() => getCalendarDays(insightsMonth), [insightsMonth])
  const getDayTotal = (date: Date | null): number => date ? getRecordsForDay(date).reduce((sum, r) => sum + r.duration, 0) : 0

  const currentPageGoals = useMemo(() => {
    const currentPage = goalPages[activeGoalPage]
    return goals.filter(g => g.pageId === currentPage?.id)
  }, [goals, goalPages, activeGoalPage])

  const tabs = [
    { id: 'timers', icon: Icons.Timer, label: 'Timers' },
    { id: 'archive', icon: Icons.Archive, label: 'Archive' },
    { id: 'goals', icon: Icons.Target, label: 'Goals' },
    { id: 'insights', icon: Icons.BarChart, label: 'Insights' },
  ]

  const buttonStyle: React.CSSProperties = { border: 'none', cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s ease', WebkitTapHighlightColor: 'transparent' }
  const cardStyle: React.CSSProperties = { background: Colors.bg, borderRadius: 16, border: `1px solid ${Colors.border}`, overflow: 'hidden' }
  const inputStyle: React.CSSProperties = { width: '100%', padding: '14px 16px', background: Colors.bgSecondary, border: `1px solid ${Colors.border}`, borderRadius: 12, color: Colors.text, fontSize: 16, fontFamily: 'inherit', boxSizing: 'border-box', outline: 'none' }
  const modalOverlay: React.CSSProperties = { position: 'fixed', inset: 0, background: 'rgba(250, 250, 250, 0.9)', backdropFilter: 'blur(20px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 100 }
  const modalContent: React.CSSProperties = { background: Colors.bg, borderRadius: '24px 24px 0 0', width: '100%', maxWidth: 480, maxHeight: '90vh', overflow: 'auto', boxShadow: '0 -4px 40px rgba(0, 0, 0, 0.08)' }

  if (!isLoaded) {
    return (
      <div style={{ background: Colors.bgSecondary, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, sans-serif' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, background: Colors.primary, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', color: '#fff' }}>
            <Icons.Timer size={24} />
          </div>
          <div style={{ color: Colors.textMuted, fontSize: 15 }}>Loading...</div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ background: Colors.bgSecondary, minHeight: '100vh', maxWidth: 480, margin: '0 auto', fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, sans-serif', color: Colors.text, WebkitFontSmoothing: 'antialiased' }}>
      
      {/* Header */}
      <div style={{ background: Colors.bg, borderBottom: `1px solid ${Colors.border}`, padding: '56px 24px 20px', position: 'sticky', top: 0, zIndex: 50 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0, letterSpacing: '-0.5px' }}>
              {activeTab === 'timers' ? 'Timers' : activeTab === 'archive' ? 'Archive' : activeTab === 'goals' ? goalPages[activeGoalPage]?.title : 'Insights'}
            </h1>
          </div>
          {activeTab === 'timers' && (
            <button onClick={promptNewTimer} style={{ ...buttonStyle, width: 44, height: 44, borderRadius: 22, background: Colors.primary, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icons.Plus size={22} />
            </button>
          )}
          {activeTab === 'archive' && (
            <button onClick={() => setFolderModalOpen(true)} style={{ ...buttonStyle, width: 44, height: 44, borderRadius: 12, background: Colors.bgSecondary, color: Colors.primary, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${Colors.border}` }}>
              <Icons.FolderPlus size={20} />
            </button>
          )}
          {activeTab === 'goals' && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => setGoalHistoryModal(true)} style={{ ...buttonStyle, width: 44, height: 44, borderRadius: 12, background: Colors.bgSecondary, color: Colors.textMuted, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${Colors.border}` }}>
                <Icons.History size={20} />
              </button>
              <button onClick={() => setGoalModalOpen(true)} style={{ ...buttonStyle, width: 44, height: 44, borderRadius: 22, background: Colors.primary, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icons.Plus size={22} />
              </button>
            </div>
          )}
          {activeTab === 'insights' && (
            <button onClick={() => setManualEntryModal(true)} style={{ ...buttonStyle, width: 44, height: 44, borderRadius: 22, background: Colors.primary, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icons.Plus size={22} />
            </button>
          )}
        </div>

        {/* Goal page tabs */}
        {activeTab === 'goals' && goalPages.length > 1 && (
          <div style={{ display: 'flex', gap: 8, marginTop: 16, overflowX: 'auto', paddingBottom: 4 }}>
            {goalPages.map((page, idx) => (
              <button key={page.id} onClick={() => setActiveGoalPage(idx)} style={{ ...buttonStyle, padding: '8px 16px', borderRadius: 20, background: activeGoalPage === idx ? Colors.primary : Colors.bgSecondary, color: activeGoalPage === idx ? '#fff' : Colors.textMuted, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', border: `1px solid ${activeGoalPage === idx ? Colors.primary : Colors.border}` }}>
                {page.title}
              </button>
            ))}
            {goalPages.length < 5 && (
              <button onClick={() => setGoalPageEditModal(true)} style={{ ...buttonStyle, padding: '8px 12px', borderRadius: 20, background: Colors.bgSecondary, color: Colors.textMuted, fontSize: 13, border: `1px solid ${Colors.border}` }}>
                <Icons.Plus size={16} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Content */}
      <div style={{ padding: '20px 20px 120px' }}>
        
        {/* TIMERS TAB */}
        {activeTab === 'timers' && (
          stopwatches.length === 0 ? (
            <div style={{ ...cardStyle, padding: '80px 40px', textAlign: 'center', marginTop: 20 }}>
              <div style={{ width: 72, height: 72, borderRadius: 20, background: Colors.primaryGlow, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px', color: Colors.primary }}>
                <Icons.Timer size={32} />
              </div>
              <h3 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 8px' }}>No active timers</h3>
              <p style={{ fontSize: 14, color: Colors.textMuted, margin: 0 }}>Tap + to start tracking</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {stopwatches.map(sw => {
                const elapsed = getElapsed(sw)
                const cc = sw.category ? getCategoryColor(sw.category) : null
                return (
                  <div key={sw.id} style={cardStyle}>
                    <div style={{ padding: 20 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                        <div>
                          <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>{sw.name}</div>
                          {sw.category && (
                            <span style={{ display: 'inline-block', padding: '4px 10px', borderRadius: 6, background: cc?.bg, color: cc?.text, fontSize: 12, fontWeight: 500 }}>{sw.category}</span>
                          )}
                        </div>
                        <button onClick={() => confirmDeleteStopwatch(sw.id)} style={{ ...buttonStyle, background: 'none', color: Colors.textLight, padding: 4 }}>
                          <Icons.X size={18} />
                        </button>
                      </div>
                      <div style={{ fontSize: 48, fontWeight: 300, fontVariantNumeric: 'tabular-nums', fontFamily: 'SF Mono, Menlo, monospace', marginBottom: 20, color: sw.running ? Colors.primary : Colors.text }}>
                        {formatTime(elapsed)}
                      </div>
                      <div style={{ display: 'flex', gap: 10 }}>
                        <button onClick={() => toggleStopwatch(sw.id)} style={{ ...buttonStyle, flex: 1, height: 52, borderRadius: 14, background: sw.running ? Colors.bgSecondary : Colors.primary, color: sw.running ? Colors.text : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 15, fontWeight: 600, border: `1px solid ${sw.running ? Colors.border : Colors.primary}` }}>
                          {sw.running ? <><Icons.Pause size={18} /> Pause</> : <><Icons.Play size={18} /> Resume</>}
                        </button>
                        <button onClick={() => saveStopwatch(sw.id)} style={{ ...buttonStyle, width: 52, height: 52, borderRadius: 14, background: Colors.success, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Icons.Check size={22} />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )
        )}

        {/* ARCHIVE TAB */}
        {activeTab === 'archive' && (
          <div>
            {/* Search */}
            <div style={{ position: 'relative', marginBottom: 16 }}>
              <Icons.Search size={18} />
              <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search records..." style={{ ...inputStyle, paddingLeft: 44 }} />
              <div style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: Colors.textMuted, pointerEvents: 'none' }}><Icons.Search size={18} /></div>
            </div>

            {/* Folders */}
            {folders.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
                  <button onClick={() => setSelectedFolderId(null)} style={{ ...buttonStyle, padding: '10px 16px', borderRadius: 12, background: !selectedFolderId ? Colors.primary : Colors.bg, color: !selectedFolderId ? '#fff' : Colors.text, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', border: `1px solid ${!selectedFolderId ? Colors.primary : Colors.border}` }}>All</button>
                  {folders.map(folder => (
                    <button key={folder.id} onClick={() => setSelectedFolderId(folder.id)} style={{ ...buttonStyle, padding: '10px 16px', borderRadius: 12, background: selectedFolderId === folder.id ? folder.color : Colors.bg, color: selectedFolderId === folder.id ? '#fff' : Colors.text, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', border: `1px solid ${selectedFolderId === folder.id ? folder.color : Colors.border}` }}>{folder.name}</button>
                  ))}
                </div>
              </div>
            )}

            {/* Records */}
            {filteredArchive.length === 0 ? (
              <div style={{ ...cardStyle, padding: '60px 40px', textAlign: 'center' }}>
                <p style={{ fontSize: 14, color: Colors.textMuted, margin: 0 }}>No records yet</p>
              </div>
            ) : (
              <div style={cardStyle}>
                {filteredArchive.map((record, idx) => {
                  const cc = record.category ? getCategoryColor(record.category) : null
                  return (
                    <div key={record.id}>
                      <div style={{ padding: 16 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>{record.name || 'Untitled'}</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              {record.category && (
                                <span style={{ padding: '3px 8px', borderRadius: 5, background: cc?.bg, color: cc?.text, fontSize: 11, fontWeight: 500 }}>{record.category}</span>
                              )}
                              <span style={{ fontSize: 12, color: Colors.textMuted }}>{formatDateShort(record.endedAt)} · {formatTimeOfDay(record.endedAt)}</span>
                            </div>
                          </div>
                          <div style={{ fontSize: 18, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{formatHours(record.duration)}</div>
                        </div>
                        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                          <button onClick={() => openMoveModal(record)} style={{ ...buttonStyle, padding: '8px 12px', borderRadius: 8, background: Colors.bgSecondary, color: Colors.textMuted, fontSize: 12, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 4, border: `1px solid ${Colors.border}` }}>
                            <Icons.Folder size={14} /> Move
                          </button>
                          <button onClick={() => setEditRecordModal(record)} style={{ ...buttonStyle, padding: '8px 12px', borderRadius: 8, background: Colors.bgSecondary, color: Colors.textMuted, fontSize: 12, fontWeight: 500, border: `1px solid ${Colors.border}` }}>
                            Edit
                          </button>
                          <button onClick={() => confirmDeleteRecord(record.id)} style={{ ...buttonStyle, padding: '8px 12px', borderRadius: 8, background: Colors.dangerLight, color: Colors.danger, fontSize: 12, fontWeight: 500, border: 'none' }}>
                            <Icons.Trash size={14} />
                          </button>
                        </div>
                      </div>
                      {idx < filteredArchive.length - 1 && <div style={{ height: 1, background: Colors.borderLight, marginLeft: 16 }} />}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* GOALS TAB */}
        {activeTab === 'goals' && (
          <div>
            {goalPages.length === 1 && (
              <button onClick={() => setGoalPageEditModal(true)} style={{ ...buttonStyle, width: '100%', padding: 14, marginBottom: 16, borderRadius: 12, background: Colors.bgSecondary, color: Colors.textMuted, fontSize: 14, border: `1px solid ${Colors.border}` }}>
                + Add Goal Page (up to 5)
              </button>
            )}

            {currentPageGoals.length === 0 ? (
              <div style={{ ...cardStyle, padding: '60px 40px', textAlign: 'center' }}>
                <div style={{ width: 64, height: 64, borderRadius: 16, background: Colors.primaryGlow, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', color: Colors.primary }}>
                  <Icons.Target size={28} />
                </div>
                <h3 style={{ fontSize: 17, fontWeight: 600, margin: '0 0 8px' }}>No goals yet</h3>
                <p style={{ fontSize: 14, color: Colors.textMuted, margin: 0 }}>Create a goal to track your progress</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {currentPageGoals.map(goal => {
                  const { progress, current } = getGoalProgress(goal)
                  const cc = goal.category ? getCategoryColor(goal.category) : { solid: Colors.primary, bg: Colors.primaryGlow, text: Colors.primary }
                  const isComplete = progress >= 1
                  return (
                    <div key={goal.id} style={cardStyle}>
                      <div style={{ padding: 20 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                          <div>
                            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>{goal.name}</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              {goal.category && <span style={{ padding: '3px 8px', borderRadius: 5, background: cc.bg, color: cc.text, fontSize: 11, fontWeight: 500 }}>{goal.category}</span>}
                              <span style={{ fontSize: 12, color: Colors.textMuted, textTransform: 'capitalize' }}>{goal.period}</span>
                            </div>
                          </div>
                          <button onClick={() => confirmDeleteGoal(goal.id)} style={{ ...buttonStyle, background: 'none', color: Colors.textLight, padding: 4 }}>
                            <Icons.Trash size={16} />
                          </button>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 12 }}>
                          <span style={{ fontSize: 32, fontWeight: 600, color: isComplete ? Colors.success : Colors.text }}>{Math.round(current * 10) / 10}</span>
                          <span style={{ fontSize: 14, color: Colors.textMuted }}>/ {goal.hours}h</span>
                        </div>
                        <div style={{ height: 8, background: Colors.bgTertiary, borderRadius: 4, overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${progress * 100}%`, background: isComplete ? Colors.success : cc.solid, borderRadius: 4, transition: 'width 0.3s ease' }} />
                        </div>
                        {isComplete && <div style={{ marginTop: 12, fontSize: 13, color: Colors.success, fontWeight: 500 }}>✓ Goal achieved!</div>}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* INSIGHTS TAB */}
        {activeTab === 'insights' && (
          <div>
            {/* Week Navigation */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <button onClick={() => setInsightsWeek(d => { const n = new Date(d); n.setDate(n.getDate() - 7); return n })} style={{ ...buttonStyle, width: 40, height: 40, borderRadius: 10, background: Colors.bgSecondary, color: Colors.text, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${Colors.border}` }}>
                <Icons.ChevronLeft size={20} />
              </button>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 16, fontWeight: 600 }}>{formatWeekRange(insightsWeek)}</div>
                <div style={{ fontSize: 12, color: Colors.textMuted }}>Weekly Overview</div>
              </div>
              <button onClick={() => setInsightsWeek(d => { const n = new Date(d); n.setDate(n.getDate() + 7); return n })} style={{ ...buttonStyle, width: 40, height: 40, borderRadius: 10, background: Colors.bgSecondary, color: Colors.text, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${Colors.border}` }}>
                <Icons.ChevronRight size={20} />
              </button>
            </div>

            {/* Bar Chart */}
            <div style={{ ...cardStyle, padding: 20, marginBottom: 20 }}>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 16 }}>Time by Day</div>
              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: 160, gap: 8 }}>
                {weekBarData.map((day, idx) => {
                  const hours = day.total / 3600000
                  const heightPct = maxWeekHours > 0 ? (hours / maxWeekHours) * 100 : 0
                  const categories = Object.entries(day.byCategory)
                  const isToday = day.date.toDateString() === new Date().toDateString()
                  return (
                    <div key={idx} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%' }}>
                      <div style={{ flex: 1, width: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
                        <button onClick={() => setDayDetailModal(day.date)} style={{ ...buttonStyle, width: '100%', minHeight: Math.max(heightPct, 4) + '%', background: Colors.primary, borderRadius: 6, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', overflow: 'hidden', border: isToday ? `2px solid ${Colors.success}` : 'none' }}>
                          {categories.map(([cat, ms], i) => {
                            const catPct = (ms / day.total) * 100
                            const cc = getCategoryColor(cat)
                            return <div key={i} style={{ width: '100%', height: catPct + '%', background: cc.solid, minHeight: 2 }} />
                          })}
                        </button>
                      </div>
                      <div style={{ marginTop: 8, fontSize: 11, color: isToday ? Colors.primary : Colors.textMuted, fontWeight: isToday ? 600 : 400 }}>{WEEKDAYS[idx]}</div>
                      <div style={{ fontSize: 10, color: Colors.textLight }}>{hours > 0 ? `${Math.round(hours * 10) / 10}h` : '-'}</div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Calendar */}
            <div style={{ ...cardStyle, padding: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <button onClick={() => setInsightsMonth(d => new Date(d.getFullYear(), d.getMonth() - 1, 1))} style={{ ...buttonStyle, background: 'none', color: Colors.textMuted, padding: 4 }}>
                  <Icons.ChevronLeft size={20} />
                </button>
                <div style={{ fontSize: 16, fontWeight: 600 }}>
                  {insightsMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                </div>
                <button onClick={() => setInsightsMonth(d => new Date(d.getFullYear(), d.getMonth() + 1, 1))} style={{ ...buttonStyle, background: 'none', color: Colors.textMuted, padding: 4 }}>
                  <Icons.ChevronRight size={20} />
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginBottom: 8 }}>
                {WEEKDAYS_SHORT.map(d => <div key={d} style={{ textAlign: 'center', fontSize: 11, color: Colors.textMuted, fontWeight: 600, padding: 4 }}>{d}</div>)}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
                {calendarDays.map((day, idx) => {
                  if (!day) return <div key={idx} />
                  const total = getDayTotal(day)
                  const hours = total / 3600000
                  const isToday = day.toDateString() === new Date().toDateString()
                  const opacity = hours > 0 ? Math.min(0.2 + hours * 0.15, 1) : 0
                  return (
                    <button key={idx} onClick={() => setDayDetailModal(day)} style={{ ...buttonStyle, aspectRatio: '1', borderRadius: 8, background: hours > 0 ? `rgba(26, 26, 26, ${opacity})` : Colors.bgSecondary, color: hours > 0 ? '#fff' : Colors.text, fontSize: 12, fontWeight: isToday ? 700 : 400, border: isToday ? `2px solid ${Colors.primary}` : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {day.getDate()}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tab Bar */}
      <div style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 480, background: Colors.bg, borderTop: `1px solid ${Colors.border}`, display: 'flex', padding: '8px 8px 28px' }}>
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{ ...buttonStyle, flex: 1, background: 'none', color: activeTab === tab.id ? Colors.primary : Colors.textMuted, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '8px 0' }}>
            <tab.icon size={22} />
            <span style={{ fontSize: 10, fontWeight: 600 }}>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* MODALS */}

      {/* Name Input Modal (before starting timer) */}
      {nameModal.open && (
        <div style={modalOverlay}>
          <div style={modalContent}>
            <div style={{ padding: '16px 0 8px', display: 'flex', justifyContent: 'center' }}><div style={{ width: 40, height: 4, borderRadius: 2, background: Colors.border }} /></div>
            <div style={{ padding: '0 24px 40px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>New Timer</h2>
                <button onClick={() => setNameModal({ open: false, name: '', category: '' })} style={{ ...buttonStyle, background: Colors.bgSecondary, width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: Colors.textMuted }}><Icons.X size={18} /></button>
              </div>
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', fontSize: 13, color: Colors.textMuted, marginBottom: 8, fontWeight: 600 }}>What are you working on?</label>
                <input value={nameModal.name} onChange={e => setNameModal(prev => ({ ...prev, name: e.target.value }))} placeholder="e.g. Deep work session" style={inputStyle} autoFocus onKeyDown={e => e.key === 'Enter' && startTimer()} />
              </div>
              <div style={{ marginBottom: 24 }}>
                <label style={{ display: 'block', fontSize: 13, color: Colors.textMuted, marginBottom: 8, fontWeight: 600 }}>Category (type or select)</label>
                <input value={nameModal.category} onChange={e => setNameModal(prev => ({ ...prev, category: e.target.value }))} placeholder="Type a category..." style={{ ...inputStyle, marginBottom: 12 }} />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {customCategories.map(cat => {
                    const cc = getCategoryColor(cat)
                    return <button key={cat} onClick={() => setNameModal(prev => ({ ...prev, category: cat }))} style={{ ...buttonStyle, padding: '8px 14px', borderRadius: 8, background: nameModal.category === cat ? cc.solid : cc.bg, color: nameModal.category === cat ? '#fff' : cc.text, fontSize: 13, fontWeight: 500, border: 'none' }}>{cat}</button>
                  })}
                </div>
              </div>
              <button onClick={startTimer} disabled={!nameModal.name.trim()} style={{ ...buttonStyle, width: '100%', padding: 16, background: !nameModal.name.trim() ? Colors.bgTertiary : Colors.primary, borderRadius: 14, color: !nameModal.name.trim() ? Colors.textMuted : '#fff', fontSize: 16, fontWeight: 600 }}>Start Timer</button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {confirmModal.open && (
        <div style={{ ...modalOverlay, alignItems: 'center' }}>
          <div style={{ background: Colors.bg, borderRadius: 20, width: '90%', maxWidth: 340, overflow: 'hidden', boxShadow: '0 8px 40px rgba(0, 0, 0, 0.1)' }}>
            <div style={{ padding: 24, textAlign: 'center' }}>
              <h3 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 8px' }}>{confirmModal.title}</h3>
              <p style={{ fontSize: 14, color: Colors.textMuted, margin: 0 }}>{confirmModal.message}</p>
            </div>
            <div style={{ display: 'flex', borderTop: `1px solid ${Colors.border}` }}>
              <button onClick={() => setConfirmModal(prev => ({ ...prev, open: false }))} style={{ ...buttonStyle, flex: 1, padding: 16, background: 'none', color: Colors.text, fontSize: 15, fontWeight: 600, borderRight: `1px solid ${Colors.border}` }}>Cancel</button>
              <button onClick={confirmModal.onConfirm} style={{ ...buttonStyle, flex: 1, padding: 16, background: 'none', color: Colors.danger, fontSize: 15, fontWeight: 600 }}>Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* Move to Folder Modal */}
      {moveModalOpen && (
        <div style={{ ...modalOverlay, alignItems: 'center' }}>
          <div style={{ background: Colors.bg, borderRadius: 20, width: '90%', maxWidth: 340, overflow: 'hidden', boxShadow: '0 8px 40px rgba(0, 0, 0, 0.08)' }}>
            <div style={{ padding: 20, borderBottom: `1px solid ${Colors.border}` }}>
              <h3 style={{ fontSize: 17, fontWeight: 600, margin: 0, textAlign: 'center' }}>Move to folder</h3>
            </div>
            <div style={{ maxHeight: 300, overflow: 'auto' }}>
              <button onClick={() => moveRecordToFolder(null)} style={{ ...buttonStyle, width: '100%', padding: '16px 20px', background: 'transparent', color: Colors.text, display: 'flex', alignItems: 'center', gap: 14, borderBottom: `1px solid ${Colors.borderLight}`, textAlign: 'left' }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: Colors.bgSecondary, display: 'flex', alignItems: 'center', justifyContent: 'center', color: Colors.textMuted }}><Icons.X size={16} /></div>
                <span style={{ fontWeight: 500 }}>No folder</span>
                {!recordToMove?.folderId && <span style={{ marginLeft: 'auto', color: Colors.primary }}><Icons.Check size={18} /></span>}
              </button>
              {folders.map(folder => (
                <button key={folder.id} onClick={() => moveRecordToFolder(folder.id)} style={{ ...buttonStyle, width: '100%', padding: '16px 20px', background: 'transparent', color: Colors.text, display: 'flex', alignItems: 'center', gap: 14, borderBottom: `1px solid ${Colors.borderLight}`, textAlign: 'left' }}>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: `${folder.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: folder.color }}><Icons.Folder size={16} /></div>
                  <span style={{ fontWeight: 500 }}>{folder.name}</span>
                  {recordToMove?.folderId === folder.id && <span style={{ marginLeft: 'auto', color: Colors.primary }}><Icons.Check size={18} /></span>}
                </button>
              ))}
            </div>
            <div style={{ padding: 16 }}>
              <button onClick={() => { setMoveModalOpen(false); setRecordToMove(null) }} style={{ ...buttonStyle, width: '100%', padding: 14, background: Colors.bgSecondary, borderRadius: 12, color: Colors.text, fontSize: 15, fontWeight: 600, border: `1px solid ${Colors.border}` }}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Goal Modal */}
      {goalModalOpen && (
        <div style={modalOverlay}>
          <div style={modalContent}>
            <div style={{ padding: '16px 0 8px', display: 'flex', justifyContent: 'center' }}><div style={{ width: 40, height: 4, borderRadius: 2, background: Colors.border }} /></div>
            <div style={{ padding: '0 24px 40px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>Create Goal</h2>
                <button onClick={() => setGoalModalOpen(false)} style={{ ...buttonStyle, background: Colors.bgSecondary, width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: Colors.textMuted }}><Icons.X size={18} /></button>
              </div>
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', fontSize: 13, color: Colors.textMuted, marginBottom: 8, fontWeight: 600 }}>Goal name</label>
                <input value={goalForm.name} onChange={e => setGoalForm({ ...goalForm, name: e.target.value })} placeholder="e.g. Weekly deep work" style={inputStyle} />
              </div>
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', fontSize: 13, color: Colors.textMuted, marginBottom: 8, fontWeight: 600 }}>Category (type or select)</label>
                <input value={goalForm.category} onChange={e => setGoalForm({ ...goalForm, category: e.target.value })} placeholder="Type a category..." style={{ ...inputStyle, marginBottom: 12 }} />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button onClick={() => setGoalForm({ ...goalForm, category: '' })} style={{ ...buttonStyle, padding: '8px 14px', borderRadius: 8, background: !goalForm.category ? Colors.primary : Colors.bgSecondary, color: !goalForm.category ? '#fff' : Colors.text, fontSize: 13, fontWeight: 500, border: `1px solid ${!goalForm.category ? Colors.primary : Colors.border}` }}>All</button>
                  {customCategories.map(cat => {
                    const cc = getCategoryColor(cat)
                    return <button key={cat} onClick={() => setGoalForm({ ...goalForm, category: cat })} style={{ ...buttonStyle, padding: '8px 14px', borderRadius: 8, background: goalForm.category === cat ? cc.solid : cc.bg, color: goalForm.category === cat ? '#fff' : cc.text, fontSize: 13, fontWeight: 500, border: 'none' }}>{cat}</button>
                  })}
                </div>
              </div>
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', fontSize: 13, color: Colors.textMuted, marginBottom: 8, fontWeight: 600 }}>Target hours</label>
                <input type="number" value={goalForm.hours} onChange={e => setGoalForm({ ...goalForm, hours: e.target.value })} placeholder="e.g. 20" style={inputStyle} />
              </div>
              <div style={{ marginBottom: 24 }}>
                <label style={{ display: 'block', fontSize: 13, color: Colors.textMuted, marginBottom: 8, fontWeight: 600 }}>Period</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {(['daily', 'weekly', 'monthly'] as const).map(p => (
                    <button key={p} onClick={() => setGoalForm({ ...goalForm, period: p })} style={{ ...buttonStyle, flex: 1, padding: 14, borderRadius: 12, background: goalForm.period === p ? Colors.primary : Colors.bgSecondary, color: goalForm.period === p ? '#fff' : Colors.text, fontSize: 14, fontWeight: 600, textTransform: 'capitalize', border: `1px solid ${goalForm.period === p ? Colors.primary : Colors.border}` }}>{p}</button>
                  ))}
                </div>
              </div>
              <button onClick={addGoal} disabled={!goalForm.name || !goalForm.hours} style={{ ...buttonStyle, width: '100%', padding: 16, background: (!goalForm.name || !goalForm.hours) ? Colors.bgTertiary : Colors.primary, borderRadius: 14, color: (!goalForm.name || !goalForm.hours) ? Colors.textMuted : '#fff', fontSize: 16, fontWeight: 600 }}>Create Goal</button>
            </div>
          </div>
        </div>
      )}

      {/* Folder Modal */}
      {folderModalOpen && (
        <div style={modalOverlay}>
          <div style={modalContent}>
            <div style={{ padding: '16px 0 8px', display: 'flex', justifyContent: 'center' }}><div style={{ width: 40, height: 4, borderRadius: 2, background: Colors.border }} /></div>
            <div style={{ padding: '0 24px 40px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>Folders</h2>
                <button onClick={() => setFolderModalOpen(false)} style={{ ...buttonStyle, background: Colors.bgSecondary, width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: Colors.textMuted }}><Icons.X size={18} /></button>
              </div>
              <div style={{ marginBottom: 24 }}>
                <label style={{ display: 'block', fontSize: 13, color: Colors.textMuted, marginBottom: 8, fontWeight: 600 }}>Create new folder</label>
                <div style={{ display: 'flex', gap: 10 }}>
                  <input value={newFolderName} onChange={e => setNewFolderName(e.target.value)} placeholder="Folder name" style={{ ...inputStyle, flex: 1 }} onKeyDown={e => e.key === 'Enter' && createFolder()} />
                  <button onClick={createFolder} style={{ ...buttonStyle, width: 48, borderRadius: 12, background: Colors.primary, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icons.Plus size={20} /></button>
                </div>
              </div>
              {folders.length > 0 && (
                <div>
                  <label style={{ display: 'block', fontSize: 13, color: Colors.textMuted, marginBottom: 12, fontWeight: 600 }}>Your folders</label>
                  <div style={cardStyle}>
                    {folders.map((folder, idx) => {
                      const count = archive.filter(r => r.folderId === folder.id).length
                      return (
                        <div key={folder.id}>
                          <div style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                              <div style={{ width: 36, height: 36, borderRadius: 10, background: `${folder.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: folder.color }}><Icons.Folder size={16} /></div>
                              <div><div style={{ fontSize: 15, fontWeight: 500 }}>{folder.name}</div><div style={{ fontSize: 12, color: Colors.textMuted }}>{count} records</div></div>
                            </div>
                            <button onClick={() => confirmDeleteFolder(folder.id)} style={{ ...buttonStyle, background: Colors.dangerLight, width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: Colors.danger }}><Icons.Trash size={14} /></button>
                          </div>
                          {idx < folders.length - 1 && <div style={{ height: 1, background: Colors.borderLight, marginLeft: 64 }} />}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Manual Entry Modal */}
      {manualEntryModal && (
        <div style={modalOverlay}>
          <div style={modalContent}>
            <div style={{ padding: '16px 0 8px', display: 'flex', justifyContent: 'center' }}><div style={{ width: 40, height: 4, borderRadius: 2, background: Colors.border }} /></div>
            <div style={{ padding: '0 24px 40px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>Add Time</h2>
                <button onClick={() => setManualEntryModal(false)} style={{ ...buttonStyle, background: Colors.bgSecondary, width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: Colors.textMuted }}><Icons.X size={18} /></button>
              </div>
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', fontSize: 13, color: Colors.textMuted, marginBottom: 8, fontWeight: 600 }}>Name</label>
                <input value={manualEntry.name} onChange={e => setManualEntry({ ...manualEntry, name: e.target.value })} placeholder="What did you work on?" style={inputStyle} />
              </div>
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', fontSize: 13, color: Colors.textMuted, marginBottom: 8, fontWeight: 600 }}>Date</label>
                <input type="date" value={manualEntry.date} onChange={e => setManualEntry({ ...manualEntry, date: e.target.value })} style={inputStyle} />
              </div>
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', fontSize: 13, color: Colors.textMuted, marginBottom: 8, fontWeight: 600 }}>Duration</label>
                <div style={{ display: 'flex', gap: 12 }}>
                  <div style={{ flex: 1 }}><input type="number" value={manualEntry.hours} onChange={e => setManualEntry({ ...manualEntry, hours: e.target.value })} placeholder="0" style={inputStyle} /><div style={{ fontSize: 12, color: Colors.textMuted, textAlign: 'center', marginTop: 6 }}>Hours</div></div>
                  <div style={{ flex: 1 }}><input type="number" value={manualEntry.minutes} onChange={e => setManualEntry({ ...manualEntry, minutes: e.target.value })} placeholder="0" style={inputStyle} /><div style={{ fontSize: 12, color: Colors.textMuted, textAlign: 'center', marginTop: 6 }}>Minutes</div></div>
                </div>
              </div>
              <div style={{ marginBottom: 24 }}>
                <label style={{ display: 'block', fontSize: 13, color: Colors.textMuted, marginBottom: 8, fontWeight: 600 }}>Category (type or select)</label>
                <input value={manualEntry.category} onChange={e => setManualEntry({ ...manualEntry, category: e.target.value })} placeholder="Type a category..." style={{ ...inputStyle, marginBottom: 12 }} />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {customCategories.map(cat => {
                    const cc = getCategoryColor(cat)
                    return <button key={cat} onClick={() => setManualEntry({ ...manualEntry, category: cat })} style={{ ...buttonStyle, padding: '8px 14px', borderRadius: 8, background: manualEntry.category === cat ? cc.solid : cc.bg, color: manualEntry.category === cat ? '#fff' : cc.text, fontSize: 13, fontWeight: 500, border: 'none' }}>{cat}</button>
                  })}
                </div>
              </div>
              <button onClick={addManualEntry} disabled={!manualEntry.name.trim() || (!manualEntry.hours && !manualEntry.minutes)} style={{ ...buttonStyle, width: '100%', padding: 16, background: (!manualEntry.name.trim() || (!manualEntry.hours && !manualEntry.minutes)) ? Colors.bgTertiary : Colors.primary, borderRadius: 14, color: (!manualEntry.name.trim() || (!manualEntry.hours && !manualEntry.minutes)) ? Colors.textMuted : '#fff', fontSize: 16, fontWeight: 600 }}>Add to Archive</button>
            </div>
          </div>
        </div>
      )}

      {/* Day Detail Modal */}
      {dayDetailModal && (
        <div style={modalOverlay}>
          <div style={modalContent}>
            <div style={{ padding: '16px 0 8px', display: 'flex', justifyContent: 'center' }}><div style={{ width: 40, height: 4, borderRadius: 2, background: Colors.border }} /></div>
            <div style={{ padding: '0 24px 40px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>{formatDateFull(dayDetailModal.getTime())}</h2>
                <button onClick={() => setDayDetailModal(null)} style={{ ...buttonStyle, background: Colors.bgSecondary, width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: Colors.textMuted }}><Icons.X size={18} /></button>
              </div>
              {getRecordsForDay(dayDetailModal).length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 0', color: Colors.textMuted }}>No records this day</div>
              ) : (
                <div style={cardStyle}>
                  {getRecordsForDay(dayDetailModal).map((record, idx, arr) => {
                    const cc = record.category ? getCategoryColor(record.category) : null
                    return (
                      <div key={record.id}>
                        <div style={{ padding: 16 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                              <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>{record.name}</div>
                              {record.category && <span style={{ padding: '3px 8px', borderRadius: 5, background: cc?.bg, color: cc?.text, fontSize: 11, fontWeight: 500 }}>{record.category}</span>}
                            </div>
                            <div style={{ fontSize: 16, fontWeight: 600 }}>{formatHours(record.duration)}</div>
                          </div>
                        </div>
                        {idx < arr.length - 1 && <div style={{ height: 1, background: Colors.borderLight, marginLeft: 16 }} />}
                      </div>
                    )
                  })}
                </div>
              )}
              <div style={{ marginTop: 16, textAlign: 'center', fontSize: 14, color: Colors.textMuted }}>
                Total: <strong style={{ color: Colors.text }}>{formatHours(getRecordsForDay(dayDetailModal).reduce((s, r) => s + r.duration, 0))}</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Goal History Modal */}
      {goalHistoryModal && (
        <div style={modalOverlay}>
          <div style={modalContent}>
            <div style={{ padding: '16px 0 8px', display: 'flex', justifyContent: 'center' }}><div style={{ width: 40, height: 4, borderRadius: 2, background: Colors.border }} /></div>
            <div style={{ padding: '0 24px 40px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>Goal History</h2>
                <button onClick={() => setGoalHistoryModal(false)} style={{ ...buttonStyle, background: Colors.bgSecondary, width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: Colors.textMuted }}><Icons.X size={18} /></button>
              </div>
              {weeklySnapshots.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 0', color: Colors.textMuted }}>No history yet. Goals will be saved weekly.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {[...weeklySnapshots].reverse().map(snapshot => (
                    <div key={snapshot.weekStart} style={cardStyle}>
                      <div style={{ padding: 16, borderBottom: `1px solid ${Colors.borderLight}` }}>
                        <div style={{ fontSize: 14, fontWeight: 600 }}>Week of {new Date(snapshot.weekStart).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                      </div>
                      {snapshot.goals.map((g, idx) => (
                        <div key={idx} style={{ padding: '12px 16px', borderBottom: idx < snapshot.goals.length - 1 ? `1px solid ${Colors.borderLight}` : 'none' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                            <span style={{ fontSize: 14, fontWeight: 500 }}>{g.name}</span>
                            <span style={{ fontSize: 14, color: g.achieved >= g.target ? Colors.success : Colors.textMuted }}>{Math.round(g.achieved * 10) / 10} / {g.target}h</span>
                          </div>
                          <div style={{ height: 4, background: Colors.bgTertiary, borderRadius: 2, overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${Math.min((g.achieved / g.target) * 100, 100)}%`, background: g.achieved >= g.target ? Colors.success : Colors.primary, borderRadius: 2 }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Goal Page Edit Modal */}
      {goalPageEditModal && (
        <div style={{ ...modalOverlay, alignItems: 'center' }}>
          <div style={{ background: Colors.bg, borderRadius: 20, width: '90%', maxWidth: 340, overflow: 'hidden', boxShadow: '0 8px 40px rgba(0, 0, 0, 0.1)' }}>
            <div style={{ padding: 24 }}>
              <h3 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 16px' }}>Add Goal Page</h3>
              <input value={newPageTitle} onChange={e => setNewPageTitle(e.target.value)} placeholder="Page title" style={inputStyle} />
            </div>
            <div style={{ display: 'flex', borderTop: `1px solid ${Colors.border}` }}>
              <button onClick={() => setGoalPageEditModal(false)} style={{ ...buttonStyle, flex: 1, padding: 16, background: 'none', color: Colors.text, fontSize: 15, fontWeight: 600, borderRight: `1px solid ${Colors.border}` }}>Cancel</button>
              <button onClick={addGoalPage} style={{ ...buttonStyle, flex: 1, padding: 16, background: 'none', color: Colors.primary, fontSize: 15, fontWeight: 600 }}>Add</button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Record Modal */}
      {editRecordModal && (
        <div style={modalOverlay}>
          <div style={modalContent}>
            <div style={{ padding: '16px 0 8px', display: 'flex', justifyContent: 'center' }}><div style={{ width: 40, height: 4, borderRadius: 2, background: Colors.border }} /></div>
            <div style={{ padding: '0 24px 40px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>Edit Record</h2>
                <button onClick={() => setEditRecordModal(null)} style={{ ...buttonStyle, background: Colors.bgSecondary, width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: Colors.textMuted }}><Icons.X size={18} /></button>
              </div>
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', fontSize: 13, color: Colors.textMuted, marginBottom: 8, fontWeight: 600 }}>Name</label>
                <input value={editRecordModal.name} onChange={e => setEditRecordModal(prev => prev ? { ...prev, name: e.target.value } : null)} style={inputStyle} />
              </div>
              <div style={{ marginBottom: 24 }}>
                <label style={{ display: 'block', fontSize: 13, color: Colors.textMuted, marginBottom: 8, fontWeight: 600 }}>Category</label>
                <input value={editRecordModal.category} onChange={e => setEditRecordModal(prev => prev ? { ...prev, category: e.target.value } : null)} placeholder="Type a category..." style={{ ...inputStyle, marginBottom: 12 }} />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {customCategories.map(cat => {
                    const cc = getCategoryColor(cat)
                    return <button key={cat} onClick={() => setEditRecordModal(prev => prev ? { ...prev, category: cat } : null)} style={{ ...buttonStyle, padding: '8px 14px', borderRadius: 8, background: editRecordModal.category === cat ? cc.solid : cc.bg, color: editRecordModal.category === cat ? '#fff' : cc.text, fontSize: 13, fontWeight: 500, border: 'none' }}>{cat}</button>
                  })}
                </div>
              </div>
              <button onClick={() => {
                setArchive(prev => prev.map(r => r.id === editRecordModal.id ? editRecordModal : r))
                const newCat = editRecordModal.category.trim()
                if (newCat && !customCategories.includes(newCat)) {
                  setCustomCategories(prev => [...prev, newCat])
                }
                setEditRecordModal(null)
              }} style={{ ...buttonStyle, width: '100%', padding: 16, background: Colors.primary, borderRadius: 14, color: '#fff', fontSize: 16, fontWeight: 600 }}>Save Changes</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
