import { Hono } from 'hono'
import { logger } from 'hono/logger'
import { vValidator } from '@hono/valibot-validator'
import * as t from './types'
import {drizzle} from "drizzle-orm/bun-sqlite"
import {Database} from "bun:sqlite"
import { eq,and,desc,sql } from 'drizzle-orm'
import * as s from "./schema"
import {sign,verify} from "hono/jwt"
import api from "./api"

const app = new Hono()
export const db = drizzle(new Database("./sqlite.db"))

//stub
const jwtSecret = "your_jwt_secret"

async function Account_Check(account_id: string, account_token: string) {
  // DBからアカウントを確認
  const account = await db.select().from(s.accounts).where(eq(s.accounts.accountId, account_id)).limit(1)
  if (!account || account.length === 0) {
    return "Account not found"
  }
  if (account[0].token !== account_token) {
    return "Invalid token"
  }
  if (account[0].banned === 1) {
    return "Account is banned"
  }
  return account[0]
}

const textEncoder = new TextEncoder()

async function SHA256(data: string):Promise<string> {
  const hashBuffer = await crypto.subtle.digest("SHA-256", textEncoder.encode(data))
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  return hashHex
}

async function SHA256WithSalt(data: string, salt: string): Promise<string> {
  const hashBuffer = await crypto.subtle.digest("SHA-256", textEncoder.encode(data + salt))
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  return hashHex
}

async function updateVoteAverageScore(contentId: number) {
  const contentVotes = await db.select().from(s.votes).where(eq(s.votes.contentId,contentId));

  if (contentVotes.length == 0) {
    return;
  }

  let total = 0;
  contentVotes.forEach((v) => (total += Number(v.score)));
  const averageScore = total / contentVotes.length;
  await db.update(s.contents).set({ voteAverageScore: averageScore }).where(eq(s.contents.id, contentId));
};

app.use(logger())

// ルートチェック
app.get('/', (c) => c.text('OK'))

// ------------------------------
// Support
// ------------------------------
app.get('/support', (c) => {
  const body: t.SupportResponse = {
    contents: true,
    accounts: true,
    ranking: true,
    options: { requireAccountEmail: false }
  }
  return c.json(body)
})

// ------------------------------
// Contents
// ------------------------------
app.get('/contents', (c) => {
  // 仮データ 1件
  const item: t.ContentItem = {
    id: 1,
    contentType: 4,
    title: 'よおこそ',
    publisher: 'system',
    date: new Date().toUTCString(),
    downloadCount: 0,
    voteAverageScore: 0,
  }
  const res: t.ContentsResponse = { contents: [item] }
  return c.json(res)
})

// (追加) ID 直接取得 - OpenAPI には未記載だが既存 Express 実装に合わせてスタブ
app.get('/contents/:id', (c) => {
  const id = Number(c.req.param('id'))
  return c.json({ contents: [ { id, contentType: 0, date: new Date().toUTCString() } ] })
})

app.get('/contents/:id/description', (c) => {
  const res: t.ContentDescriptionResponse = {
    description: 'このサーバーはすごいよ!!'
  }
  return c.json(res)
})

app.put('/contents/:id/downloaded', async (c) => {
  const res: t.ContentDownloadedResponse = { message: 'Success' }
  await db.update(s.contents).set({ downloadCount: sql`${s.contents.downloadCount} + 1` }).where(eq(s.contents.id, Number(c.req.param('id'))));
  return c.json(res)
})

// Vote list for a content
app.get('/contents/:id/vote', async (c) => {
  const hoi = await db.select().from(s.votes).where(eq(s.votes.id, Number(c.req.param('id')))) as t.Vote[]
  const res: t.VotesResponse = { votes: hoi }
  return c.json(res)
})

app.post('/contents/:id/vote', vValidator('json', t.PostVoteRequestSchema), async (c) => {
  const body = c.req.valid('json')
  const content = await db.select().from(s.contents).where(eq(s.contents.id, Number(c.req.param('id')))).limit(1)
  if (!content || content.length === 0) {
    return c.json({ message: 'Content not found' }, 404)
  }
  const existingVote = await db.select().from(s.votes).where(and(
    eq(s.votes.contentId, Number(c.req.param('id'))),
    eq(s.votes.userId, body.userId)
  )).limit(1)
  if (existingVote.length > 0) {
    return c.json({ message: 'You have already voted for this content' }, 400)
  }
  const today = new Date().toISOString().split("T")[0];
  await db.insert(s.votes).values({
    contentId: Number(c.req.param('id')),
    userId: body.userId,
    name: body.name,
    score: body.score,
    comment: body.comment,
    like: body.like||0,
    date: body.date
  })
  await updateVoteAverageScore(Number(c.req.param('id')));
  return c.json({ message: 'Success' })
})

