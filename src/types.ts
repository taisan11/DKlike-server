// OpenAPIスキーマに基づくTypeScript型定義

import * as v from 'valibot'

// ユーティリティタイプ (Utility Types)
export interface Vote {
    id: number;
    contentId: number;
    userId: string;
    name: string;
    score: number; // 1~5
    comment: string;
    like: number;
    date: string; // UTC時間
}

export interface Like {
    userId: string;
    voteId: number;
}

export interface SongInfo {
    difficulties: number[]; // Easy, Normal, Hard, Extra, Lunaticの順
    hasLua?: boolean;
}

export interface Account {
    accountId: string;
    password: string;
    token: string;
    name: string;
    icon: number;
}

export interface RankingItem {
    score: number;
    abCount: number;
    date: string; // YYYY-MM-DD形式
    account: {
        name: string;
        icon: number;
    } | null;
}

// 本体 (Main Types)
export interface ContentItem {
    id: number;
    contentType: 0 | 1 | 2 | 3 | 4; // 0: Songs, 1: NoteSkins, 2: SoundEffects, 3: GlobalLua, 4: Info
    title?: string;
    publisher?: string;
    date: string; // UTC時間
    downloadCount?: number;
    voteAverageScore?: number;
    songInfo?: SongInfo;
}

export interface ContentItemOnce {
    id: number;
    contentType: 0 | 1 | 2 | 3 | 4;
    title?: string;
    publisher?: string;
    description?: string;
    downloadUrl?: string;
    imageUrl?: string;
    date: string;
    downloadCount?: number;
    voteAverageScore?: number;
    songInfo?: SongInfo;
}

// レスポンスタイプ (Response Types)
export interface ContentsResponse {
    contents: ContentItem[];
}

export interface ContentDescriptionResponse {
    description?: string;
    downloadUrl?: string;
    imageUrl?: string;
}

export interface ContentDownloadedResponse {
    message: string;
}

export interface PostRankingResponse {
    message: string;
    error: string | null;
}

export interface SupportResponse {
    contents: boolean;
    accounts: boolean;
    ranking: boolean;
    options: {
        requireAccountEmail: boolean;
    };
}

export interface VotesResponse {
    votes: Vote[];
}

export interface LikesResponse {
    likes: Like[];
}

export interface LoginResponse {
    success: boolean;
    message: string;
    account: {
        accountId: string;
        token: string;
        name: string;
        icon: number;
    };
}

export interface RankingResponse {
    ranking: RankingItem[];
}

// Valibotスキーマ定義 (Request Body Validation)
export const PostVoteRequestSchema = v.object({
  id: v.optional(v.number()),
  contentId: v.number(),
  userId: v.string(),
  name: v.string(),
  score: v.pipe(v.number(), v.minValue(1), v.maxValue(5)),
  comment: v.string(),
  like: v.optional(v.number()),
  date: v.string()
})

export const PutVoteRequestSchema = PostVoteRequestSchema

export const PutLikeRequestSchema = v.object({
  voteId: v.number()
})

const accountId = v.pipe(v.string(), v.minLength(6), v.maxLength(20), v.regex(/^[!-~]+$/))
const password = v.pipe(v.string(), v.minLength(6), v.maxLength(20), v.regex(/^[!-~]+$/))

export const CreateAccountRequestSchema = v.object({
  email: v.optional(v.union([v.literal(''), v.pipe(v.string(), v.email())])),
  accountId,
  password
})

export const UpdateAccountRequestSchema = v.object({
  accountId,
  token: v.string(),
  name: v.optional(v.pipe(v.string(),v.maxLength(20))),
  icon: v.optional(v.number()),
  password: v.optional(password)
})

export const LoginRequestSchema = v.object({
  accountId,
  password: password
})

export const PasswordResetRequestSchema = v.object({
  email: v.pipe(v.string(), v.email())
})

export const PostRankingRequestSchema = v.object({
  songTitle: v.string(),
  difficulty: v.number(),
  chartHash: v.string(),
  accountId,
  accountToken: v.string(),
  score: v.number(),
  maxScore: v.number()
})

// Valibotから推論した型 (既存インターフェースと統合可能)
export type PostVoteRequest = v.InferInput<typeof PostVoteRequestSchema>
export type PutVoteRequest = v.InferInput<typeof PutVoteRequestSchema>
export type PutLikeRequest = v.InferInput<typeof PutLikeRequestSchema>
export type CreateAccountRequest = v.InferInput<typeof CreateAccountRequestSchema>
export type UpdateAccountRequest = v.InferInput<typeof UpdateAccountRequestSchema>
export type LoginRequest = v.InferInput<typeof LoginRequestSchema>
export type PasswordResetRequest = v.InferInput<typeof PasswordResetRequestSchema>
export type PostRankingRequest = v.InferInput<typeof PostRankingRequestSchema>
