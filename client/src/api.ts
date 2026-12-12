export interface BookRecord {
  id: string
  title: string
  author: string
  isbn: string | null
  externalUrl: string | null
  genre: string | null
  publishedAt: number | null
  description: string | null
  createdAt: string
  updatedAt: string
}

export interface BookInput {
  title: string
  author: string
  isbn?: string
  externalUrl?: string
  genre?: string
  publishedAt?: number
  description?: string
}

export interface AuthUser {
  id: string
  name: string
  email: string
}

export interface Credentials {
  email: string
  password: string
}

export type ReadingStatus =
  | 'WANT_TO_READ'
  | 'THINKING'
  | 'NOT_INTERESTED'
  | 'READ'

export interface ReadingStatusRecord {
  bookId: string
  status: ReadingStatus
  updatedAt: string
}

interface DiscussionItem {
  id: string
  authorName: string
  hasSpoiler: boolean
  spoilerHidden: boolean
  canEdit: boolean
  text?: string
  createdAt: string
  updatedAt: string
}

export interface DiscussionReview extends DiscussionItem {
  rating: number
}

export type DiscussionComment = DiscussionItem

export interface BookDiscussion {
  reviews: DiscussionReview[]
  comments: DiscussionComment[]
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseAuthUser(value: unknown): AuthUser {
  if (
    !isObject(value) ||
    typeof value.id !== 'string' ||
    typeof value.name !== 'string' ||
    typeof value.email !== 'string'
  ) {
    throw new Error('Сервер вернул профиль в неожиданном формате.')
  }
  return { id: value.id, name: value.name, email: value.email }
}

function isReadingStatus(value: unknown): value is ReadingStatus {
  return (
    value === 'WANT_TO_READ' ||
    value === 'THINKING' ||
    value === 'NOT_INTERESTED' ||
    value === 'READ'
  )
}

function parseReadingStatus(value: unknown): ReadingStatusRecord {
  if (
    !isObject(value) ||
    typeof value.bookId !== 'string' ||
    !isReadingStatus(value.status) ||
    typeof value.updatedAt !== 'string'
  ) {
    throw new Error('Сервер вернул статус чтения в неожиданном формате.')
  }
  return { bookId: value.bookId, status: value.status, updatedAt: value.updatedAt }
}

function parseDiscussionItem(value: unknown): DiscussionItem {
  if (
    !isObject(value) ||
    typeof value.id !== 'string' ||
    typeof value.authorName !== 'string' ||
    typeof value.hasSpoiler !== 'boolean' ||
    typeof value.spoilerHidden !== 'boolean' ||
    typeof value.canEdit !== 'boolean' ||
    typeof value.createdAt !== 'string' ||
    typeof value.updatedAt !== 'string' ||
    ('text' in value && typeof value.text !== 'string')
  ) {
    throw new Error('Сервер вернул обсуждение в неожиданном формате.')
  }
  const item: DiscussionItem = {
    id: value.id,
    authorName: value.authorName,
    hasSpoiler: value.hasSpoiler,
    spoilerHidden: value.spoilerHidden,
    canEdit: value.canEdit,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  }
  if (typeof value.text === 'string') item.text = value.text
  return item
}

function isBookRecord(value: unknown): value is BookRecord {
  return (
    isObject(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.author === 'string' &&
    (typeof value.isbn === 'string' || value.isbn === null) &&
    (typeof value.externalUrl === 'string' || value.externalUrl === null) &&
    (typeof value.genre === 'string' || value.genre === null) &&
    (typeof value.publishedAt === 'number' || value.publishedAt === null) &&
    (typeof value.description === 'string' || value.description === null) &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  )
}

async function request(url: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  })

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null)
    const message = isObject(body) && typeof body.error === 'string'
      ? body.error
      : `Request failed (${response.status})`
    const details =
      isObject(body) && Array.isArray(body.details)
        ? body.details
            .filter((detail): detail is Record<string, unknown> => isObject(detail))
            .map((detail) => detail.message)
            .filter((detail): detail is string => typeof detail === 'string')
            .join('; ')
        : ''
    throw new Error(details ? `${message}: ${details}` : message)
  }

  if (response.status === 204) return undefined
  return response.json()
}

function parseBookRecord(value: unknown): BookRecord {
  if (!isBookRecord(value)) {
    throw new Error('Сервер вернул книгу в неожиданном формате.')
  }
  return value
}

export async function listBooks(): Promise<BookRecord[]> {
  const result = await request('/api/books')
  if (!Array.isArray(result)) {
    throw new Error('Сервер вернул список книг в неожиданном формате.')
  }
  return result.map(parseBookRecord)
}