app.put('/contents/:id/vote', vValidator('json', t.PutVoteRequestSchema), async (c) => {
  const body = c.req.valid('json')
  const content = await db.select().from(s.contents).where(eq(s.contents.id, Number(c.req.param('id')))).limit(1)
  if (!content || content.length === 0) {
    return c.json({ message: 'Content not found' }, 404)
  }
  const existingVote = await db.select().from(s.votes).where(and(
    eq(s.votes.contentId, Number(c.req.param('id'))),
    eq(s.votes.userId, body.userId)
  )).limit(1)
  if (existingVote.length === 0) {
    return c.json({ message: 'Vote not found' }, 404)
  }
  const today = new Date().toISOString().split("T")[0];
  await db.update(s.votes).set({
    name: body.name,
    score: body.score,
    comment: body.comment,
    like:0,
    date: body.date
  }).where(and(
    eq(s.votes.contentId, Number(c.req.param('id'))),
    eq(s.votes.userId, body.userId)
  ))
  await db.delete(s.likes).where(eq(s.likes.voteId, existingVote[0].id!));
  await updateVoteAverageScore(Number(c.req.param('id')));
  return c.json({ message: 'Success' })
})

// ------------------------------
// Likes
// ------------------------------
app.get('/likes/:userId', async (c) => {
  const likes = await db.select().from(s.likes).where(eq(s.likes.userId, c.req.param('userId')))
  const res: t.LikesResponse = { likes }
  return c.json(res)
})

app.put('/likes/:userId', vValidator('json', t.PutLikeRequestSchema), async (c) => {
  const body = c.req.valid('json')
  await db.insert(s.likes).values({ userId: c.req.param('userId'), voteId: body.voteId })
  return c.json({ message: 'Success' })
})

// ------------------------------
// Accounts
// ------------------------------
async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const hash = stored.slice(0, 64);
  const salt = stored.slice(64);
  const computedHash = await SHA256WithSalt(password, salt);
  return computedHash === hash;
}

app.post('/accounts', vValidator('json', t.CreateAccountRequestSchema), async (c) => {
  const body = c.req.valid('json')
  // 重複チェック
  const existing = await db.select().from(s.accounts).where(eq(s.accounts.accountId, body.accountId)).limit(1)
  if (existing.length > 0) {
    return c.json({ message: 'Account already exists' }, 409)
  }
  // パスワードハッシュ化
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const salt = Array.from(saltBytes, byte => byte.toString(16).padStart(2, '0')).join('');
  const hashedPassword = await SHA256WithSalt(body.password, salt);
  const storedPassword = hashedPassword + salt; // Store hash + salt
  const accountData = { ...body, password: storedPassword }
  await db.insert(s.accounts).values(accountData)
  return c.json({ message: 'Success' })
})

// ログイン部分も修正（参考）
app.post('/accounts/login', vValidator('json', t.LoginRequestSchema), async (c) => {
  const body = c.req.valid('json')
  const account = await db.select().from(s.accounts).where(eq(s.accounts.accountId, body.accountId)).limit(1)
  if (!account || !verifyPassword(body.password, account[0].password)) {
    return c.json({ message: 'Invalid credentials' }, 401)
  }
  const token = await sign({ accountId: account[0].accountId }, jwtSecret)
  const res: t.LoginResponse = {
    success: true,
    message: 'Success',
    account: { accountId: account[0].accountId!, token: token, name: account[0].name!, icon: account[0].icon! }
  }
  await db.update(s.accounts).set({ token: token }).where(eq(s.accounts.accountId, body.accountId))
  return c.json(res,201)
})

app.put('/accounts', vValidator('json', t.UpdateAccountRequestSchema), async (c) => {
  const body = c.req.valid('json')
  const accountCheck = await Account_Check(body.accountId, body.token)
  if (typeof accountCheck === "string") {
    return c.json({ message: accountCheck }, 401)
  }
  const updateData: any = {}
  if (body.password) {
    // パスワードをハッシュ化
    const saltBytes = crypto.getRandomValues(new Uint8Array(16));
    const salt = Array.from(saltBytes, byte => byte.toString(16).padStart(2, '0')).join('');
    const hashedPassword = await SHA256WithSalt(body.password, salt);
    updateData.password = hashedPassword + salt;
  }
  await db.update(s.accounts).set(updateData).where(eq(s.accounts.accountId, body.accountId))
  return c.json({ message: 'Success' }, 200)
})

