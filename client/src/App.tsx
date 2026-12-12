import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  createBookComment,
  createBook,
  createBookReview,
  deleteBookComment,
  deleteBookReview,
  getBookDiscussion,
  getCurrentUser,
  listBooks,
  listReadingStatuses,
  loginUser,
  logoutUser,
  removeReadingStatus,
  registerUser,
  updateReadingStatus,
  updateBookComment,
  updateBookReview,
  updateBook,
  type AuthUser,
  type BookDiscussion,
  type BookInput,
  type BookRecord,
  type ReadingStatus,
} from './api'
import { searchBookCatalogs, type BookSearchResult } from './bookSearch'
import './App.css'

type View = 'discover' | 'shelf' | 'discussions'

interface Book {
  id: string
  title: string
  author: string
  year: number | null
  genre: string
  cover: string
  externalUrl: string | null
  description: string
}

const coverThemes = ['garden', 'pride', 'women', 'frankenstein']

function getSafeBookUrl(value: string | null): string | null {
  if (!value) return null

  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

function toBook(record: BookRecord, index: number): Book {
  return {
    id: record.id,
    title: record.title,
    author: record.author,
    year: record.publishedAt,
    genre: record.genre ?? 'Без жанра',
    cover: coverThemes[index % coverThemes.length],
    externalUrl: getSafeBookUrl(record.externalUrl),
    description: record.description ?? '',
  }
}

interface BookFormValues {
  title: string
  author: string
  genre: string
  publishedAt: string
  isbn: string
  externalUrl: string
  description: string
}

interface AuthFormValues {
  name: string
  email: string
  password: string
  passwordConfirmation: string
}

const emptyBookForm: BookFormValues = {
  title: '',
  author: '',
  genre: '',
  publishedAt: '',
  isbn: '',
  externalUrl: '',
  description: '',
}

const emptyAuthForm: AuthFormValues = {
  name: '',
  email: '',
  password: '',
  passwordConfirmation: '',
}

const statusLabels: Record<ReadingStatus, string> = {
  WANT_TO_READ: 'Буду читать',
  THINKING: 'Пока думаю',
  READ: 'Прочитано',
  NOT_INTERESTED: 'Не интересно',
}

const musicTracks = [
  {
    id: 'brahms-ballade',
    title: 'Брамс — Баллада соль мажор, Op. 118 № 3 · фортепиано',
    source:
      'https://upload.wikimedia.org/wikipedia/commons/transcoded/c/c5/Brahms_-_Ballade_in_G_Op-118_No-3_%28Piano_Performance_by_eld%C3%BCendes%C3%BCarez%29.wav/Brahms_-_Ballade_in_G_Op-118_No-3_%28Piano_Performance_by_eld%C3%BCendes%C3%BCarez%29.wav.mp3',
  },
  {
    id: 'vivaldi-spring',
    title: 'Вивальди — «Весна», Largo · скрипка',
    source:
      'https://upload.wikimedia.org/wikipedia/commons/9/9f/Vivaldi_-_Four_Seasons_1_Spring_mvt_2_Largo_-_John_Harrison_violin.oga',
  },
  {
    id: 'vivaldi-winter',
    title: 'Вивальди — «Зима», Largo · скрипка',
    source:
      'https://upload.wikimedia.org/wikipedia/commons/b/b1/11_-_Vivaldi_Winter_mvt_2_Largo_-_John_Harrison_violin.ogg',
  },
  {
    id: 'bach-flute',
    title: 'Бах — Соната ми минор, Andante · флейта',
    source:
      'https://upload.wikimedia.org/wikipedia/commons/b/b3/Bach_-_Flute_Sonata_Emin_-_3._Andante.ogg',
  },
  {
    id: 'vivaldi-cello',
    title: 'Вивальди — Концерт для виолончели соль мажор',
    source:
      'https://upload.wikimedia.org/wikipedia/commons/a/a4/Vivaldi_-_Cello_Concerto_Gmaj_-_1._Allegro.ogg',
  },
  {
    id: 'mozart-piano',
    title: 'Моцарт — Соната до мажор, K. 330 · Andante cantabile',
    source:
      'https://upload.wikimedia.org/wikipedia/commons/d/df/Wolfgang_Amadeus_Mozart_-_Klaviersonate_C-Dur_KV_330_%28300h%29_-_2-_Andante_cantabile_-_Schmidt_2000.ogg',
  },
]

function parseReadingStatus(value: string): ReadingStatus | null {
  switch (value) {
    case 'WANT_TO_READ':
    case 'THINKING':
    case 'READ':
    case 'NOT_INTERESTED':
      return value
    default:
      return null
  }
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="m16 16 4.2 4.2" />
    </svg>
  )
}

function BookIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4.5 5.5c2.7-.9 5.2-.5 7.5 1.2v13c-2.3-1.7-4.8-2.1-7.5-1.2z" />
      <path d="M19.5 5.5c-2.7-.9-5.2-.5-7.5 1.2v13c2.3-1.7 4.8-2.1 7.5-1.2z" />
    </svg>
  )
}

function BookCover({ book, large = false }: { book: Book; large?: boolean }) {
  return (
    <div
      className={`book-cover cover-${book.cover}${large ? ' book-cover-large' : ''}`}
      aria-label={`Обложка книги «${book.title}»`}
      role="img"
    >
      <span className="cover-ornament" aria-hidden="true" />
      <span className="cover-title">{book.title}</span>
      <span className="cover-author">{book.author}</span>
      {book.year && <span className="cover-year">{book.year}</span>}
    </div>
  )
}

