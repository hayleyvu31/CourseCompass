import recordedDemoData from './data/recorded_demo_results.json'

export interface CourseResult {
  rank: number
  course_id: string
  course_code: string
  title: string
  description: string
  evidence_excerpt: string | null
}

interface RecordedSearch {
  query_id: string
  query: string
  mode: string
  results: CourseResult[]
}

interface RecordedDataset {
  mode: string
  searches: RecordedSearch[]
}

interface ApiCourseResult {
  rank?: unknown
  course_id?: unknown
  course_code?: unknown
  title?: unknown
  description?: unknown
  evidence_excerpt?: unknown
}

interface ApiSearchResponse {
  mode?: unknown
  results?: unknown
  error?: unknown
  detail?: unknown
}

export interface SearchCoursesResponse {
  query: string
  mode: string
  isRecordedQuery: boolean
  results: CourseResult[]
  message: string | null
}

const LIVE_TIMEOUT_MS = 90_000
const rawApiUrl = import.meta.env.VITE_API_URL?.trim() ?? ''
export const API_BASE_URL = rawApiUrl.replace(/\/+$/, '')
export const IS_LIVE_MODE = API_BASE_URL.length > 0

const dataset = recordedDemoData as RecordedDataset
const searchesByQuery = new Map(
  dataset.searches.map((entry) => [entry.query, entry] as const),
)
const queryById = new Map(
  dataset.searches.map((entry) => [entry.query_id, entry.query] as const),
)

export const SAMPLE_QUERIES = {
  learnSql:
    queryById.get('Q003') ??
    'I want to learn how to design relational databases and write SQL queries to extract records.',
  buildDashboards:
    queryById.get('Q001') ??
    'I want to analyze business data and communicate trends using dashboards.',
} as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function extractApiError(payload: ApiSearchResponse | null): string | null {
  if (!payload) {
    return null
  }
  if (typeof payload.error === 'string' && payload.error.trim().length > 0) {
    return payload.error.trim()
  }
  if (typeof payload.detail === 'string' && payload.detail.trim().length > 0) {
    return payload.detail.trim()
  }
  return null
}

function mapApiCourseResult(raw: ApiCourseResult, index: number): CourseResult {
  const rank =
    typeof raw.rank === 'number' && Number.isFinite(raw.rank) ? raw.rank : index + 1
  const courseCode = typeof raw.course_code === 'string' ? raw.course_code : ''
  const courseId =
    typeof raw.course_id === 'string' && raw.course_id.trim().length > 0
      ? raw.course_id
      : courseCode || `course-${rank}`
  const title = typeof raw.title === 'string' ? raw.title : ''
  const description = typeof raw.description === 'string' ? raw.description : ''
  const evidenceExcerpt =
    typeof raw.evidence_excerpt === 'string' ? raw.evidence_excerpt : null

  return {
    rank,
    course_id: courseId,
    course_code: courseCode,
    title,
    description,
    evidence_excerpt: evidenceExcerpt,
  }
}

function searchRecordedCourses(normalizedQuery: string): SearchCoursesResponse {
  const matchedSearch = searchesByQuery.get(normalizedQuery)

  if (!normalizedQuery) {
    return {
      query: normalizedQuery,
      mode: dataset.mode,
      isRecordedQuery: false,
      results: [],
      message: 'Type a learning goal or pick one of the sample searches.',
    }
  }

  if (!matchedSearch) {
    return {
      query: normalizedQuery,
      mode: dataset.mode,
      isRecordedQuery: false,
      results: [],
      message:
        'Live search is not connected yet. Try the sample searches: Learn SQL or Build dashboards.',
    }
  }

  return {
    query: normalizedQuery,
    mode: matchedSearch.mode,
    isRecordedQuery: true,
    results: [...matchedSearch.results].sort((a, b) => a.rank - b.rank).slice(0, 5),
    message: null,
  }
}

async function searchLiveCourses(
  normalizedQuery: string,
  signal?: AbortSignal,
): Promise<SearchCoursesResponse> {
  const controller = new AbortController()
  let timedOut = false
  const timeoutId = globalThis.setTimeout(() => {
    timedOut = true
    controller.abort()
  }, LIVE_TIMEOUT_MS)

  const onExternalAbort = () => {
    controller.abort()
  }

  if (signal) {
    if (signal.aborted) {
      controller.abort()
    } else {
      signal.addEventListener('abort', onExternalAbort, { once: true })
    }
  }

  try {
    const response = await fetch(`${API_BASE_URL}/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: normalizedQuery }),
      signal: controller.signal,
    })

    let payload: ApiSearchResponse | null = null
    try {
      const parsed: unknown = await response.json()
      if (isRecord(parsed)) {
        payload = parsed as ApiSearchResponse
      }
    } catch {
      payload = null
    }

    if (!response.ok) {
      const apiError = extractApiError(payload)
      throw new Error(apiError ?? `Search request failed (HTTP ${response.status}).`)
    }

    const apiError = extractApiError(payload)
    if (apiError) {
      throw new Error(apiError)
    }

    if (!payload || !Array.isArray(payload.results)) {
      throw new Error('Received an unexpected response from the search service.')
    }

    const mode =
      typeof payload.mode === 'string' && payload.mode.trim().length > 0
        ? payload.mode.trim()
        : 'live'

    const results = payload.results
      .map((item, index) => mapApiCourseResult(isRecord(item) ? item : {}, index))
      .sort((a, b) => a.rank - b.rank)

    return {
      query: normalizedQuery,
      mode,
      isRecordedQuery: false,
      results,
      message:
        results.length === 0
          ? 'No matching courses found. Try describing your learning goal differently.'
          : null,
    }
  } catch (error) {
    if (timedOut) {
      throw new Error(
        'The search request timed out after 90 seconds. The service may still be waking up — please try again.',
      )
    }
    if (signal?.aborted) {
      throw error
    }
    if (error instanceof Error && error.message && error.name !== 'TypeError') {
      throw error
    }
    throw new Error('Could not reach the search service. Please try again.')
  } finally {
    globalThis.clearTimeout(timeoutId)
    signal?.removeEventListener('abort', onExternalAbort)
  }
}

export async function searchCourses(
  query: string,
  signal?: AbortSignal,
): Promise<SearchCoursesResponse> {
  const normalizedQuery = query.trim()

  if (!IS_LIVE_MODE) {
    return searchRecordedCourses(normalizedQuery)
  }

  if (!normalizedQuery) {
    return {
      query: normalizedQuery,
      mode: 'live',
      isRecordedQuery: false,
      results: [],
      message: 'Type a learning goal or pick one of the sample searches.',
    }
  }

  return searchLiveCourses(normalizedQuery, signal)
}
