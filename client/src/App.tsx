import { useMemo, useState } from 'react'
import './App.css'

type View = 'discover' | 'shelf' | 'discussions'
type ReadingStatus = 'want' | 'thinking' | 'read' | 'notInterested'

interface Book {
  id: string
  title: string
  author: string
  year: number
  genre: string
  rating: string
  cover: string
  note: string
  description: string
}

const books: Book[] = [
  {
    id: 'secret-garden',
    title: 'Таинственный сад',
    author: 'Фрэнсис Ходжсон Бёрнетт',
    year: 1911,
    genre: 'Классика',
    rating: '4.8',
    cover: 'garden',
    note: 'Тихая история о дружбе и переменах',
    description:
      'Заброшенный сад, старый дом и маленькая тайна, которая постепенно возвращает жизнь всему вокруг.',
  },
  {
    id: 'pride-and-prejudice',
    title: 'Гордость и предубеждение',
    author: 'Джейн Остин',
    year: 1813,
    genre: 'Роман',
    rating: '4.9',
    cover: 'pride',
    note: 'Для вечера с остроумными диалогами',
    description:
      'Ироничный роман о первых впечатлениях, семейных ожиданиях и непростом искусстве понять друг друга.',
  },
  {
    id: 'little-women',
    title: 'Маленькие женщины',
    author: 'Луиза Мэй Олкотт',
    year: 1868,
    genre: 'Семейная история',
    rating: '4.7',
    cover: 'women',
    note: 'Тёплая история о доме и взрослении',
    description:
      'Четыре сестры взрослеют, мечтают и поддерживают друг друга, пока вокруг меняется их мир.',
  },
  {
    id: 'frankenstein',
    title: 'Франкенштейн',
    author: 'Мэри Шелли',
    year: 1818,
    genre: 'Готика',
    rating: '4.6',
    cover: 'frankenstein',
    note: 'Если хочется мрачной классики',
    description:
      'Готическая история об учёном, его создании и цене, которую приходится платить за одиночество.',
  },
]

const genres = ['Все книги', 'Классика', 'Роман', 'Готика', 'Семейная история']

const statusLabels: Record<ReadingStatus, string> = {
  want: 'Буду читать',
  thinking: 'Пока думаю',
  read: 'Прочитано',
  notInterested: 'Не интересно',
}

const discussions = [
  {
    book: 'Таинственный сад',
    author: 'Алия',
    text: 'Удивительно, как меняется настроение книги вместе с садом. Читали в детстве?',
    replies: 12,
    cover: 'garden',
  },
  {
    book: 'Гордость и предубеждение',
    author: 'Марк',
    text: 'Какой перевод лучше передаёт юмор диалогов?',
    replies: 8,
    cover: 'pride',
  },
]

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

function StarIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="m10 2.2 2.3 4.7 5.2.8-3.8 3.7.9 5.2-4.6-2.5-4.6 2.5.9-5.2-3.8-3.7 5.2-.8z" />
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
      <span className="cover-year">{book.year}</span>
    </div>
  )
}

