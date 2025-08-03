export interface Manipulation {
  id: string;
  text: string;
  start: number;
  end: number;
  type: ManipulationType;
  confidence: number;
  explanation: string;
  suggestions: string[];
  contextInfo?: ContextInfo;
}

export interface ContextInfo {
  contextType: 'literary' | 'academic' | 'journalistic' | 'storytelling' | 'poetic' | 'ironic' | 'general';
  isLiterary: boolean;
  isAcademic: boolean;
  isJournalistic: boolean;
  isStorytelling: boolean;
  isPoetic: boolean;
  isIronic: boolean;
  confidenceAdjustment: number;
  contextExplanation: string;
}

export type ManipulationType = 
  | 'emotional_manipulation' 
  | 'logical_manipulation' 
  | 'social_manipulation' 
  | 'language_manipulation';

export interface ManipulationTypeInfo {
  type: ManipulationType;
  name: string;
  description: string;
  color: string;
  examples: string[];
}

export interface AnalysisResult {
  manipulations: Manipulation[];
  total_score: number;
  suggestions: string[];
  processing_time?: number;
}

export interface EditorState {
  text: string;
  isAnalyzing: boolean;
  analysisResult: AnalysisResult | null;
  selectedManipulation: Manipulation | null;
}

export interface Recommendation {
  id: string;
  title: string;
  description: string;
  examples: string[];
  alternatives: string[];
}

// Новые типы для системы оценок
export interface UserRating {
  id: string;
  user_id: string;
  manipulation_id: string;
  rating: number; // 1-10
  text_hash: string;
  manipulation_text: string;
  manipulation_type: ManipulationType;
  original_confidence: number;
  created_at: string;
}

export interface RatingRequest {
  user_id: string;
  manipulation_id: string;
  rating: number; // 1-10
  text_hash: string;
  manipulation_text: string;
  manipulation_type: ManipulationType;
  original_confidence: number;
}

export interface RatingResponse {
  success: boolean;
  message: string;
  rating_id?: string;
}

 