export async function createBook(input: BookInput): Promise<BookRecord> {
  const result = await request('/api/books', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return parseBookRecord(result)
}

export async function updateBook(id: string, input: BookInput): Promise<BookRecord> {
  const result = await request(`/api/books/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
  return parseBookRecord(result)
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const result = await request('/api/auth/me')
  if (!isObject(result) || !('user' in result)) {
    throw new Error('Сервер вернул профиль в неожиданном формате.')
  }
  return result.user === null ? null : parseAuthUser(result.user)
}

export async function registerUser(
  input: Credentials & { name: string },
): Promise<AuthUser> {
  const result = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  if (!isObject(result) || !('user' in result)) {
    throw new Error('Сервер вернул профиль в неожиданном формате.')
  }
  return parseAuthUser(result.user)
}

export async function loginUser(input: Credentials): Promise<AuthUser> {
  const result = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  if (!isObject(result) || !('user' in result)) {
    throw new Error('Сервер вернул профиль в неожиданном формате.')
  }
  return parseAuthUser(result.user)
}

export async function logoutUser(): Promise<void> {
  await request('/api/auth/logout', { method: 'POST' })
}

export async function listReadingStatuses(): Promise<ReadingStatusRecord[]> {
  const result = await request('/api/reading-statuses')
  if (!Array.isArray(result)) {
    throw new Error('Сервер вернул список статусов в неожиданном формате.')
  }
  return result.map(parseReadingStatus)
}

export async function updateReadingStatus(
  bookId: string,
  status: ReadingStatus,
): Promise<ReadingStatusRecord> {
  const result = await request(`/api/reading-statuses/${encodeURIComponent(bookId)}`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  })
  return parseReadingStatus(result)
}

export async function removeReadingStatus(bookId: string): Promise<void> {
  await request(`/api/reading-statuses/${encodeURIComponent(bookId)}`, {
    method: 'DELETE',
  })
}

export async function getBookDiscussion(bookId: string): Promise<BookDiscussion> {
  const result = await request(`/api/books/${encodeURIComponent(bookId)}/discussion`)
  if (
    !isObject(result) ||
    !Array.isArray(result.reviews) ||
    !Array.isArray(result.comments)
  ) {
    throw new Error('Сервер вернул список обсуждений в неожиданном формате.')
  }

  const reviews = result.reviews.map((value) => {
    const item = parseDiscussionItem(value)
    if (
      !isObject(value) ||
      typeof value.rating !== 'number' ||
      !Number.isInteger(value.rating) ||
      value.rating < 1 ||
      value.rating > 5
    ) {
      throw new Error('Сервер вернул отзыв в неожиданном формате.')
    }
    return { ...item, rating: value.rating }
  })
  const comments = result.comments.map((value) => {
    const item = parseDiscussionItem(value)
    if (isObject(value) && 'rating' in value) {
      throw new Error('Сервер вернул комментарий в неожиданном формате.')
    }
    return item
  })
  return { reviews, comments }
}

export async function createBookReview(
  bookId: string,
  input: { rating: number; text: string; hasSpoiler: boolean },
): Promise<DiscussionReview> {
  const result = await request(`/api/books/${encodeURIComponent(bookId)}/reviews`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  const review = parseDiscussionItem(result)
  if (
    !isObject(result) ||
    typeof result.rating !== 'number' ||
    !Number.isInteger(result.rating) ||
    result.rating < 1 ||
    result.rating > 5
  ) {
    throw new Error('Сервер вернул отзыв в неожиданном формате.')
  }
  return { ...review, rating: result.rating }
}

export async function updateBookReview(
  reviewId: string,
  input: { rating: number; text: string; hasSpoiler: boolean },
): Promise<DiscussionReview> {
  const result = await request(`/api/reviews/${encodeURIComponent(reviewId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
  const review = parseDiscussionItem(result)
  if (
    !isObject(result) ||
    typeof result.rating !== 'number' ||
    !Number.isInteger(result.rating) ||
    result.rating < 1 ||
    result.rating > 5
  ) {
    throw new Error('Сервер вернул отзыв в неожиданном формате.')
  }
  return { ...review, rating: result.rating }
}

export async function deleteBookReview(reviewId: string): Promise<void> {
  await request(`/api/reviews/${encodeURIComponent(reviewId)}`, { method: 'DELETE' })
}

export async function createBookComment(
  bookId: string,
  input: { text: string; hasSpoiler: boolean },
): Promise<DiscussionComment> {
  const result = await request(`/api/books/${encodeURIComponent(bookId)}/comments`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  const comment = parseDiscussionItem(result)
  if (isObject(result) && 'rating' in result) {
    throw new Error('Сервер вернул комментарий в неожиданном формате.')
  }
  return comment
}

export async function updateBookComment(
  commentId: string,
  input: { text: string; hasSpoiler: boolean },
): Promise<DiscussionComment> {
  const result = await request(`/api/comments/${encodeURIComponent(commentId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
  const comment = parseDiscussionItem(result)
  if (isObject(result) && 'rating' in result) {
    throw new Error('Сервер вернул комментарий в неожиданном формате.')
  }
  return comment
}

export async function deleteBookComment(commentId: string): Promise<void> {
  await request(`/api/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE' })
}
