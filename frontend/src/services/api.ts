const API_BASE_URL = '/api/v1';

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: 'student' | 'teacher' | 'admin';
  status: string;
  education_level?: string;
  grade?: string;
  board?: string;
  institution_name?: string;
  specialization?: string;
  learning_goals?: string;
  preferred_language: string;
  explanation_language: string;
  narration_language: string;
  subtitle_language: string;
  assessment_language: string;
}

export interface DocumentItem {
  id: string;
  filename: string;
  file_size: number;
  mime_type: string;
  checksum: string;
  processing_status: 'UPLOADED' | 'VALIDATING' | 'EXTRACTING' | 'ANALYZING' | 'INDEXING' | 'READY' | 'FAILED';
  error_message?: string;
  total_pages: number;
  quality_report_json: any;
  created_at: string;
}

export interface DocumentStructure {
  document_id: string;
  filename: string;
  total_pages: number;
  processing_status: string;
  chapters: Array<{
    id: string;
    title: string;
    order_index: number;
    start_page: number;
    end_page: number;
    concepts: string[];
  }>;
  pages: Array<{
    id: string;
    page_number: number;
    width: number;
    height: number;
    extraction_status?: string;
    preview_storage_key?: string;
    blocks: Array<{
      id: string;
      block_type: string;
      text: string;
      bbox: number[];
      confidence: number;
    }>;
    assets: Array<{
      id: string;
      asset_type: string;
      storage_key: string;
      caption: string;
      alt_description: string;
      confidence: number;
      bbox?: number[];
      metadata?: {
        headers?: string[];
        rows?: string[][];
        markdown?: string;
        row_count?: number;
        col_count?: number;
        diagram_type?: string;
      };
    }>;
    equations: Array<{
      id: string;
      latex: string;
      confidence: number;
      variables: Record<string, string>;
      assumptions?: string;
      worked_example: any;
      verification_status: string;
    }>;
    charts: Array<{
      id: string;
      chart_type: string;
      title: string;
      axes: any;
      series: any[];
      values_recovered: boolean;
      confidence: number;
    }>;
  }>;
  quality_report: any;
}

export interface TutorResponse {
  answer: string;
  citations: Array<{
    page_number: number;
    asset_id?: string;
    asset_type?: string;
    snippet: string;
  }>;
  confidence: number;
  language: string;
  formula_breakdowns: any[];
  suggested_followups: string[];
  video_scenes?: Array<{
    id: string;
    scene_index: number;
    title: string;
    script: string;
    visual_plan: any;
    duration_seconds: number;
  }>;
}

export interface LessonData {
  id: string;
  document_id: string;
  title: string;
  language: string;
  level: string;
  status: string;
  scenes: Array<{
    id: string;
    scene_index: number;
    title: string;
    script: string;
    visual_plan: any;
    duration_seconds: number;
  }>;
  explanations: Array<{
    id: string;
    concept_id?: string;
    mode: 'simple' | 'detailed' | 'notes' | 'flashcard';
    title: string;
    content: string;
    source_refs: any[];
    language: string;
  }>;
}

export interface QuizData {
  id: string;
  document_id: string;
  title: string;
  difficulty: string;
  time_limit_minutes: number;
  questions: Array<{
    id: string;
    quiz_id: string;
    concept_id?: string;
    question_type: string;
    prompt: string;
    options: string[];
    source_page: number;
  }>;
}

export interface QuizResult {
  attempt_id: string;
  quiz_id: string;
  score: number;
  max_score: number;
  percentage: number;
  feedback: string;
  results: Array<{
    question_id: string;
    prompt: string;
    student_answer: string;
    correct_answer: string;
    is_correct: boolean;
    explanation: string;
    source_page: number;
  }>;
  updated_mastery: Record<string, number>;
}

export interface MasteryOverview {
  overall_mastery: number;
  concepts: Array<{
    concept_id: string;
    concept_name: string;
    chapter_title: string;
    mastery_probability: number;
    mastery_level: 'Strong' | 'Moderate' | 'Weak';
    attempts_count: number;
    correct_count: number;
    updated_at: string;
  }>;
  strong_concepts_count: number;
  moderate_concepts_count: number;
  weak_concepts_count: number;
}

export interface RecommendationItem {
  id: string;
  concept_id: string;
  concept_name: string;
  action_type: string;
  title: string;
  reason: string;
  status: string;
  created_at: string;
}

export interface ClassroomItem {
  id: string;
  name: string;
  subject: string;
  invite_code: string;
  student_count: number;
  created_at: string;
}

export interface ClassroomAnalytics {
  classroom_id: string;
  name: string;
  subject: string;
  total_students: number;
  average_mastery: number;
  common_weak_concepts: Array<{
    concept_id: string;
    concept_name: string;
    cohort_average_mastery: number;
    students_struggling: number;
  }>;
  student_progress: Array<{
    student_id: string;
    student_name: string;
    email: string;
    average_mastery: number;
    concepts_evaluated: number;
  }>;
}

