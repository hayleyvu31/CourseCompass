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

export interface SearchCoursesResponse {
  query: string
  mode: string
  isRecordedQuery: boolean
  results: CourseResult[]
  message: string | null
}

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

export function searchCourses(query: string): SearchCoursesResponse {
  const normalizedQuery = query.trim()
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
