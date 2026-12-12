export interface BookSearchResult {
  id: string
  source: 'Google Books' | 'Open Library'
  title: string
  author: string
  genre?: string
  publishedAt?: number
  isbn?: string
  externalUrl: string
}

export interface BookCatalogSearch {
  results: BookSearchResult[]
  unavailableSources: string[]
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function readStringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : []
}

function readHttpUrl(value: unknown): string | undefined {
  const text = readString(value)
  if (!text) return undefined

  try {
    const url = new URL(text)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : undefined
  } catch {
    return undefined
  }
}

function readIsbn(value: unknown): string | undefined {
  const isbn = readString(value)
  return isbn && /^(97[89]\d{10}|[\dXx-]{10,17})$/.test(isbn) ? isbn : undefined
}

function readYear(value: unknown): number | undefined {
  const match = typeof value === 'number' ? String(value).match(/^\d{4}/) : readString(value)?.match(/^\d{4}/)
  if (!match) return undefined
  const year = Number(match[0])
  return year >= 1000 && year <= 2100 ? year : undefined
}

async function fetchCatalogJson(url: URL, source: string): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(12_000) })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)

  const payload: unknown = await response.json()
  if (!isObject(payload)) throw new Error(`${source} вернул неожиданный ответ`)
  return payload
}

async function searchGoogleBooks(title: string): Promise<BookSearchResult[]> {
  const url = new URL('https://www.googleapis.com/books/v1/volumes')
  url.searchParams.set('q', `intitle:${title}`)
  url.searchParams.set('maxResults', '5')
  url.searchParams.set('printType', 'books')

  const payload = await fetchCatalogJson(url, 'Google Books')
  if (!isObject(payload)) throw new Error('Google Books вернул неожиданный ответ')
  if (!Array.isArray(payload.items)) {
    if (payload.totalItems === 0) return []
    throw new Error('Google Books вернул неожиданный ответ')
  }

  return payload.items.flatMap((item, index) => {
    if (!isObject(item) || !isObject(item.volumeInfo)) return []

    const info = item.volumeInfo
    const bookTitle = readString(info.title)
    const accessInfo = isObject(item.accessInfo) ? item.accessInfo : {}
    const externalUrl =
      readHttpUrl(accessInfo.webReaderLink) ??
      readHttpUrl(info.infoLink) ??
      readHttpUrl(info.previewLink)
    if (!bookTitle || !externalUrl) return []

    const isbn = Array.isArray(info.industryIdentifiers)
      ? info.industryIdentifiers
          .filter(isObject)
          .map((identifier) => readIsbn(identifier.identifier))
          .find((candidate) => candidate !== undefined)
      : undefined
    const categories = readStringList(info.categories)
    const genre = categories.find((category) => category.length <= 40)
    const id = readString(item.id) ?? `${bookTitle}-${index}`
    const publishedAt = readYear(info.publishedDate)

    return [{
      id: `google-${id}`,
      source: 'Google Books',
      title: bookTitle.slice(0, 120),
      author: readStringList(info.authors).join(', ').slice(0, 120),
      ...(genre ? { genre } : {}),
      ...(publishedAt ? { publishedAt } : {}),
      ...(isbn ? { isbn } : {}),
      externalUrl,
    }]
  })
}

async function searchOpenLibrary(title: string): Promise<BookSearchResult[]> {
  const url = new URL('https://openlibrary.org/search.json')
  url.searchParams.set('title', title)
  url.searchParams.set('limit', '5')
  url.searchParams.set('fields', 'key,title,author_name,first_publish_year,isbn')

  const payload = await fetchCatalogJson(url, 'Open Library')
  if (!isObject(payload) || !Array.isArray(payload.docs)) {
    throw new Error('Open Library вернул неожиданный ответ')
  }

  return payload.docs.flatMap((item) => {
    if (!isObject(item)) return []

    const bookTitle = readString(item.title)
    const key = readString(item.key)
    if (!bookTitle || !key || !/^\/works\/OL\d+W$/.test(key)) return []

    const isbn = Array.isArray(item.isbn)
      ? item.isbn.map(readIsbn).find((candidate) => candidate !== undefined)
      : undefined
    const authors = readStringList(item.author_name)
    const publishedAt = readYear(item.first_publish_year)

    return [{
      id: `open-library-${key}`,
      source: 'Open Library',
      title: bookTitle.slice(0, 120),
      author: authors.join(', ').slice(0, 120),
      ...(isbn ? { isbn } : {}),
      ...(publishedAt ? { publishedAt } : {}),
      externalUrl: `https://openlibrary.org${key}`,
    }]
  })
}

function sourceFailure(source: string, reason: unknown): string {
  if (reason instanceof Error && reason.message.startsWith('HTTP ')) {
    return `${source} временно недоступен (${reason.message})`
  }
  return `${source} временно недоступен`
}

export async function searchBookCatalogs(title: string): Promise<BookCatalogSearch> {
  const [googleBooks, openLibrary] = await Promise.allSettled([
    searchGoogleBooks(title),
    searchOpenLibrary(title),
  ])
  const results: BookSearchResult[] = []
  const unavailableSources: string[] = []

  if (googleBooks.status === 'fulfilled') {
    results.push(...googleBooks.value)
  } else {
    unavailableSources.push(sourceFailure('Google Books', googleBooks.reason))
  }

  if (openLibrary.status === 'fulfilled') {
    results.push(...openLibrary.value)
  } else {
    unavailableSources.push(sourceFailure('Open Library', openLibrary.reason))
  }

  return { results, unavailableSources }
}
