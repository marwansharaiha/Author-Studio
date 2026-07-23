export interface BookConfig {
  title: string;
  genre: string;
  tone: string;
  targetAudience: string;
  customInstructions: string;
}

export interface KnowledgeDoc {
  id: number;
  title: string;
  content: string;
}

export interface Citation {
  id: string;
  marker: string;
  claimOrFact: string;
  sourceOrNote: string;
}

export interface LedgerEntry {
  id: string;
  timestamp: number;
  description: string;
  impact: string;
}

export interface Chapter {
  id: number;
  title: string;
  summary: string;
  content: string;
  citations?: Citation[];
}

export interface ChatPart {
  text: string;
}

export interface ChatMessage {
  role: 'user' | 'model';
  parts: ChatPart[];
}