function getAuthHeader(): Record<string, string> {
  const token = localStorage.getItem('eduverse_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchDocumentImage(documentId: string, storageKey: string, signal: AbortSignal): Promise<Blob> {
  const query = new URLSearchParams({ key: storageKey });
  const response = await fetch(`${API_BASE_URL}/documents/${encodeURIComponent(documentId)}/rendered-image?${query}`, {
    headers: getAuthHeader(),
    signal,
    cache: 'no-store',
  });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) {
    throw new Error('Document image is unavailable.');
  }
  return response.blob();
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = {
    ...getAuthHeader(),
    ...(options.headers || {}),
  } as Record<string, string>;

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    let detail = 'Invalid credentials or session expired.';
    try {
      const errJson = await response.json();
      if (errJson.detail) detail = errJson.detail;
    } catch (_) {}
    if (!endpoint.startsWith('/auth/login') && !endpoint.startsWith('/auth/register')) {
      localStorage.removeItem('eduverse_token');
      localStorage.removeItem('eduverse_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    throw new Error(detail);
  }

  if (!response.ok) {
    let errorDetail = 'Request failed';
    try {
      const errJson = await response.json();
      errorDetail = errJson.detail || errJson.message || errorDetail;
    } catch (_) {
      errorDetail = await response.text();
    }
    throw new Error(errorDetail);
  }

  if (response.status === 204) {
    return null as T;
  }

  return response.json();
}

export const api = {
  // Auth
  register: (data: any) => request<any>('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  login: (data: any) => request<any>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  getMe: () => request<User>('/auth/me'),
  updateProfile: (data: any) => request<User>('/users/profile', { method: 'PUT', body: JSON.stringify(data) }),
  updatePreferences: (data: any) => request<User>('/users/preferences', { method: 'PUT', body: JSON.stringify(data) }),

  // Documents
  uploadDocument: (formData: FormData) => request<DocumentItem>('/documents/upload', { method: 'POST', body: formData }),
  getDocuments: () => request<DocumentItem[]>('/documents'),
  getDocument: (id: string) => request<DocumentItem>(`/documents/${id}`),
  getDocumentStructure: (id: string) => request<DocumentStructure>(`/documents/${id}/structure`),
  retryDocument: (id: string) => request<DocumentItem>(`/documents/${id}/retry`, { method: 'POST' }),
  deleteDocument: (id: string) => request<void>(`/documents/${id}`, { method: 'DELETE' }),

  // Assets & Visuals
  explainAsset: (assetId: string, data: { language: string; detail_level: string }) =>
    request<any>(`/assets/${assetId}/explain`, { method: 'POST', body: JSON.stringify(data) }),

  // Tutor RAG
  askTutor: (data: { document_id: string; question: string; language: string; explanation_style?: string; selected_asset_id?: string }) =>
    request<TutorResponse>('/tutor/ask', { method: 'POST', body: JSON.stringify(data) }),

  // Learning Studio & Video
  createLesson: (data: { document_id: string; chapter_id?: string; language: string; level: string }) =>
    request<LessonData>('/lessons', { method: 'POST', body: JSON.stringify(data) }),
  getLesson: (id: string) => request<LessonData>(`/lessons/${id}`),
  startVideoJob: (lessonId: string, data: any) =>
    request<any>(`/lessons/${lessonId}/video-jobs`, { method: 'POST', body: JSON.stringify(data) }),

  // Assessment & Quizzes
  createQuiz: (data: { document_id: string; question_count: number; difficulty: string; include_numerical: boolean }) =>
    request<QuizData>('/quizzes', { method: 'POST', body: JSON.stringify(data) }),
  getQuiz: (id: string) => request<QuizData>(`/quizzes/${id}`),
  submitQuizAttempt: (quizId: string, data: { answers: Array<{ question_id: string; answer: string }> }) =>
    request<QuizResult>(`/quizzes/${quizId}/attempts`, { method: 'POST', body: JSON.stringify(data) }),

  // Adaptive Learning & Mastery
  getMastery: () => request<MasteryOverview>('/learning/mastery'),
  getRecommendations: () => request<RecommendationItem[]>('/learning/recommendations'),
  dismissRecommendation: (id: string) => request<void>(`/learning/recommendations/${id}/dismiss`, { method: 'POST' }),

  // Teacher & Classrooms
  createClassroom: (data: { name: string; subject: string }) =>
    request<ClassroomItem>('/classrooms', { method: 'POST', body: JSON.stringify(data) }),
  getClassrooms: () => request<ClassroomItem[]>('/classrooms'),
  joinClassroom: (code: string) => request<ClassroomItem>(`/classrooms/join/${code}`, { method: 'POST' }),
  getClassroomAnalytics: (id: string) => request<ClassroomAnalytics>(`/classrooms/${id}/analytics`),
};