app.post('/accounts/login', vValidator('json', t.LoginRequestSchema), async (c) => {
  const body = c.req.valid('json')
  const account = await db.select().from(s.accounts).where(eq(s.accounts.accountId, body.accountId)).limit(1)
  if (!account || account[0].password !== body.password) {
    return c.json({ message: 'Invalid credentials' }, 401)
  }
  if (account[0].banned === 1) {
    return c.json({ message: 'Account is banned' }, 403)
  }
  const token = await sign({ accountId: account[0].accountId }, jwtSecret)
  const res: t.LoginResponse = {
    success: true,
    message: 'Success',
    account: { accountId: account[0].accountId!, token:token, name: account[0].name!, icon: account[0].icon! }
  }
  return c.json(res)
})

app.post('/accounts/request-password-reset', vValidator('json', t.PasswordResetRequestSchema), async (c) => {
  // const body = c.req.valid('json')
  // return c.json({ message: 'Success' })
  return c.notFound()
})

// ------------------------------
// Ranking
// ------------------------------
app.get('/ranking', async (c) => {
  const chartHash = c.req.query('chartHash')
  const difficultyStr = c.req.query('difficulty')
  if (!chartHash || !difficultyStr) {
    return c.json({ message: 'Bad Request' }, 400)
  }
  const difficulty = parseInt(difficultyStr, 10)
  if (isNaN(difficulty)) {
    return c.json({ message: 'Invalid difficulty' }, 400)
  }
  console.log(await db.select().from(s.ranking))
  // DBからランキングを取得（スコア降順、上位200件）
  const rankings = await db.select().from(s.ranking).where(and(
    eq(s.ranking.chartHash, chartHash.trim()),
    eq(s.ranking.difficulty, difficulty)
  )).orderBy(desc(s.ranking.score)).limit(200)
  // RankingItemを作成
  const rankingItems: t.RankingItem[] = []
  for (const rank of rankings) {
    const account = await db.select({ name: s.accounts.name, icon: s.accounts.icon }).from(s.accounts).where(eq(s.accounts.accountId, rank.accountId!)).limit(1)
    const accountInfo = account.length > 0 ? { name: account[0].name!, icon: account[0].icon! } : null
    rankingItems.push({
      score: rank.score!,
      abCount: rank.abCount!,
      date: rank.date!,
      account: accountInfo
    })
  }

  const res: t.RankingResponse = { ranking: rankingItems }
  return c.json(res)
})

app.post('/ranking', vValidator('json', t.PostRankingRequestSchema), async (c) => {
  const body = c.req.valid('json')
  const accountCheck = await Account_Check(body.accountId, body.accountToken)
  if (typeof accountCheck === "string") {
    return c.json({ message: accountCheck }, 401)
  }
  // 今日の日付を "YYYY-MM-DD" 形式で取得
  const today = new Date().toISOString().split("T")[0];

  // 既存データを検索
  const existing = await db.select().from(s.ranking).where(and(
    eq(s.ranking.songTitle, body.songTitle),
    eq(s.ranking.difficulty, body.difficulty),
    eq(s.ranking.chartHash, body.chartHash),
    eq(s.ranking.accountId, body.accountId)
  )).limit(1);

  if (existing.length > 0) {
    let updated = false;

    // スコアが更新された場合のみ更新
    if (body.score > existing[0].score!) {
      await db.update(s.ranking).set({
        score: body.score,
        date: today
      }).where(and(
        eq(s.ranking.songTitle, body.songTitle),
        eq(s.ranking.difficulty, body.difficulty),
        eq(s.ranking.chartHash, body.chartHash),
        eq(s.ranking.accountId, body.accountId)
      ));
      updated = true;
    }

    // 満点を取った場合はABカウンター加算
    if (body.score === body.maxScore) {
      await db.update(s.ranking).set({
        abCount: existing[0].abCount! + 1,
        date: today
      }).where(and(
        eq(s.ranking.songTitle, body.songTitle),
        eq(s.ranking.difficulty, body.difficulty),
        eq(s.ranking.chartHash, body.chartHash),
        eq(s.ranking.accountId, body.accountId)
      ));
      updated = true;
    }

    // 更新があった場合のみ保存
    if (updated) {
      const res: t.PostRankingResponse = { message: 'Ranking updated successfully.', error: null };
      return c.json(res, 200);
    } else {
      const res: t.PostRankingResponse = { message: 'No ranking update needed.', error: null };
      return c.json(res, 200);
    }
  }

  // データが存在しない場合 → 新規登録
  await db.insert(s.ranking).values({
    songTitle: body.songTitle,
    difficulty: body.difficulty,
    chartHash: body.chartHash,
    accountId: body.accountId,
    score: body.score,
    abCount: body.score === body.maxScore ? 1 : 0,
    date: today
  });
  const res: t.PostRankingResponse = { message: 'Ranking created successfully.', error: null };
  return c.json(res, 201);
})

app.route('/api', api)

export default app