function App() {
  const [view, setView] = useState<View>('discover')
  const [isAudioPanelOpen, setIsAudioPanelOpen] = useState(false)
  const [selectedTrackId, setSelectedTrackId] = useState(musicTracks[0].id)
  const [isMusicPlaying, setIsMusicPlaying] = useState(false)
  const [musicVolume, setMusicVolume] = useState(0.18)
  const [isPageTurnSoundEnabled, setIsPageTurnSoundEnabled] = useState(false)
  const [audioError, setAudioError] = useState('')
  const [query, setQuery] = useState('')
  const [selectedGenre, setSelectedGenre] = useState('Все книги')
  const [statuses, setStatuses] = useState<Record<string, ReadingStatus>>({})
  const [statusError, setStatusError] = useState('')
  const [bookRecords, setBookRecords] = useState<BookRecord[]>([])
  const [isLoadingBooks, setIsLoadingBooks] = useState(true)
  const [bookError, setBookError] = useState('')
  const [isBookFormOpen, setIsBookFormOpen] = useState(false)
  const [editingBookId, setEditingBookId] = useState<string | null>(null)
  const [bookForm, setBookForm] = useState<BookFormValues>(emptyBookForm)
  const [bookFormError, setBookFormError] = useState('')
  const [isSavingBook, setIsSavingBook] = useState(false)
  const [bookSearchResults, setBookSearchResults] = useState<BookSearchResult[]>([])
  const [bookSearchMessage, setBookSearchMessage] = useState('')
  const [isSearchingBooks, setIsSearchingBooks] = useState(false)
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null)
  const [isCheckingSession, setIsCheckingSession] = useState(true)
  const [isAuthDialogOpen, setIsAuthDialogOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authForm, setAuthForm] = useState<AuthFormValues>(emptyAuthForm)
  const [authError, setAuthError] = useState('')
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false)
  const [discussionBookId, setDiscussionBookId] = useState('')
  const [discussionData, setDiscussionData] = useState<BookDiscussion>({
    reviews: [],
    comments: [],
  })
  const [loadedDiscussionKey, setLoadedDiscussionKey] = useState('')
  const [discussionError, setDiscussionError] = useState('')
  const [discussionNotice, setDiscussionNotice] = useState('')
  const [isSavingDiscussion, setIsSavingDiscussion] = useState(false)
  const [reviewForm, setReviewForm] = useState({ rating: 5, text: '', hasSpoiler: false })
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null)
  const [commentText, setCommentText] = useState('')
  const [commentHasSpoiler, setCommentHasSpoiler] = useState(false)
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null)
  const [commentEditForm, setCommentEditForm] = useState({ text: '', hasSpoiler: false })
  const musicPlayerRef = useRef<HTMLAudioElement>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const musicPlaybackAttemptRef = useRef(0)

  const selectedTrack = musicTracks.find((track) => track.id === selectedTrackId) ?? musicTracks[0]
  const books = useMemo(
    () => bookRecords.map((record, index) => toBook(record, index)),
    [bookRecords],
  )
  const activeDiscussionBookId = books.some((book) => book.id === discussionBookId)
    ? discussionBookId
    : books[0]?.id ?? ''
  const activeDiscussionStatus = statuses[activeDiscussionBookId]
  const discussionLoadKey =
    `${activeDiscussionBookId}:${currentUser?.id ?? 'guest'}:${activeDiscussionStatus ?? 'unread'}`
  const isLoadingDiscussion =
    view === 'discussions' &&
    activeDiscussionBookId.length > 0 &&
    loadedDiscussionKey !== discussionLoadKey
  const genres = useMemo(
    () => ['Все книги', ...new Set(books.map((book) => book.genre).filter(Boolean))],
    [books],
  )

  useEffect(() => {
    let isCurrent = true
    listBooks()
      .then((records) => {
        if (isCurrent) setBookRecords(records)
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setBookError(error instanceof Error ? error.message : 'Не удалось загрузить книги.')
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoadingBooks(false)
      })

    return () => {
      isCurrent = false
    }
  }, [])

  useEffect(() => {
    if (view !== 'discussions' || !activeDiscussionBookId) return

    let isCurrent = true
    getBookDiscussion(activeDiscussionBookId)
      .then((result) => {
        if (isCurrent) {
          setDiscussionData(result)
          setDiscussionError('')
          setLoadedDiscussionKey(discussionLoadKey)
        }
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setDiscussionData({ reviews: [], comments: [] })
          setDiscussionError(
            error instanceof Error ? error.message : 'Не удалось загрузить обсуждение.',
          )
          setLoadedDiscussionKey(discussionLoadKey)
        }
      })

    return () => {
      isCurrent = false
    }
  }, [view, activeDiscussionBookId, discussionLoadKey])

  useEffect(() => {
    let isCurrent = true
    getCurrentUser()
      .then(async (user) => {
        if (!isCurrent) return
        setCurrentUser(user)
        if (!user) {
          setStatuses({})
          return
        }

        try {
          const records = await listReadingStatuses()
          if (isCurrent) {
            setStatuses(Object.fromEntries(records.map(({ bookId, status }) => [bookId, status])))
          }
        } catch (error) {
          if (isCurrent) {
            setStatusError(
              error instanceof Error ? error.message : 'Не удалось загрузить статусы чтения.',
            )
          }
        }
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setAuthError(error instanceof Error ? error.message : 'Не удалось проверить вход.')
        }
      })
      .finally(() => {
        if (isCurrent) setIsCheckingSession(false)
      })

    return () => {
      isCurrent = false
    }
  }, [])

  const visibleBooks = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('ru')

    return books.filter((book) => {
      const matchesQuery =
        normalizedQuery.length === 0 ||
        `${book.title} ${book.author}`.toLocaleLowerCase('ru').includes(normalizedQuery)
      const matchesGenre = selectedGenre === 'Все книги' || book.genre === selectedGenre
      const status = statuses[book.id]
      const matchesView =
        view !== 'shelf' || (status !== undefined && status !== 'NOT_INTERESTED')

      return matchesQuery && matchesGenre && matchesView
    })
  }, [books, query, selectedGenre, statuses, view])

  const shelfCount = Object.values(statuses).filter(
    (status) => status !== 'NOT_INTERESTED',
  ).length
  const discussionBook = books.find((book) => book.id === activeDiscussionBookId)
  const ownReview = discussionData.reviews.find((review) => review.canEdit)

  async function refreshDiscussion() {
    if (!activeDiscussionBookId) return
    try {
      const result = await getBookDiscussion(activeDiscussionBookId)
      setDiscussionData(result)
      setDiscussionError('')
    } catch (error) {
      setDiscussionError(error instanceof Error ? error.message : 'Не удалось обновить обсуждение.')
    }
  }

  async function changeBookStatus(bookId: string, nextStatus: ReadingStatus | null) {
    if (!currentUser) {
      openSignInPrompt()
      return
    }

    setStatusError('')
    try {
      if (nextStatus) {
        await updateReadingStatus(bookId, nextStatus)
      } else {
        await removeReadingStatus(bookId)
      }

      setStatuses((current) => {
        const updated = { ...current }
        if (nextStatus) updated[bookId] = nextStatus
        else delete updated[bookId]
        return updated
      })
    } catch (error) {
      setStatusError(error instanceof Error ? error.message : 'Не удалось сохранить статус.')
    }
  }

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!currentUser) {
      openSignInPrompt('Войди или зарегистрируйся, чтобы оставить отзыв.')
      return
    }
    if (!activeDiscussionBookId) return

    setDiscussionError('')
    setDiscussionNotice('')
    setIsSavingDiscussion(true)
    try {
      if (editingReviewId) {
        await updateBookReview(editingReviewId, reviewForm)
      } else {
        await createBookReview(activeDiscussionBookId, reviewForm)
      }
      setReviewForm({ rating: 5, text: '', hasSpoiler: false })
      setEditingReviewId(null)
      await refreshDiscussion()
      setDiscussionNotice('Отзыв сохранён.')
    } catch (error) {
      setDiscussionError(error instanceof Error ? error.message : 'Не удалось сохранить отзыв.')
    } finally {
      setIsSavingDiscussion(false)
    }
  }

  function beginReviewEdit(reviewId: string) {
    const review = discussionData.reviews.find((item) => item.id === reviewId)
    if (!review?.text) return
    setEditingReviewId(review.id)
    setReviewForm({
      rating: review.rating,
      text: review.text,
      hasSpoiler: review.hasSpoiler,
    })
    setDiscussionNotice('')
  }

  async function removeReview(reviewId: string) {
    if (!window.confirm('Удалить свой отзыв?')) return
    setIsSavingDiscussion(true)
    setDiscussionError('')
    setDiscussionNotice('')
    try {
      await deleteBookReview(reviewId)
      setEditingReviewId(null)
      setReviewForm({ rating: 5, text: '', hasSpoiler: false })
      await refreshDiscussion()
      setDiscussionNotice('Отзыв удалён.')
    } catch (error) {
      setDiscussionError(error instanceof Error ? error.message : 'Не удалось удалить отзыв.')
    } finally {
      setIsSavingDiscussion(false)
    }
  }

  async function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!currentUser) {
      openSignInPrompt('Войди или зарегистрируйся, чтобы написать комментарий.')
      return
    }
    if (!activeDiscussionBookId) return

    setIsSavingDiscussion(true)
    setDiscussionError('')
    setDiscussionNotice('')
    try {
      await createBookComment(activeDiscussionBookId, {
        text: commentText,
        hasSpoiler: commentHasSpoiler,
      })
      setCommentText('')
      setCommentHasSpoiler(false)
      await refreshDiscussion()
      setDiscussionNotice('Комментарий добавлен.')
    } catch (error) {
      setDiscussionError(error instanceof Error ? error.message : 'Не удалось добавить комментарий.')
    } finally {
      setIsSavingDiscussion(false)
    }
  }

  function beginCommentEdit(commentId: string) {
    const comment = discussionData.comments.find((item) => item.id === commentId)
    if (!comment?.text) return
    setEditingCommentId(comment.id)
    setCommentEditForm({ text: comment.text, hasSpoiler: comment.hasSpoiler })
    setDiscussionNotice('')
  }

  async function saveCommentEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingCommentId) return
    setIsSavingDiscussion(true)
    setDiscussionError('')
    setDiscussionNotice('')
    try {
      await updateBookComment(editingCommentId, commentEditForm)
      setEditingCommentId(null)
      await refreshDiscussion()
      setDiscussionNotice('Комментарий обновлён.')
    } catch (error) {
      setDiscussionError(error instanceof Error ? error.message : 'Не удалось обновить комментарий.')
    } finally {
      setIsSavingDiscussion(false)
    }
  }

  async function removeComment(commentId: string) {
    if (!window.confirm('Удалить свой комментарий?')) return
    setIsSavingDiscussion(true)
    setDiscussionError('')
    setDiscussionNotice('')
    try {
      await deleteBookComment(commentId)
      if (editingCommentId === commentId) setEditingCommentId(null)
      await refreshDiscussion()
      setDiscussionNotice('Комментарий удалён.')
    } catch (error) {
      setDiscussionError(error instanceof Error ? error.message : 'Не удалось удалить комментарий.')
    } finally {
      setIsSavingDiscussion(false)
    }
  }

  function openNewBookForm() {
    if (!currentUser) {
      openSignInPrompt('Войди или зарегистрируйся, чтобы добавить книгу.')
      return
    }
    setEditingBookId(null)
    setBookForm(emptyBookForm)
    setBookFormError('')
    setBookSearchResults([])
    setBookSearchMessage('')
    setIsBookFormOpen(true)
  }

  function openEditBookForm(bookId: string) {
    if (!currentUser) {
      openSignInPrompt('Войди или зарегистрируйся, чтобы изменить книгу.')
      return
    }
    const record = bookRecords.find((book) => book.id === bookId)
    if (!record) return

    setEditingBookId(record.id)
    setBookForm({
      title: record.title,
      author: record.author,
      genre: record.genre ?? '',
      publishedAt: record.publishedAt?.toString() ?? '',
      isbn: record.isbn ?? '',
      externalUrl: record.externalUrl ?? '',
      description: record.description ?? '',
    })
    setBookFormError('')
    setBookSearchResults([])
    setBookSearchMessage('')
    setIsBookFormOpen(true)
  }

  async function searchOnlineBooks() {
    const title = bookForm.title.trim()
    if (title.length < 2) {
      setBookSearchResults([])
      setBookSearchMessage('Сначала введи название книги.')
      return
    }

    setIsSearchingBooks(true)
    setBookSearchResults([])
    setBookSearchMessage('')
    try {
      const search = await searchBookCatalogs(title)
      setBookSearchResults(search.results)
      if (search.unavailableSources.length > 0) {
        setBookSearchMessage(
          search.results.length > 0
            ? `${search.unavailableSources.join('; ')}. Показываю доступные результаты.`
            : `Не удалось выполнить поиск: ${search.unavailableSources.join('; ')}.`,
        )
      } else if (search.results.length === 0) {
        setBookSearchMessage('Совпадений не найдено. Проверь название или попробуй другое.')
      }
    } catch (error) {
      setBookSearchMessage(
        error instanceof Error ? error.message : 'Не удалось выполнить поиск книг.',
      )
    } finally {
      setIsSearchingBooks(false)
    }
  }

  function chooseOnlineBook(book: BookSearchResult) {
    setBookForm((current) => ({
      ...current,
      title: book.title,
      author: book.author || current.author,
      genre: book.genre ?? current.genre,
      publishedAt: book.publishedAt?.toString() ?? current.publishedAt,
      isbn: book.isbn ?? current.isbn,
      externalUrl: book.externalUrl,
    }))
    setBookSearchResults([])
    setBookSearchMessage(`Данные подставлены из ${book.source}. Проверь их перед сохранением.`)
  }

  async function submitBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!currentUser) {
      openSignInPrompt('Войди или зарегистрируйся, чтобы сохранить книгу.')
      return
    }
    setBookFormError('')
    const year = bookForm.publishedAt.trim()
    const parsedYear = year ? Number(year) : undefined

    if (
      parsedYear !== undefined &&
      (!Number.isInteger(parsedYear) || parsedYear < 1000 || parsedYear > 2100)
    ) {
      setBookFormError('Укажи год от 1000 до 2100.')
      return
    }

    const input: BookInput = {
      title: bookForm.title,
      author: bookForm.author,
      ...(bookForm.isbn.trim() ? { isbn: bookForm.isbn.trim() } : {}),
      ...(bookForm.externalUrl.trim() ? { externalUrl: bookForm.externalUrl.trim() } : {}),
      ...(bookForm.genre.trim() ? { genre: bookForm.genre.trim() } : {}),
      ...(parsedYear !== undefined ? { publishedAt: parsedYear } : {}),
      ...(bookForm.description.trim() ? { description: bookForm.description.trim() } : {}),
    }

    setIsSavingBook(true)
    try {
      const savedBook = editingBookId
        ? await updateBook(editingBookId, input)
        : await createBook(input)
      setBookRecords((current) =>
        editingBookId
          ? current.map((book) => (book.id === savedBook.id ? savedBook : book))
          : [...current, savedBook],
      )
      setIsBookFormOpen(false)
      setBookForm(emptyBookForm)
      setEditingBookId(null)
    } catch (error) {
      setBookFormError(
        error instanceof Error ? error.message : 'Не удалось сохранить книгу.',
      )
    } finally {
      setIsSavingBook(false)
    }
  }

  function openAuthDialog() {
    if (!currentUser) setAuthMode('login')
    setAuthForm(emptyAuthForm)
    setAuthError('')
    setIsAuthDialogOpen(true)
  }

  function openSignInPrompt(message = 'Войди или зарегистрируйся, чтобы сохранить статус книги.') {
    openAuthDialog()
    setAuthError(message)
  }

  function closeAuthDialog() {
    setIsAuthDialogOpen(false)
    setAuthForm(emptyAuthForm)
    setAuthError('')
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAuthError('')

    if (authMode === 'register' && authForm.password !== authForm.passwordConfirmation) {
      setAuthError('Пароли не совпадают.')
      return
    }

    setIsSubmittingAuth(true)
    try {
      const user =
        authMode === 'register'
          ? await registerUser({
              name: authForm.name,
              email: authForm.email,
              password: authForm.password,
            })
          : await loginUser({
              email: authForm.email,
              password: authForm.password,
            })
      setCurrentUser(user)
      setAuthForm(emptyAuthForm)
      setIsAuthDialogOpen(false)
      try {
        const records = await listReadingStatuses()
        setStatuses(Object.fromEntries(records.map(({ bookId, status }) => [bookId, status])))
        setStatusError('')
      } catch (error) {
        setStatusError(
          error instanceof Error ? error.message : 'Не удалось загрузить статусы чтения.',
        )
      }
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Не удалось выполнить вход.')
    } finally {
      setIsSubmittingAuth(false)
    }
  }

  async function signOut() {
    setAuthError('')
    setIsSubmittingAuth(true)
    try {
      await logoutUser()
      setCurrentUser(null)
      setStatuses({})
      setStatusError('')
      setIsBookFormOpen(false)
      setBookForm(emptyBookForm)
      setEditingBookId(null)
      closeAuthDialog()
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Не удалось выйти из аккаунта.')
    } finally {
      setIsSubmittingAuth(false)
    }
  }

  function toggleMusic() {
    const player = musicPlayerRef.current
    if (!player) {
      setAudioError('Не удалось открыть аудиоплеер.')
      return
    }

    setAudioError('')
    if (player.paused) {
      playMusic(player)
    } else {
      musicPlaybackAttemptRef.current += 1
      player.pause()
    }
  }

  function playMusic(player: HTMLAudioElement) {
    const attempt = musicPlaybackAttemptRef.current + 1
    musicPlaybackAttemptRef.current = attempt
    player.volume = musicVolume
    void player.play().catch(() => {
      if (musicPlaybackAttemptRef.current !== attempt) return
      setIsMusicPlaying(false)
      setAudioError('Не удалось загрузить музыку. Проверь интернет или попробуй позже.')
    })
  }

  function selectMusicTrack(trackId: string) {
    const track = musicTracks.find((item) => item.id === trackId)
    if (!track) {
      setAudioError('Не удалось выбрать музыкальную запись.')
      return
    }

    const player = musicPlayerRef.current
    const wasPlaying = player !== null && !player.paused
    setSelectedTrackId(track.id)
    setAudioError('')
    if (!player) return

    musicPlaybackAttemptRef.current += 1
    player.pause()
    player.src = track.source
    if (wasPlaying) playMusic(player)
  }

  function playPageTurnSound() {
    if (!isPageTurnSoundEnabled) return

    if (typeof window.AudioContext === 'undefined') {
      setAudioError('Этот браузер не поддерживает звук перелистывания.')
      return
    }

    const context = audioContextRef.current ?? new window.AudioContext()
    audioContextRef.current = context
    if (context.state === 'suspended') {
      void context.resume().catch(() => {
        setAudioError('Браузер не разрешил воспроизвести звук перелистывания.')
      })
    }

    const duration = 0.18
    const now = context.currentTime
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let index = 0; index < samples.length; index += 1) {
      samples[index] = (Math.random() * 2 - 1) * (1 - index / samples.length)
    }

    const source = context.createBufferSource()
    const filter = context.createBiquadFilter()
    const gain = context.createGain()
    source.buffer = buffer
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(1500, now)
    filter.frequency.exponentialRampToValueAtTime(450, now + duration)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.018, now + 0.025)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    source.connect(filter)
    filter.connect(gain)
    gain.connect(context.destination)
    source.start(now)
    source.stop(now + duration)
    source.onended = () => {
      source.disconnect()
      filter.disconnect()
      gain.disconnect()
    }
  }

  function changeView(nextView: View) {
    if (nextView !== view) playPageTurnSound()
    setView(nextView)
    setQuery('')
    setSelectedGenre('Все книги')
  }

  return (
    <div className="site-shell">
      <header className="topbar">
        <a
          className="brand"
          href="#home"
          onClick={(event) => {
            event.preventDefault()
            changeView('discover')
          }}
          aria-label="BookMatch — на главную"
        >
          <span className="brand-mark">
            <BookIcon />
          </span>
          <span>
            <strong>BookMatch</strong>
            <small>книжный клуб</small>
          </span>
        </a>

        <nav className="main-nav" aria-label="Главная навигация">
          <button
            className={view === 'discover' ? 'nav-link active' : 'nav-link'}
            onClick={() => changeView('discover')}
            type="button"
          >
            Найти книгу
          </button>
          <button
            className={view === 'shelf' ? 'nav-link active' : 'nav-link'}
            onClick={() => changeView('shelf')}
            type="button"
          >
            Моя полка <span className="nav-count">{shelfCount}</span>
          </button>
          <button
            className={view === 'discussions' ? 'nav-link active' : 'nav-link'}
            onClick={() => changeView('discussions')}
            type="button"
          >
            Обсуждения
          </button>
        </nav>

        <div className="audio-controls">
          <button
            className="audio-toggle"
            type="button"
            aria-expanded={isAudioPanelOpen}
            aria-controls="audio-panel"
            aria-label="Настройки музыки и звуков"
            onClick={() => setIsAudioPanelOpen((open) => !open)}
          >
            <span aria-hidden="true">♫</span>
            <span className="audio-toggle-label">Звук</span>
          </button>
          {isAudioPanelOpen && (
            <section className="audio-panel" id="audio-panel" aria-label="Музыка и звуки">
              <div className="audio-panel-heading">
                <h2>Музыка для чтения</h2>
                <button
                  className="audio-panel-close"
                  type="button"
                  aria-label="Закрыть настройки звука"
                  onClick={() => setIsAudioPanelOpen(false)}
                >
                  ×
                </button>
              </div>
              <label className="audio-track-label" htmlFor="music-track">
                Классическая музыка
              </label>
              <select
                id="music-track"
                value={selectedTrackId}
                onChange={(event) => selectMusicTrack(event.currentTarget.value)}
              >
                {musicTracks.map((track) => (
                  <option key={track.id} value={track.id}>
                    {track.title}
                  </option>
                ))}
              </select>
              <div className="audio-player-row">
                <button
                  className="audio-play-button"
                  type="button"
                  aria-pressed={isMusicPlaying}
                  onClick={toggleMusic}
                >
                  {isMusicPlaying ? 'Пауза' : 'Включить'}
                </button>
                <label className="audio-volume-label" htmlFor="music-volume">
                  Громкость
                  <span>{Math.round(musicVolume * 100)}%</span>
                </label>
              </div>
              <input
                className="audio-volume-slider"
                id="music-volume"
                type="range"
                min="0"
                max="0.5"
                step="0.01"
                value={musicVolume}
                aria-label="Громкость музыки"
                onChange={(event) => {
                  const volume = Number(event.currentTarget.value)
                  setMusicVolume(volume)
                  if (musicPlayerRef.current) musicPlayerRef.current.volume = volume
                }}
              />
              <label className="audio-sound-toggle">
                <input
                  type="checkbox"
                  checked={isPageTurnSoundEnabled}
                  onChange={(event) => setIsPageTurnSoundEnabled(event.currentTarget.checked)}
                />
                Тихий звук перелистывания
              </label>
              {audioError && (
                <p className="audio-error" role="alert">
                  {audioError}
                </p>
              )}
              <a className="audio-credits-link" href="/audio/ATTRIBUTION.html" target="_blank" rel="noreferrer">
                Авторы и лицензии записей
              </a>
            </section>
          )}
          <audio
            ref={musicPlayerRef}
            src={selectedTrack.source}
            preload="none"
            loop
            onPlay={() => setIsMusicPlaying(true)}
            onPause={() => setIsMusicPlaying(false)}
            onError={(event) => {
              const error = event.currentTarget.error
              if (!error || error.code === 1) return
              setIsMusicPlaying(false)
              setAudioError('Не удалось загрузить эту запись. Проверь интернет или попробуй позже.')
            }}
          />
        </div>

        <button
          className="profile-button"
          type="button"
          onClick={openAuthDialog}
          disabled={isCheckingSession}
          aria-label={currentUser ? `Профиль ${currentUser.name}` : 'Войти или зарегистрироваться'}
        >
          <span className="profile-avatar">
            {currentUser ? currentUser.name.slice(0, 1).toLocaleUpperCase('ru') : 'Ч'}
          </span>
          <span className="profile-name">
            {currentUser?.name ?? (isCheckingSession ? 'Проверка…' : 'Войти')}
          </span>
          <span className="profile-chevron" aria-hidden="true">⌄</span>
        </button>
      </header>

      {isAuthDialogOpen && (
        <div className="auth-backdrop" onClick={closeAuthDialog}>
          <section
            className="auth-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-dialog-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="auth-dialog-heading">
              <div>
                <span className="eyebrow section-eyebrow">КНИЖНЫЙ КЛУБ</span>
                <h2 id="auth-dialog-title">
                  {currentUser
                    ? 'Твой профиль'
                    : authMode === 'register'
                      ? 'Создать аккаунт'
                      : 'С возвращением'}
                </h2>
              </div>
              <button
                className="form-close-button"
                type="button"
                onClick={closeAuthDialog}
                aria-label="Закрыть окно"
              >
                ×
              </button>
            </div>

            {currentUser ? (
              <div className="auth-profile">
                <p>{currentUser.name}</p>
                <span>{currentUser.email}</span>
                {authError && <p className="api-error" role="alert">{authError}</p>}
                <button
                  className="shelf-button"
                  type="button"
                  onClick={signOut}
                  disabled={isSubmittingAuth}
                >
                  {isSubmittingAuth ? 'Выхожу…' : 'Выйти из аккаунта'}
                </button>
              </div>
            ) : (
              <>
                <form className="auth-form" onSubmit={submitAuth}>
                  {authMode === 'register' && (
                    <label>
                      Имя
                      <input
                        autoComplete="name"
                        required
                        minLength={2}
                        maxLength={60}
                        value={authForm.name}
                        onChange={(event) =>
                          setAuthForm((current) => ({ ...current, name: event.target.value }))
                        }
                      />
                    </label>
                  )}
                  <label>
                    Электронная почта
                    <input
                      type="email"
                      autoComplete="username"
                      required
                      maxLength={254}
                      value={authForm.email}
                      onChange={(event) =>
                        setAuthForm((current) => ({ ...current, email: event.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Пароль
                    <input
                      type="password"
                      autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                      required
                      minLength={authMode === 'register' ? 12 : undefined}
                      maxLength={128}
                      value={authForm.password}
                      onChange={(event) =>
                        setAuthForm((current) => ({ ...current, password: event.target.value }))
                      }
                    />
                  </label>
                  {authMode === 'register' && (
                    <label>
                      Повтори пароль
                      <input
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={12}
                        maxLength={128}
                        value={authForm.passwordConfirmation}
                        onChange={(event) =>
                          setAuthForm((current) => ({
                            ...current,
                            passwordConfirmation: event.target.value,
                          }))
                        }
                      />
                    </label>
                  )}
                  {authMode === 'register' && (
                    <p className="auth-hint">Используй пароль длиной не менее 12 символов.</p>
                  )}
                  {authError && <p className="api-error" role="alert">{authError}</p>}
                  <button className="shelf-button auth-submit" type="submit" disabled={isSubmittingAuth}>
                    {isSubmittingAuth
                      ? 'Подожди…'
                      : authMode === 'register'
                        ? 'Зарегистрироваться'
                        : 'Войти'}
                  </button>
                </form>
                <p className="auth-switch">
                  {authMode === 'register' ? 'Уже есть аккаунт?' : 'Впервые в клубе?'}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode(authMode === 'register' ? 'login' : 'register')
                      setAuthError('')
                    }}
                  >
                    {authMode === 'register' ? 'Войти' : 'Создать аккаунт'}
                  </button>
                </p>
              </>
            )}
          </section>
        </div>
      )}

      <main id="home">
        {view === 'discover' && (
          <section className="welcome-panel page-turn" aria-labelledby="welcome-title">
            <div className="welcome-copy">
              <span className="eyebrow">
                <span className="eyebrow-line" />
                ТВОЙ ТИХИЙ УГОЛОК ДЛЯ ЧТЕНИЯ
              </span>
              <h1 id="welcome-title">
                Найди историю,
                <br />
                <em>в которую захочется исчезнуть.</em>
              </h1>
              <p>
                Книги по настроению, уютные обсуждения и место для всего,
                что хочется прочитать.
              </p>
              <label className="search-box">
                <SearchIcon />
                <input
                  type="search"
                  placeholder="Название книги или автор"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  aria-label="Поиск книги или автора"
                />
                <span className="search-shortcut">ПОИСК</span>
              </label>
              <div className="welcome-note">
                <span className="welcome-note-icon" aria-hidden="true">✦</span>
                <span>Место, где книжные истории встречают своих читателей.</span>
              </div>
            </div>
            <div className="welcome-art" aria-hidden="true">
              <div className="art-glow" />
              <div className="art-book art-book-back" />
              <div className="art-book art-book-middle" />
              <div className="art-book art-book-front">
                <span>a little<br />more wonder</span>
                <i />
              </div>
              <div className="art-sparkle sparkle-one">✦</div>
              <div className="art-sparkle sparkle-two">✧</div>
              <div className="art-caption">a good book<br />changes everything</div>
            </div>
            <div className="welcome-footer">
              <span>ЛИСТАЙ МЕДЛЕННО</span>
              <span className="welcome-footer-rule" />
              <span>ТВОЯ СЛЕДУЮЩАЯ ГЛАВА НАЧИНАЕТСЯ ЗДЕСЬ</span>
            </div>
          </section>
        )}

        {view === 'discover' && (
          <section className="discover-section page-turn" aria-labelledby="books-heading">
            <div className="section-heading">
              <div>
                <span className="eyebrow section-eyebrow">ПОЛКА БИБЛИОТЕКАРЯ</span>
                <h2 id="books-heading">Книги для неспешного вечера</h2>
                <p>Проверенная классика и истории, к которым возвращаются.</p>
              </div>
              <div className="section-actions">
                <button className="add-book-button" type="button" onClick={openNewBookForm}>
                  + Добавить книгу
                </button>
                <button
                  className="text-button"
                  type="button"
                  onClick={() => changeView('shelf')}
                >
                  Моя полка <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>

            {bookError && <p className="api-error" role="alert">Ошибка загрузки: {bookError}</p>}
            {statusError && <p className="api-error" role="alert">{statusError}</p>}

            {isBookFormOpen && currentUser && (
              <form className="book-form" onSubmit={submitBook}>
                <div className="book-form-heading">
                  <h3>{editingBookId ? 'Изменить книгу' : 'Добавить книгу'}</h3>
                  <button
                    className="form-close-button"
                    type="button"
                    onClick={() => setIsBookFormOpen(false)}
                    aria-label="Закрыть форму"
                  >
                    ×
                  </button>
                </div>
                <div className="book-form-grid">
                  <div className="book-title-search">
                    <label htmlFor="book-search-title">Название *</label>
                    <div className="book-title-search-row">
                      <input
                        id="book-search-title"
                        required
                        minLength={2}
                        maxLength={120}
                        value={bookForm.title}
                        disabled={isSearchingBooks}
                        onChange={(event) => {
                          setBookForm((current) => ({ ...current, title: event.target.value }))
                          setBookSearchResults([])
                          setBookSearchMessage('')
                        }}
                      />
                      <button
                        className="book-search-button"
                        type="button"
                        disabled={isSearchingBooks}
                        onClick={() => void searchOnlineBooks()}
                      >
                        {isSearchingBooks ? 'Ищу…' : 'Найти книгу'}
                      </button>
                    </div>
                    <p className="book-search-hint">
                      Поиск отправит название в Google Books и Open Library.
                    </p>
                  </div>
                  {bookSearchMessage && (
                    <p className="book-search-message" role="status">
                      {bookSearchMessage}
                    </p>
                  )}
                  {bookSearchResults.length > 0 && (
                    <div className="book-search-results" aria-label="Результаты поиска книг">
                      {bookSearchResults.map((book) => (
                        <article className="book-search-result" key={book.id}>
                          <div className="book-search-result-copy">
                            <strong>{book.title}</strong>
                            <span>{book.author || 'Автор не указан в каталоге'}</span>
                            <small>
                              {book.source}
                              {book.publishedAt ? ` · ${book.publishedAt}` : ''}
                            </small>
                          </div>
                          <button
                            className="book-search-select"
                            type="button"
                            onClick={() => chooseOnlineBook(book)}
                          >
                            Выбрать
                          </button>
                        </article>
                      ))}
                    </div>
                  )}
                  <label>
                    Автор *
                    <input
                      required
                      minLength={2}
                      maxLength={120}
                      value={bookForm.author}
                      onChange={(event) =>
                        setBookForm((current) => ({ ...current, author: event.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Жанр
                    <input
                      maxLength={40}
                      value={bookForm.genre}
                      onChange={(event) =>
                        setBookForm((current) => ({ ...current, genre: event.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Год издания
                    <input
                      type="number"
                      min={1000}
                      max={2100}
                      step={1}
                      value={bookForm.publishedAt}
                      onChange={(event) =>
                        setBookForm((current) => ({
                          ...current,
                          publishedAt: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label>
                    ISBN
                    <input
                      maxLength={17}
                      value={bookForm.isbn}
                      onChange={(event) =>
                        setBookForm((current) => ({ ...current, isbn: event.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Ссылка на книгу
                    <input
                      type="url"
                      placeholder="https://..."
                      value={bookForm.externalUrl}
                      onChange={(event) =>
                        setBookForm((current) => ({
                          ...current,
                          externalUrl: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label className="book-form-description">
                    Описание
                    <textarea
                      maxLength={2000}
                      rows={3}
                      value={bookForm.description}
                      onChange={(event) =>
                        setBookForm((current) => ({
                          ...current,
                          description: event.target.value,
                        }))
                      }
                    />
                  </label>
                </div>
                {bookFormError && <p className="api-error" role="alert">{bookFormError}</p>}
                <button className="shelf-button" type="submit" disabled={isSavingBook}>
                  {isSavingBook ? 'Сохраняю…' : editingBookId ? 'Сохранить изменения' : 'Сохранить книгу'}
                </button>
              </form>
            )}

            <div className="genre-row" aria-label="Фильтр по жанру">
              {genres.map((genre) => (
                <button
                  className={selectedGenre === genre ? 'genre-chip selected' : 'genre-chip'}
                  key={genre}
                  onClick={() => setSelectedGenre(genre)}
                  type="button"
                >
                  {genre}
                </button>
              ))}
            </div>

            {isLoadingBooks ? (
              <p className="api-message" role="status">Загружаю книги из базы…</p>
            ) : visibleBooks.length > 0 ? (
              <div className="book-grid">
                {visibleBooks.map((book, index) => {
                  const status = statuses[book.id]

                  return (
                    <article
                      className="book-card"
                      key={book.id}
                      style={{ animationDelay: `${index * 70}ms` }}
                    >
                      <div className="book-card-top">
                        <BookCover book={book} />
                        <div className="book-card-meta">
                          <span className="book-genre">{book.genre}</span>
                          <span className="book-rating">BookMatch</span>
                        </div>
                      </div>
                      <div className="book-card-copy">
                        <h3>{book.title}</h3>
                        <p className="book-author">
                          {book.author}{book.year ? ` · ${book.year}` : ''}
                        </p>
                        <p className="book-description">{book.description}</p>
                        <div className="book-card-actions">
                          {book.externalUrl && (
                            <a
                              className="book-external-link"
                              href={book.externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Открыть книгу ↗
                            </a>
                          )}
                          {currentUser ? (
                            <>
                              <select
                                className="reading-status-select"
                                aria-label={`Статус книги «${book.title}»`}
                                value={status ?? ''}
                                onChange={(event) => {
                                  const nextStatus = parseReadingStatus(event.target.value)
                                  if (nextStatus) void changeBookStatus(book.id, nextStatus)
                                }}
                              >
                                <option value="" disabled>Выбери статус</option>
                                {Object.entries(statusLabels).map(([value, label]) => (
                                  <option key={value} value={value}>{label}</option>
                                ))}
                              </select>
                              {status && (
                                <button
                                  className="remove-status-button"
                                  type="button"
                                  onClick={() => void changeBookStatus(book.id, null)}
                                >
                                  Убрать с полки
                                </button>
                              )}
                            </>
                          ) : (
                            <button
                              className="shelf-button"
                              type="button"
                              onClick={() => openSignInPrompt()}
                            >
                              Войти, чтобы сохранить
                            </button>
                          )}
                          <button
                            className="edit-book-button"
                            onClick={() => openEditBookForm(book.id)}
                            type="button"
                          >
                            {currentUser ? 'Изменить' : 'Войти, чтобы изменить'}
                          </button>
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            ) : (
              <div className="empty-state">
                <span aria-hidden="true">⌕</span>
                <h3>Книги не найдены</h3>
                <p>Попробуй изменить запрос или выбрать другой жанр.</p>
              </div>
            )}
          </section>
        )}

        {view === 'shelf' && (
          <section className="interior-page page-turn" aria-labelledby="shelf-heading">
            <div className="interior-heading">
              <span className="eyebrow section-eyebrow">ТВОЯ КОЛЛЕКЦИЯ</span>
              <h1 id="shelf-heading">Моя книжная полка</h1>
              <p>Книги, которые ты выбрал для своей читательской главы.</p>
            </div>
            {statusError && <p className="api-error" role="alert">{statusError}</p>}
            {isLoadingBooks ? (
              <p className="api-message" role="status">Загружаю книги из базы…</p>
            ) : visibleBooks.length > 0 ? (
              <div className="book-grid">
                {visibleBooks.map((book) => {
                  const status = statuses[book.id]
                  return (
                    <article className="book-card shelf-card" key={book.id}>
                      <div className="book-card-top">
                        <BookCover book={book} />
                        <span className="status-pill">
                          {statusLabels[status ?? 'WANT_TO_READ']}
                        </span>
                      </div>
                      <div className="book-card-copy">
                        <span className="book-genre">{book.genre}</span>
                        <h3>{book.title}</h3>
                        <p className="book-author">{book.author}</p>
                        {book.externalUrl && (
                          <a
                            className="book-external-link"
                            href={book.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Открыть книгу ↗
                          </a>
                        )}
                        <select
                          className="reading-status-select"
                          aria-label={`Статус книги «${book.title}»`}
                          value={status ?? 'WANT_TO_READ'}
                          onChange={(event) => {
                            const nextStatus = parseReadingStatus(event.target.value)
                            if (nextStatus) void changeBookStatus(book.id, nextStatus)
                          }}
                        >
                          {Object.entries(statusLabels).map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                          ))}
                        </select>
                        <button
                          className="remove-status-button"
                          type="button"
                          onClick={() => void changeBookStatus(book.id, null)}
                        >
                          Убрать с полки
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            ) : (
              <div className="empty-state">
                <span aria-hidden="true">⌕</span>
                <h3>Полка пока пуста</h3>
                <p>
                  {currentUser
                    ? 'Добавь книгу из подборки — и она появится здесь.'
                    : 'Войди в аккаунт, чтобы сохранять книги на своей полке.'}
                </p>
                {currentUser ? (
                  <button className="shelf-button" onClick={() => changeView('discover')} type="button">
                    Перейти к книгам
                  </button>
                ) : (
                  <button className="shelf-button" onClick={() => openSignInPrompt()} type="button">
                    Войти
                  </button>
                )}
              </div>
            )}
          </section>
        )}

        {view === 'discussions' && (
          <section className="interior-page page-turn" aria-labelledby="discussion-heading">
            <div className="interior-heading">
              <span className="eyebrow section-eyebrow">РАЗГОВОРЫ О КНИГАХ</span>
              <h1 id="discussion-heading">Обсуждения у камина</h1>
              <p>Оставляй отзывы и комментарии. Спойлеры увидят только читатели книги.</p>
            </div>
            <label className="discussion-book-picker">
              Книга для обсуждения
              <select
                value={activeDiscussionBookId}
                disabled={books.length === 0}
                onChange={(event) => {
                  setDiscussionBookId(event.target.value)
                  setDiscussionError('')
                  setDiscussionNotice('')
                  setEditingReviewId(null)
                  setEditingCommentId(null)
                  setReviewForm({ rating: 5, text: '', hasSpoiler: false })
                  setCommentText('')
                  setCommentHasSpoiler(false)
                }}
              >
                {books.map((book) => (
                  <option key={book.id} value={book.id}>
                    {book.title} — {book.author}
                  </option>
                ))}
              </select>
            </label>

            {discussionError && <p className="api-error discussion-feedback" role="alert">{discussionError}</p>}
            {discussionNotice && <p className="discussion-success" role="status">{discussionNotice}</p>}
            {discussionBook && currentUser && statuses[discussionBook.id] !== 'READ' && (
              <div className="discussion-read-prompt">
                <span>Отметь книгу как прочитанную, чтобы открыть тексты со спойлерами.</span>
                <button
                  type="button"
                  className="read-button"
                  onClick={() => void changeBookStatus(discussionBook.id, 'READ')}
                >
                  Я прочитал(а)
                </button>
              </div>
            )}

            {!discussionBook && (
              <div className="empty-state">
                <h3>В каталоге пока нет книг</h3>
                <p>Добавь книгу в каталоге, чтобы начать обсуждение.</p>
              </div>
            )}

            {discussionBook && isLoadingDiscussion && (
              <p className="discussion-loading" role="status">Загружаем обсуждение…</p>
            )}

            {discussionBook && !isLoadingDiscussion && (
              <div className="discussion-content">
                <section className="discussion-section" aria-labelledby="reviews-heading">
                  <div className="discussion-section-heading">
                    <h2 id="reviews-heading">Отзывы</h2>
                    <span>{discussionData.reviews.length}</span>
                  </div>

                  {discussionData.reviews.length === 0 ? (
                    <p className="discussion-empty">Пока нет отзывов. Стань первым читателем!</p>
                  ) : (
                    <div className="discussion-list">
                      {discussionData.reviews.map((review) => (
                        <article className="discussion-entry" key={review.id}>
                          <div className="discussion-entry-heading">
                            <div>
                              <strong>{review.authorName}</strong>
                              <span className="discussion-rating" aria-label={`Оценка ${review.rating} из 5`}>
                                {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
                              </span>
                            </div>
                            <time dateTime={review.createdAt}>
                              {new Date(review.createdAt).toLocaleDateString('ru')}
                            </time>
                          </div>
                          {review.spoilerHidden ? (
                            <p className="spoiler-hidden">Текст отзыва скрыт как спойлер. Отметь книгу прочитанной, чтобы открыть его.</p>
                          ) : (
                            <p className="discussion-entry-text">{review.text}</p>
                          )}
                          {review.hasSpoiler && !review.spoilerHidden && (
                            <span className="spoiler-label">Содержит спойлер</span>
                          )}
                          {review.canEdit && (
                            <div className="discussion-entry-actions">
                              <button
                                type="button"
                                disabled={isSavingDiscussion || review.spoilerHidden}
                                onClick={() => beginReviewEdit(review.id)}
                              >
                                Изменить
                              </button>
                              <button
                                type="button"
                                disabled={isSavingDiscussion}
                                onClick={() => void removeReview(review.id)}
                              >
                                Удалить
                              </button>
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  )}

                  {currentUser ? (
                    ownReview && !editingReviewId ? (
                      <p className="discussion-form-note">
                        {ownReview.spoilerHidden
                          ? 'Твой отзыв сохранён, но его текст скрыт до отметки книги прочитанной.'
                          : 'Ты уже оставил(а) отзыв на эту книгу. Его можно изменить выше.'}
                      </p>
                    ) : (
                      <form className="discussion-form" onSubmit={submitReview}>
                        <h3>{editingReviewId ? 'Изменить отзыв' : 'Оставить отзыв'}</h3>
                        <label>
                          Оценка
                          <select
                            value={reviewForm.rating}
                            onChange={(event) =>
                              setReviewForm((current) => ({ ...current, rating: Number(event.target.value) }))
                            }
                          >
                            {[5, 4, 3, 2, 1].map((rating) => (
                              <option key={rating} value={rating}>{rating} из 5</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Текст отзыва
                          <textarea
                            required
                            minLength={2}
                            maxLength={3000}
                            value={reviewForm.text}
                            onChange={(event) =>
                              setReviewForm((current) => ({ ...current, text: event.target.value }))
                            }
                          />
                        </label>
                        <label className="discussion-checkbox">
                          <input
                            type="checkbox"
                            checked={reviewForm.hasSpoiler}
                            onChange={(event) =>
                              setReviewForm((current) => ({ ...current, hasSpoiler: event.target.checked }))
                            }
                          />
                          В отзыве есть спойлер
                        </label>
                        <div className="discussion-form-actions">
                          <button className="shelf-button" type="submit" disabled={isSavingDiscussion}>
                            {isSavingDiscussion ? 'Сохраняем…' : editingReviewId ? 'Сохранить' : 'Опубликовать отзыв'}
                          </button>
                          {editingReviewId && (
                            <button
                              className="discussion-cancel-button"
                              type="button"
                              onClick={() => {
                                setEditingReviewId(null)
                                setReviewForm({ rating: 5, text: '', hasSpoiler: false })
                              }}
                            >
                              Отмена
                            </button>
                          )}
                        </div>
                      </form>
                    )
                  ) : (
                    <button className="shelf-button" type="button" onClick={() => openSignInPrompt('Войди или зарегистрируйся, чтобы оставить отзыв.')}>
                      Войти, чтобы оставить отзыв
                    </button>
                  )}
                </section>

                <section className="discussion-section" aria-labelledby="comments-heading">
                  <div className="discussion-section-heading">
                    <h2 id="comments-heading">Комментарии</h2>
                    <span>{discussionData.comments.length}</span>
                  </div>
                  {discussionData.comments.length === 0 ? (
                    <p className="discussion-empty">Пока нет комментариев.</p>
                  ) : (
                    <div className="discussion-list">
                      {discussionData.comments.map((comment) => (
                        <article className="discussion-entry" key={comment.id}>
                          <div className="discussion-entry-heading">
                            <strong>{comment.authorName}</strong>
                            <time dateTime={comment.createdAt}>
                              {new Date(comment.createdAt).toLocaleDateString('ru')}
                            </time>
                          </div>
                          {editingCommentId === comment.id ? (
                            <form className="discussion-edit-form" onSubmit={saveCommentEdit}>
                              <textarea
                                required
                                minLength={2}
                                maxLength={2000}
                                value={commentEditForm.text}
                                onChange={(event) =>
                                  setCommentEditForm((current) => ({ ...current, text: event.target.value }))
                                }
                              />
                              <label className="discussion-checkbox">
                                <input
                                  type="checkbox"
                                  checked={commentEditForm.hasSpoiler}
                                  onChange={(event) =>
                                    setCommentEditForm((current) => ({ ...current, hasSpoiler: event.target.checked }))
                                  }
                                />
                                В комментарии есть спойлер
                              </label>
                              <div className="discussion-form-actions">
                                <button className="shelf-button" type="submit" disabled={isSavingDiscussion}>
                                  Сохранить
                                </button>
                                <button
                                  className="discussion-cancel-button"
                                  type="button"
                                  onClick={() => setEditingCommentId(null)}
                                >
                                  Отмена
                                </button>
                              </div>
                            </form>
                          ) : comment.spoilerHidden ? (
                            <p className="spoiler-hidden">Комментарий скрыт как спойлер. Отметь книгу прочитанной, чтобы открыть его.</p>
                          ) : (
                            <p className="discussion-entry-text">{comment.text}</p>
                          )}
                          {comment.hasSpoiler && !comment.spoilerHidden && (
                            <span className="spoiler-label">Содержит спойлер</span>
                          )}
                          {comment.canEdit && (
                            <div className="discussion-entry-actions">
                              <button
                                type="button"
                                disabled={isSavingDiscussion || comment.spoilerHidden}
                                onClick={() => beginCommentEdit(comment.id)}
                              >
                                Изменить
                              </button>
                              <button
                                type="button"
                                disabled={isSavingDiscussion}
                                onClick={() => void removeComment(comment.id)}
                              >
                                Удалить
                              </button>
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  )}

                  {currentUser ? (
                    <form className="discussion-form" onSubmit={submitComment}>
                      <h3>Написать комментарий</h3>
                      <label>
                        Текст комментария
                        <textarea
                          required
                          minLength={2}
                          maxLength={2000}
                          value={commentText}
                          onChange={(event) => setCommentText(event.target.value)}
                        />
                      </label>
                      <label className="discussion-checkbox">
                        <input
                          type="checkbox"
                          checked={commentHasSpoiler}
                          onChange={(event) => setCommentHasSpoiler(event.target.checked)}
                        />
                        В комментарии есть спойлер
                      </label>
                      <button className="shelf-button" type="submit" disabled={isSavingDiscussion}>
                        {isSavingDiscussion ? 'Отправляем…' : 'Добавить комментарий'}
                      </button>
                    </form>
                  ) : (
                    <button className="shelf-button" type="button" onClick={() => openSignInPrompt('Войди или зарегистрируйся, чтобы написать комментарий.')}>
                      Войти, чтобы комментировать
                    </button>
                  )}
                </section>
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="site-footer">
        <span className="footer-brand">BookMatch</span>
        <span>Место для хороших историй.</span>
        <span className="footer-mark">СДЕЛАНО С ЛЮБОВЬЮ К КНИГАМ</span>
      </footer>
    </div>
  )
}

export default App
