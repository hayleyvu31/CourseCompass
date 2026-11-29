import { useState } from 'react'
import type { FormEvent } from 'react'
import './App.css'
import { SAMPLE_QUERIES, searchCourses } from './searchCourses'
import type { CourseResult } from './searchCourses'

function App() {
  const [query, setQuery] = useState('')
  const [hasSearched, setHasSearched] = useState(false)
  const [results, setResults] = useState<CourseResult[]>([])
  const [statusMessage, setStatusMessage] = useState(
    'Type a learning goal or try one of the sample searches.',
  )
  const [showDemoNotice, setShowDemoNotice] = useState(false)
  const [expandedCourseIds, setExpandedCourseIds] = useState<Record<string, boolean>>({})

  const handleSearch = (nextQuery: string) => {
    const searchResponse = searchCourses(nextQuery)
    setHasSearched(true)
    setResults(searchResponse.results)
    setStatusMessage(searchResponse.message ?? '')
    setShowDemoNotice(searchResponse.isRecordedQuery)
    setExpandedCourseIds({})
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    handleSearch(query)
  }

  const applySampleQuery = (sampleQuery: string) => {
    setQuery(sampleQuery)
    handleSearch(sampleQuery)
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
            <button type="submit">Find courses</button>
          </form>

          <div className="samples-row">
            <p>Try an example:</p>
            <button
              type="button"
              className="sample-chip sample-chip--green"
              onClick={() => applySampleQuery(SAMPLE_QUERIES.learnSql)}
            >
              Learn SQL
            </button>
            <button
              type="button"
              className="sample-chip sample-chip--purple"
              onClick={() => applySampleQuery(SAMPLE_QUERIES.buildDashboards)}
            >
              Build dashboards
            </button>
          </div>

          <section className="results-section" aria-live="polite">
            <div className="results-header">
              <h2>Search results</h2>
              {showDemoNotice ? <span className="demo-notice">Demo mode</span> : null}
            </div>

            {!hasSearched ? (
              <p className="state-message">
                Use a sample search or enter one of the recorded queries to see demo results.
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