function App() {
  const [view, setView] = useState<View>('discover')
  const [query, setQuery] = useState('')
  const [selectedGenre, setSelectedGenre] = useState('Все книги')
  const [statuses, setStatuses] = useState<Record<string, ReadingStatus>>({})

  const visibleBooks = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('ru')

    return books.filter((book) => {
      const matchesQuery =
        normalizedQuery.length === 0 ||
        `${book.title} ${book.author}`.toLocaleLowerCase('ru').includes(normalizedQuery)
      const matchesGenre = selectedGenre === 'Все книги' || book.genre === selectedGenre
      const status = statuses[book.id]
      const matchesView =
        view !== 'shelf' || (status !== undefined && status !== 'notInterested')

      return matchesQuery && matchesGenre && matchesView
    })
  }, [query, selectedGenre, statuses, view])

  const shelfCount = Object.values(statuses).filter(
    (status) => status !== 'notInterested',
  ).length

  function saveBook(bookId: string) {
    setStatuses((current) => ({ ...current, [bookId]: 'want' }))
  }

  function markAsRead(bookId: string) {
    setStatuses((current) => ({ ...current, [bookId]: 'read' }))
  }

  function changeView(nextView: View) {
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

        <button className="profile-button" type="button" aria-label="Профиль читателя">
          <span className="profile-avatar">Ч</span>
          <span className="profile-name">Читатель</span>
          <span className="profile-chevron" aria-hidden="true">⌄</span>
        </button>
      </header>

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
              <button
                className="text-button"
                type="button"
                onClick={() => changeView('shelf')}
              >
                Моя полка <span aria-hidden="true">→</span>
              </button>
            </div>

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

            {visibleBooks.length > 0 ? (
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
                          <span className="book-rating">
                            <StarIcon /> {book.rating}
                          </span>
                        </div>
                      </div>
                      <div className="book-card-copy">
                        <p className="book-note">{book.note}</p>
                        <h3>{book.title}</h3>
                        <p className="book-author">{book.author} · {book.year}</p>
                        <p className="book-description">{book.description}</p>
                        <div className="book-card-actions">
                          <button
                            className={status ? 'shelf-button saved' : 'shelf-button'}
                            onClick={() => saveBook(book.id)}
                            type="button"
                            aria-pressed={status !== undefined}
                          >
                            {status ? 'На моей полке' : 'Добавить на полку'}
                          </button>
                          {status === 'want' && (
                            <button
                              className="read-button"
                              onClick={() => markAsRead(book.id)}
                              type="button"
                            >
                              Прочитал(а)
                            </button>
                          )}
                          {status === 'read' && (
                            <span className="read-status">✓ {statusLabels.read}</span>
                          )}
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
            {visibleBooks.length > 0 ? (
              <div className="book-grid">
                {visibleBooks.map((book) => (
                  <article className="book-card shelf-card" key={book.id}>
                    <div className="book-card-top">
                      <BookCover book={book} />
                      <span className="status-pill">{statusLabels[statuses[book.id] ?? 'want']}</span>
                    </div>
                    <div className="book-card-copy">
                      <span className="book-genre">{book.genre}</span>
                      <h3>{book.title}</h3>
                      <p className="book-author">{book.author}</p>
                      {statuses[book.id] !== 'read' && (
                        <button
                          className="shelf-button"
                          onClick={() => markAsRead(book.id)}
                          type="button"
                        >
                          Отметить прочитанной
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <span aria-hidden="true">⌕</span>
                <h3>Полка пока пуста</h3>
                <p>Добавь книгу из подборки — и она появится здесь.</p>
                <button className="shelf-button" onClick={() => changeView('discover')} type="button">
                  Перейти к книгам
                </button>
              </div>
            )}
          </section>
        )}

        {view === 'discussions' && (
          <section className="interior-page page-turn" aria-labelledby="discussion-heading">
            <div className="interior-heading">
              <span className="eyebrow section-eyebrow">РАЗГОВОРЫ О КНИГАХ</span>
              <h1 id="discussion-heading">Обсуждения у камина</h1>
              <p>Поделись впечатлениями — и береги чужие впечатления от спойлеров.</p>
            </div>
            <div className="discussion-list">
              {discussions.map((discussion) => (
                <article className="discussion-card" key={discussion.book}>
                  <div className={`discussion-thumb cover-${discussion.cover}`} aria-hidden="true">
                    <span>{discussion.book}</span>
                  </div>
                  <div className="discussion-copy">
                    <span className="discussion-label">ОБСУЖДЕНИЕ КНИГИ</span>
                    <h2>{discussion.book}</h2>
                    <p>{discussion.text}</p>
                    <span className="discussion-byline">Начал(а) {discussion.author}</span>
                  </div>
                  <span className="reply-count">{discussion.replies} ответов</span>
                </article>
              ))}
            </div>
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
