'use client'

import { useSessionUser } from '@/components/SessionProvider'

import React, { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import {
  User,
  GraduationCap,
  Lock,
  Bell,
  Camera,
  Trash,
  Check,
  CheckCircle,
  Trophy,
  ArrowLeft,
  FloppyDisk,
  Sparkle,
  ShieldCheck,
  Eye,
  EyeSlash,
} from '@phosphor-icons/react'
import { CpgeBadge, cpgeBadges, readCpgeBadge, type CpgeBadgeId } from '@/components/CpgeBadge'
import { AccountStatusDialog } from '@/components/AccountStatusDialog'
import { Navbar } from '@/components/Navbar'
import { accountRequest } from '@/lib/accounts'
import {
  clearUserSession,
  UserProfile,
  CpgeYear,
  saveUserSession,
} from '@/lib/auth'

const ALL_CONCOURS = [
  'CNC Maroc',
  'Mines-Ponts',
  'Centrale-Supélec',
  'CCINP',
  'Polytechnique (X-ENS)',
]

export default function ParametresPage() {
  const router = useRouter()
  const sessionUser = useSessionUser()
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Current session user
  const [currentUser, setCurrentUser] = useState(sessionUser)

  // Active tab in settings
  const [activeTab, setActiveTab] = useState<'profile' | 'academic' | 'security' | 'notifications'>('profile')

  // Form states
  const [firstName, setFirstName] = useState(sessionUser.firstName ?? '')
  const [lastName, setLastName] = useState(sessionUser.lastName ?? '')
  const name = `${firstName.trim()} ${lastName.trim()}`.trim()
  const [username, setUsername] = useState(() => sessionUser.username ??
    (sessionUser.firstName ?? '').toLowerCase().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}._-]/gu, '').slice(0, 40))
  const [email, setEmail] = useState(sessionUser.email)
  const [bio, setBio] = useState(sessionUser.bio ?? '')
  const [avatarUrl, setAvatarUrl] = useState(sessionUser.avatarUrl ?? '')
  const [badge, setBadge] = useState<CpgeBadgeId | ''>(sessionUser.badge ?? '')
  const [year, setYear] = useState<CpgeYear>(sessionUser.year ?? '2e année Spé')
  const [targetConcours, setTargetConcours] = useState(sessionUser.targetConcours ?? [])

  // Password fields
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [passwordToast, setPasswordToast] = useState<string | null>(null)
  const [changingPassword, setChangingPassword] = useState(false)

  // Notifications
  const [notifyAnswers, setNotifyAnswers] = useState(sessionUser.notifyAnswers ?? true)
  const [notifyAnnales, setNotifyAnnales] = useState(sessionUser.notifyAnnales ?? true)
  const [notifyReminders, setNotifyReminders] = useState(sessionUser.notifyReminders ?? false)

  // Feedback toast
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [saveError, setSaveError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [preparingPhoto, setPreparingPhoto] = useState(false)
  const [confirmDeactivation, setConfirmDeactivation] = useState(false)
  const [deactivating, setDeactivating] = useState(false)
  const [deactivationError, setDeactivationError] = useState('')

  // Import the previous device-only badge on the first profile save.
  useEffect(() => {
    if (sessionUser.badge === undefined) setBadge(readCpgeBadge(sessionUser.id))
  }, [sessionUser.id, sessionUser.badge])

  // Handle custom image file upload
  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    setSaveError('')
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      setSaveError('Sélectionnez une image JPEG, PNG, WebP ou GIF.')
      return
    }
    if (file.size > 4 * 1024 * 1024) {
      setSaveError('L’image ne doit pas dépasser 4 Mo.')
      return
    }
    setPreparingPhoto(true)
    try {
      const image = await createImageBitmap(file)
      try {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 320
        const side = Math.min(image.width, image.height)
        const context = canvas.getContext('2d')
        if (!context) throw new Error()
        context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 320, 320)
        const avatar = canvas.toDataURL('image/webp', 0.82)
        if (avatar.length > 260_000) throw new Error()
        setAvatarUrl(avatar)
      } finally { image.close() }
    } catch {
      setSaveError('Impossible de préparer cette photo de profil.')
    } finally {
      setPreparingPhoto(false)
    }
  }

  const handleRemovePhoto = () => {
    setAvatarUrl('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // Target Concours multi-toggle
  const toggleConcours = (concoursName: string) => {
    setTargetConcours((prev) =>
      prev.includes(concoursName)
        ? prev.filter((c) => c !== concoursName)
        : [...prev, concoursName]
    )
  }

  const showToast = (msg: string) => {
    setToastMessage(msg)
    setTimeout(() => {
      setToastMessage(null)
    }, 3500)
  }

  // Password update action
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentPassword) {
      setPasswordToast('Veuillez saisir votre mot de passe actuel.')
      return
    }
    if (newPassword.length < 8) {
      setPasswordToast('Le nouveau mot de passe doit comporter au moins 8 caractères.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordToast('Les mots de passe ne correspondent pas.')
      return
    }

    setPasswordToast(null)
    setChangingPassword(true)
    try {
      await accountRequest('/me/password', 'PATCH', { currentPassword, newPassword })
      clearUserSession()
      window.location.assign('/login')
    } catch (error) {
      setPasswordToast((error as Error).message)
      setChangingPassword(false)
    }
  }

  // Save changes
  const handleSaveAll = async () => {
    setSaveError('')
    setIsSaving(true)
    try {
      const updatedUser = await accountRequest<UserProfile>('/me', 'PATCH', {
        firstName, lastName, username, email, bio, avatarUrl: avatarUrl || null,
        badge, targetConcours, notifyAnswers, notifyAnnales, notifyReminders,
        ...(sessionUser.role === 'STUDENT' ? { enrolledYear: year === '1re année Sup' ? 'SUP' : 'SPE' } : {}),
      })
      saveUserSession(updatedUser)
      setCurrentUser(updatedUser)
      setFirstName(updatedUser.firstName ?? '')
      setLastName(updatedUser.lastName ?? '')
      setEmail(updatedUser.email)
      setUsername(updatedUser.username ?? '')
      setBio(updatedUser.bio ?? '')
      window.dispatchEvent(new CustomEvent('nexora-user-updated', { detail: updatedUser }))
      router.refresh()
      showToast('Vos modifications ont été enregistrées.')
    } catch (error) {
      setSaveError((error as Error).message)
    } finally {
      setIsSaving(false)
    }
  }

  async function deactivateAccount() {
    setDeactivating(true)
    setDeactivationError('')
    try {
      await accountRequest('/me/deactivate', 'PATCH')
      clearUserSession()
      window.location.assign('/login')
    } catch (error) {
      setDeactivationError((error as Error).message)
      setDeactivating(false)
    }
  }

  const displayInitials =
    username === 'achraf' || name.toLowerCase().includes('achraf')
      ? 'AC'
      : name
        ? name
            .trim()
            .split(/\s+/)
            .map((p) => p[0])
            .join('')
            .slice(0, 2)
            .toUpperCase()
        : 'AC'

  // Password strength calculation
  const getPasswordStrength = () => {
    if (!newPassword) return { score: 0, text: 'Vide', color: 'bg-slate-300' }
    let score = 0
    if (newPassword.length >= 8) score += 1
    if (newPassword.length >= 10) score += 1
    if (/[A-Z]/.test(newPassword)) score += 1
    if (/[0-9]/.test(newPassword)) score += 1
    if (/[^A-Za-z0-9]/.test(newPassword)) score += 1

    if (score <= 2) return { score: 1, text: 'Faible', color: 'bg-rose-500' }
    if (score <= 4) return { score: 2, text: 'Moyen', color: 'bg-amber-500' }
    return { score: 3, text: 'Robuste', color: 'bg-emerald-500' }
  }

  const strength = getPasswordStrength()

  return (
    <div className="learning-shell student-shell min-h-screen bg-slate-50 dark:bg-[#070e1d] text-slate-800 dark:text-slate-100 flex flex-col font-sans transition-colors duration-200">
      {/* Global Unified Top Navbar */}
      <Navbar
        currentUser={currentUser}
        onNavigateToAdmin={() => router.push('/admin')}
        onLogout={() => router.push('/login')}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div role="status" className="fixed top-20 right-6 z-50 flex items-center gap-2.5 rounded-2xl bg-indigo-600 px-5 py-3 text-xs font-bold text-white shadow-2xl shadow-indigo-600/40 animate-in fade-in slide-in-from-top-4">
          <CheckCircle size={18} weight="fill" className="text-emerald-300 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Container */}
      <main className="flex-1 py-8 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto w-full">
        {/* Top Header Breadcrumb & Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200/80 dark:border-white/10">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => router.push('/')}
                className="hover:text-indigo-600 dark:hover:text-white transition cursor-pointer flex items-center gap-1"
              >
                <ArrowLeft size={13} weight="bold" />
                <span>Tableau de bord</span>
              </button>
              <span>/</span>
              <span className="text-indigo-600 dark:text-indigo-400 font-bold">Paramètres du compte</span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex flex-wrap items-center gap-2.5">
              <span>Paramètres du Compte</span>
              <span className="shrink-0 whitespace-nowrap rounded-full bg-indigo-500/10 border border-indigo-500/30 px-3 py-1 font-mono text-xs font-bold text-indigo-600 dark:text-indigo-300">
                Session Active
              </span>
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
              Gérez votre identité, personnalisez votre photo de profil, définissez vos objectifs de concours CPGE et sécurisez votre accès.
            </p>
          </div>

          <div className="flex items-center gap-3 self-end sm:self-auto">
            <button
              type="button"
              onClick={() => router.push('/')}
              className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10 transition cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => handleSaveAll()}
              disabled={isSaving || preparingPhoto}
              className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-[#3978F6] px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-indigo-600/30 hover:brightness-110 transition cursor-pointer disabled:opacity-50"
            >
              <FloppyDisk size={16} weight="bold" />
              <span>{isSaving ? 'Enregistrement...' : 'Enregistrer les modifications'}</span>
            </button>
          </div>
        </div>
        {saveError && <p role="alert" className="mt-4 text-sm font-semibold text-rose-600 dark:text-rose-300">{saveError}</p>}

        {/* 2-Column SaaS Layout */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Sidebar Navigation */}
          <aside className="lg:col-span-4 space-y-4">
            {/* Quick Profile Summary Card */}
            <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d1322] text-center">
              <div className="relative mx-auto size-24 w-24 h-24 rounded-full overflow-hidden bg-gradient-to-tr from-[#3978F6] to-indigo-600 flex items-center justify-center text-white text-3xl font-bold shadow-md border-2 border-indigo-500/30">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="" className="size-full object-cover" />
                ) : (
                  displayInitials
                )}
              </div>
              <h2 className="mt-3 flex flex-wrap items-center justify-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                {name || currentUser.name} <CpgeBadge badge={badge} />
              </h2>
              <p className="text-xs font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
                @{username || 'achraf'}
              </p>
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-white/10 flex items-center justify-center gap-2">
                <span className="rounded-full bg-indigo-500/10 text-indigo-600 border border-indigo-500/20 px-3 py-1 font-mono text-xs font-bold dark:bg-indigo-500/20 dark:text-indigo-400">
                  {year === '1re année Sup' ? 'MPSI' : 'MP'} · {year}
                </span>
              </div>
            </div>

            {/* Navigation Tabs */}
            <nav className="rounded-3xl border border-slate-200/90 bg-white p-2.5 shadow-sm dark:border-white/10 dark:bg-[#0d1322] space-y-1">
              {[
                { id: 'profile', label: 'Photo & Identité', icon: User, desc: 'Nom, avatar, bio & email' },
                { id: 'academic', label: 'Cursus CPGE', icon: GraduationCap, desc: 'Année et concours' },
                { id: 'security', label: 'Sécurité & Mot de passe', icon: Lock, desc: 'Authentification & clé d’accès' },
                { id: 'notifications', label: 'Alertes & Préférences', icon: Bell, desc: 'Gestion des emails & rappels' },
              ].filter(item => sessionUser.role === 'STUDENT' || item.id !== 'academic').map((item) => {
                const Icon = item.icon
                const isActive = activeTab === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id as typeof activeTab)}
                    className={`flex w-full items-center gap-3.5 rounded-2xl p-3 text-left transition cursor-pointer ${
                      isActive
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25 font-bold'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-white/5 dark:hover:text-white'
                    }`}
                  >
                    <div
                      className={`flex size-9 shrink-0 items-center justify-center rounded-xl transition ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-200'
                      }`}
                    >
                      <Icon size={18} weight={isActive ? 'fill' : 'bold'} />
                    </div>
                    <div className="truncate">
                      <p className="text-xs font-bold">{item.label}</p>
                      <p
                        className={`text-xs truncate ${
                          isActive ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {item.desc}
                      </p>
                    </div>
                  </button>
                )
              })}
            </nav>
          </aside>

          {/* Right Main Content Card */}
          <div className="lg:col-span-8 rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-sm dark:border-white/10 dark:bg-[#0d1322] backdrop-blur-xl">
            {/* ------------------------------------------------------------- */}
            {/* SECTION 1 : PHOTO DE PROFIL & IDENTITÉ                        */}
            {/* ------------------------------------------------------------- */}
            {activeTab === 'profile' && (
              <div className="space-y-8 animate-in fade-in duration-200">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <User size={20} weight="fill" className="text-indigo-600 dark:text-indigo-400" />
                    <span>Photo de Profil &amp; Informations Personnelles</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Votre photo et votre nom d'utilisateur sont visibles sur le fil pédagogique et dans vos fiches de révision.
                  </p>
                </div>

                {/* Avatar Uploader Block */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 dark:border-white/10 dark:bg-white/[0.02]">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block mb-3">
                    Photo de Profil
                  </span>

                  <div className="flex flex-col sm:flex-row items-center gap-6">
                    {/* Big Avatar Preview */}
                    <div className="relative group shrink-0">
                      <div className="size-24 w-24 h-24 rounded-full overflow-hidden border-2 border-indigo-500/40 bg-gradient-to-tr from-[#3978F6] to-indigo-600 flex items-center justify-center text-white text-3xl font-bold shadow-lg">
                        {avatarUrl ? (
                          <img src={avatarUrl} alt="" className="size-full object-cover" />
                        ) : (
                          displayInitials
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={preparingPhoto}
                        className="absolute inset-0 rounded-full bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition cursor-pointer"
                        title="Changer la photo"
                      >
                        <Camera size={24} weight="bold" />
                      </button>
                    </div>

                    {/* Actions */}
                    <div className="space-y-3 flex-1 text-center sm:text-left">
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={preparingPhoto}
                          className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-indigo-500 transition cursor-pointer"
                        >
                          <Camera size={15} weight="bold" />
                          <span>Changer la photo</span>
                        </button>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          onChange={handleImageFileChange}
                          className="hidden"
                        />
                        {avatarUrl && (
                          <button
                            type="button"
                            onClick={handleRemovePhoto}
                            className="flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20 transition cursor-pointer"
                          >
                            <Trash size={14} weight="bold" />
                            <span>Supprimer</span>
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Formats recommandés : PNG, JPG ou WEBP. Taille maximale : 4 Mo.
                      </p>
                    </div>
                  </div>

                </div>

                <fieldset className="space-y-2">
                  <legend className="text-xs font-bold text-slate-700 dark:text-slate-300">Badge à côté de votre nom</legend>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" aria-pressed={!badge} onClick={() => setBadge('')} className="ui-button-secondary aria-pressed:bg-indigo-500/15">Aucun</button>
                    {cpgeBadges.map(option => (
                      <button key={option.id} type="button" aria-pressed={badge === option.id} onClick={() => setBadge(option.id)} className="ui-button-secondary aria-pressed:bg-indigo-500/15">
                        <CpgeBadge badge={option.id} /> {option.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                {/* Identity Form Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="profile-first-name" className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                      Prénom *
                    </label>
                    <input
                      id="profile-first-name"
                      type="text"
                      required
                      autoComplete="given-name"
                      maxLength={80}
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-black/40 dark:text-white dark:placeholder-slate-500 transition"
                    />
                  </div>

                  <div>
                    <label htmlFor="profile-last-name" className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">Nom *</label>
                    <input id="profile-last-name" type="text" required autoComplete="family-name" maxLength={80}
                      value={lastName} onChange={e => setLastName(e.target.value)}
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-black/40 dark:text-white transition" />
                  </div>

                  <div>
                    <label htmlFor="profile-username" className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                      Nom d’utilisateur / Pseudo *
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-xs font-mono text-slate-400">
                        @
                      </span>
                      <input
                        id="profile-username"
                        type="text"
                        required
                        maxLength={40}
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="achraf"
                        className="w-full rounded-2xl border border-slate-200 bg-slate-50 pl-8 pr-4 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-black/40 dark:text-white dark:placeholder-slate-500 font-mono transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="profile-email" className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                      Adresse email académique *
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      required
                      autoComplete="email"
                      maxLength={254}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="achraf.lemrani@cpge-cnc.ma"
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-black/40 dark:text-white dark:placeholder-slate-500 font-mono transition"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="profile-bio" className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                      Bio &amp; Devise personnelle CPGE
                    </label>
                    <textarea
                      id="profile-bio"
                      rows={3}
                      maxLength={500}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Ex: Objectif Concours CNC 2026 — Filière MP*, majorant en mathématiques."
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-black/40 dark:text-white dark:placeholder-slate-500 leading-relaxed transition"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* SECTION 2 : CURSUS ACADÉMIQUE CPGE (NIVEAU & FILIÈRE)         */}
            {/* ------------------------------------------------------------- */}
            {activeTab === 'academic' && (
              <div className="space-y-8 animate-in fade-in duration-200">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <GraduationCap size={20} weight="fill" className="text-indigo-600 dark:text-indigo-400" />
                    <span>Cursus CPGE</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Choisissez votre année dans le parcours MPSI → MP.
                  </p>
                </div>

                {/* Niveau d'étude sous forme de Cartes */}
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-2">
                    Niveau d’étude CPGE *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[
                      {
                        id: '1re année Sup' as CpgeYear,
                        title: '1ère année — SUP',
                        subtitle: 'MPSI · Acquisition des fondamentaux',
                      },
                      {
                        id: '2e année Spé' as CpgeYear,
                        title: '2ème année — SPÉ',
                        subtitle: 'MP · Préparation aux concours CNC',
                      },
                    ].map((card) => {
                      const isSelected = year === card.id
                      return (
                        <button
                          key={card.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setYear(card.id)}
                          className={`rounded-2xl border p-4 text-left cursor-pointer transition select-none ${
                            isSelected
                              ? 'border-indigo-600 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-500/10 shadow-sm'
                              : 'border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-white/10 dark:bg-black/30 dark:hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-sm text-slate-900 dark:text-white">
                              {card.title}
                            </span>
                            <div
                              className={`flex size-5 items-center justify-center rounded-full ${
                                isSelected
                                  ? 'bg-indigo-600 text-white'
                                  : 'border border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {isSelected && <Check size={12} weight="bold" />}
                            </div>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {card.subtitle}
                          </p>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Objectifs Concours Cibles */}
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-2 flex items-center gap-1.5">
                    <Trophy size={15} weight="bold" className="text-amber-500" />
                    <span>Concours Cibles Préparés (Sélection multiple)</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {ALL_CONCOURS.map((c) => {
                      const isSelected = targetConcours.includes(c)
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => toggleConcours(c)}
                          className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                              : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10'
                          }`}
                        >
                          {isSelected && <Check size={13} weight="bold" />}
                          <span>{c}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* SECTION 3 : SÉCURITÉ & CHANGEMENT DE MOT DE PASSE             */}
            {/* ------------------------------------------------------------- */}
            {activeTab === 'security' && (
              <form onSubmit={handleUpdatePassword} className="space-y-6 animate-in fade-in duration-200">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Lock size={20} weight="fill" className="text-indigo-600 dark:text-indigo-400" />
                    <span>Sécurité &amp; Mot de Passe</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Protégez votre compte étudiant avec un mot de passe robuste et des clés chiffrées.
                  </p>
                </div>

                {passwordToast && (
                  <div role="alert" className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs font-bold text-rose-600 dark:text-rose-300">
                    {passwordToast}
                  </div>
                )}

                <div className="space-y-4 max-w-md">
                  <div>
                    <label htmlFor="current-password" className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                      Mot de passe actuel *
                    </label>
                    <div className="relative">
                      <input
                        id="current-password" autoComplete="current-password" required
                        type={showPassword ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-black/40 dark:text-white dark:placeholder-slate-500 transition"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Masquer les mots de passe' : 'Afficher les mots de passe'}
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-white"
                      >
                        {showPassword ? <EyeSlash size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="new-password" className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                      Nouveau mot de passe *
                    </label>
                    <input
                      id="new-password" autoComplete="new-password" required minLength={8} maxLength={72}
                      type={showPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min. 8 caractères"
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-black/40 dark:text-white dark:placeholder-slate-500 transition"
                    />

                    {/* Strength Indicator */}
                    {newPassword && (
                      <div className="mt-2 space-y-1">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-slate-500 dark:text-slate-400">Robustesse :</span>
                          <span
                            className={
                              strength.score === 3
                                ? 'text-emerald-500'
                                : strength.score === 2
                                ? 'text-amber-500'
                                : 'text-rose-500'
                            }
                          >
                            {strength.text}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                          <div
                            className={`h-full ${strength.color} transition-all duration-300`}
                            style={{ width: `${(strength.score / 3) * 100}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label htmlFor="confirm-password" className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                      Confirmer le nouveau mot de passe *
                    </label>
                    <input
                      id="confirm-password" autoComplete="new-password" required
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-black/40 dark:text-white dark:placeholder-slate-500 transition"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={changingPassword}
                    className="mt-2 flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-indigo-500 transition cursor-pointer"
                  >
                    <ShieldCheck size={16} weight="bold" />
                    <span>{changingPassword ? 'Mise à jour…' : 'Mettre à jour le mot de passe'}</span>
                  </button>
                </div>
              </form>
            )}
            {activeTab === 'security' && sessionUser.role === 'STUDENT' && (
              <section className="mt-8 rounded-2xl border border-rose-500/25 p-5">
                <h3 className="text-sm font-bold">Désactiver mon compte</h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Votre accès sera suspendu. Votre profil et votre progression seront conservés.</p>
                <button type="button" className="ui-button-danger mt-4" onClick={() => { setDeactivationError(''); setConfirmDeactivation(true) }}>Désactiver mon compte</button>
              </section>
            )}

            {/* ------------------------------------------------------------- */}
            {/* SECTION 4 : ALERTES & PRÉFÉRENCES                             */}
            {/* ------------------------------------------------------------- */}
            {activeTab === 'notifications' && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Bell size={20} weight="fill" className="text-indigo-600 dark:text-indigo-400" />
                    <span>Préférences de Notifications &amp; Alertes CPGE</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Personnalisez vos récapitulatifs hebdomadaires et vos alertes de nouveaux corrigés.
                  </p>
                </div>

                <div className="space-y-3 divide-y divide-slate-100 dark:divide-white/10">
                  <div className="pt-3 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                        Réponses Pédagogiques &amp; Retours Enseignants
                      </p>
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        Recevoir une alerte instantanée lorsqu'un professeur corrige votre question de cours.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNotifyAnswers(!notifyAnswers)}
                      className={`size-6 rounded-full transition cursor-pointer ${
                        notifyAnswers ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-zinc-700'
                      } flex items-center justify-center text-white`}
                    >
                      {notifyAnswers && <Check size={14} weight="bold" />}
                    </button>
                  </div>

                  <div className="pt-3 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                        Nouveaux Rapports CNC &amp; Annales
                      </p>
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        Soyez notifié dès la mise en ligne des rapports de jurys officiels et concours blancs.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNotifyAnnales(!notifyAnnales)}
                      className={`size-6 rounded-full transition cursor-pointer ${
                        notifyAnnales ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-zinc-700'
                      } flex items-center justify-center text-white`}
                    >
                      {notifyAnnales && <Check size={14} weight="bold" />}
                    </button>
                  </div>

                  <div className="pt-3 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                        Rappels Quotidiens de Révision
                      </p>
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        Rappel à 20h00 pour maintenir votre série d'entraînement continue.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNotifyReminders(!notifyReminders)}
                      className={`size-6 rounded-full transition cursor-pointer ${
                        notifyReminders ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-zinc-700'
                      } flex items-center justify-center text-white`}
                    >
                      {notifyReminders && <Check size={14} weight="bold" />}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Bottom Actions Row */}
            <div className="mt-10 pt-6 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Vos préférences sont rattachées à votre compte Nexora.
              </span>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => router.push('/')}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10 transition cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveAll()}
                  disabled={isSaving || preparingPhoto}
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-[#3978F6] px-5 py-2 text-xs font-bold text-white shadow-md shadow-indigo-600/30 hover:brightness-110 transition cursor-pointer disabled:opacity-50"
                >
                  <Check size={14} weight="bold" />
                  <span>{isSaving ? 'Enregistrement...' : 'Enregistrer les modifications'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
      {confirmDeactivation && <AccountStatusDialog busy={deactivating} error={deactivationError}
        onCancel={() => setConfirmDeactivation(false)} onConfirm={() => { void deactivateAccount() }} />}
    </div>
  )
}
