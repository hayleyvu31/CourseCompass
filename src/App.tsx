import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import './App.css'
import { IS_LIVE_MODE, SAMPLE_QUERIES, searchCourses } from './searchCourses'
import type { CourseResult } from './searchCourses'

function App() {
  const [query, setQuery] = useState('')
  const [lastQuery, setLastQuery] = useState('')
  const [hasSearched, setHasSearched] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [results, setResults] = useState<CourseResult[]>([])
  const [statusMessage, setStatusMessage] = useState(
    'Type a learning goal or try one of the sample searches.',
  )
  const [responseMode, setResponseMode] = useState<string | null>(null)
  const [expandedCourseIds, setExpandedCourseIds] = useState<Record<string, boolean>>({})
  const abortControllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  const handleSearch = async (nextQuery: string) => {
    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller

    const normalizedQuery = nextQuery.trim()
    setLastQuery(nextQuery)
    setHasSearched(true)
    setErrorMessage(null)
    setExpandedCourseIds({})

    if (IS_LIVE_MODE && normalizedQuery.length > 0) {
      setIsLoading(true)
      setResults([])
      setStatusMessage('')
      setResponseMode(null)
    }

    try {
      const searchResponse = await searchCourses(nextQuery, controller.signal)
      if (controller.signal.aborted) {
        return
      }
      setResults(searchResponse.results)
      setStatusMessage(searchResponse.message ?? '')
      setResponseMode(searchResponse.mode)
    } catch (error) {
      if (controller.signal.aborted) {
        return
      }
      setResults([])
      setResponseMode(null)
      setStatusMessage('')
      setErrorMessage(
        error instanceof Error && error.message
          ? error.message
          : 'Something went wrong while searching. Please try again.',
      )
    } finally {
      if (abortControllerRef.current === controller) {
        setIsLoading(false)
      }
    }
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void handleSearch(query)
  }

  const applySampleQuery = (sampleQuery: string) => {
    setQuery(sampleQuery)
    void handleSearch(sampleQuery)
  }

  const retrySearch = () => {
    void handleSearch(lastQuery || query)
  }

  const toggleDescription = (courseId: string) => {
    setExpandedCourseIds((current) => ({
      ...current,
      [courseId]: !current[courseId],
    }))
  }

  return (
    <div className="app-shell">
      <header className="top-nav">
        <p className="top-nav__brand">CourseCompass</p>
        <a className="top-nav__link" href="#about">
          About this project
        </a>
      </header>

      <main className="main-layout">
        <section className="content-column">
          <p className="brand-label">CourseCompass</p>
          <h1>What do you want to learn?</h1>
          <p className="intro-copy">Describe a skill or topic you want to study.</p>

          <form className="search-form" onSubmit={onSubmit}>
            <label htmlFor="learning-goal">Your learning goal</label>
            <input
              id="learning-goal"
              name="learning-goal"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="For example, I want to learn how to design databases and write SQL queries."
            />
            <button type="submit" disabled={isLoading}>
              {isLoading ? 'Searching...' : 'Find courses'}
            </button>
          </form>

          <div className="samples-row">
            <p>Try an example:</p>
            <button
              type="button"
              className="sample-chip sample-chip--green"
              disabled={isLoading}
              onClick={() => applySampleQuery(SAMPLE_QUERIES.learnSql)}
            >
              Learn SQL
            </button>
            <button
              type="button"
              className="sample-chip sample-chip--purple"
              disabled={isLoading}
              onClick={() => applySampleQuery(SAMPLE_QUERIES.buildDashboards)}
            >
              Build dashboards
            </button>
          </div>

          <section className="results-section" aria-live="polite" aria-busy={isLoading}>
            <div className="results-header">
              <h2>Search results</h2>
              {responseMode ? (
                <span
                  className={`mode-badge ${
                    responseMode === 'live' ? 'mode-badge--live' : 'mode-badge--demo'
                  }`}
                >
                  {responseMode}
                </span>
              ) : null}
            </div>

            {isLoading ? (
              <p className="state-message">
                Waking up the search service, this can take up to a minute on the first request.
              </p>
            ) : errorMessage ? (
              <div className="error-box" role="alert">
                <p className="error-message">{errorMessage}</p>
                <button type="button" className="retry-button" onClick={retrySearch}>
                  Try again
                </button>
              </div>
            ) : !hasSearched ? (
              <p className="state-message">
                {IS_LIVE_MODE
                  ? 'Enter any learning goal above or try one of the sample searches.'
                  : 'Use a sample search or enter one of the recorded queries to see demo results.'}
              </p>
            ) : results.length === 0 ? (
              <p className="state-message">{statusMessage}</p>
            ) : (
              <div className="results-grid">
                {results.map((course, index) => {
                  const isExpanded = !!expandedCourseIds[course.course_id]
                  const preview = course.description.slice(0, 190).trimEnd()
                  const shouldTruncate = course.description.length > preview.length
                  const bodyText =
                    !shouldTruncate || isExpanded ? course.description : `${preview}...`

                  return (
                    <article
                      key={course.course_id}
                      className={`course-card ${index % 2 === 0 ? 'course-card--green' : 'course-card--purple'}`}
                    >
                      <p className="course-code">{course.course_code}</p>
                      <h3>{course.title}</h3>
                      <p className="course-description">{bodyText}</p>
                      {shouldTruncate ? (
                        <button
                          type="button"
                          className="card-toggle"
                          onClick={() => toggleDescription(course.course_id)}
                        >
                          {isExpanded ? 'Show less' : 'View full description'}
                        </button>
                      ) : null}
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </section>

        <aside className="how-it-works-panel" id="about">
          <h2>How it works</h2>
          <ol>
            <li>
              <span>1</span>
              <p>Describe a goal</p>
            </li>
            <li>
              <span>2</span>
              <p>Explore courses</p>
            </li>
            <li>
              <span>3</span>
              <p>Check details</p>
            </li>
          </ol>
          <p className="catalog-note">Catalog information is not a guarantee of course availability.</p>
        </aside>
      </main>

      <footer className="page-footer">
        Student project. Use the official catalog to verify course details.
      </footer>
    </div>
  )
}

export default App
