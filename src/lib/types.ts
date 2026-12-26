export type Mode = "bullets" | "tldr" | "actions" | "eli5" | "chat";
export type SourceKind = "text" | "file" | "link" | "youtube" | "audio";
export type OutputLanguage = "id" | "en" | "source";

export type Profile = {
  id: string;
  display_name: string;
  plan: "free" | "pro";
  output_language: OutputLanguage;
  created_at: string;
};

export type Folder = { id: string; user_id: string; name: string; created_at: string };

export type ChatSession = {
  id: string;
  user_id: string;
  folder_id: string | null;
  title: string;
  tags: string[];
  starred: boolean;
  created_at: string;
  updated_at: string;
};

export type SourceRow = {
  id: string;
  user_id: string;
  session_id: string | null;
  kind: SourceKind;
  name: string;
  url: string | null;
  mime: string | null;
  size_bytes: number | null;
  storage_path: string | null;
  truncated: boolean;
  content: string;
  char_count: number;
  excerpt: string;
  created_at: string;
};

/** Sumber tanpa isi lengkapnya, yang aman dikirim ke daftar dan feed. */
export type Source = Omit<SourceRow, "content" | "user_id">;
export const SOURCE_COLUMNS =
  "id,session_id,kind,name,url,mime,size_bytes,storage_path,truncated,char_count,excerpt,created_at" as const;

export type Message = {
  id: string;
  user_id: string;
  session_id: string;
  role: "user" | "assistant";
  mode: Mode;
  content: string;
  source_ids: string[];
  status: "done" | "stopped";
  created_at: string;
};

export type ActionItem = {
  id: string;
  user_id: string;
  session_id: string;
  message_id: string | null;
  content: string;
  done: boolean;
  position: number;
  created_at: string;
};

export type AdminAccount = Pick<Profile, "id" | "plan"> & { email: string; name: string; created_at: string; confirmed: boolean };

export type Quota = { plan: "free" | "pro"; used: number; limit: number | null; max_bytes: number };
export type QuotaResult = { allowed: boolean; used: number; limit: number | null };

type Table<Row, Required extends keyof Row, Generated extends keyof Row = never> = {
  Row: Row;
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required | Generated>>;
  Update: Partial<Omit<Row, Generated>>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, "id">;
      folders: Table<Folder, "name">;
      chat_sessions: Table<ChatSession, never>;
      sources: Table<SourceRow, "kind" | "name" | "content", "char_count" | "excerpt">;
      messages: Table<Message, "session_id" | "role" | "mode">;
      action_items: Table<ActionItem, "session_id" | "content">;
      summary_usage: Table<{ id: number; user_id: string; created_at: string }, "user_id">;
    };
    Views: Record<never, never>;
    Functions: {
      summary_quota: { Args: Record<never, never>; Returns: Quota | null };
      consume_summary_quota: { Args: Record<never, never>; Returns: QuotaResult };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};

/** Peristiwa yang dialirkan /api/generate, satu objek JSON per baris. */
export type StreamEvent =
  | { type: "start"; userMessage: Message; assistantId: string; newSources: Source[] }
  | { type: "delta"; text: string }
  | { type: "done"; message: Message; quota: QuotaResult | null }
  | { type: "title"; title: string }
  | { type: "error"; error: string; code?: string };
