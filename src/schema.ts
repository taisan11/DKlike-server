import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core'

export const contents = sqliteTable('contents', {
    id: integer('id').primaryKey(),
    contentType: integer('content_type').notNull(),
    title: text('title'),
    publisher: text('publisher'),
    description: text('description'),
    downloadUrl: text('download_url'),
    imageUrl: text('image_url'),
    date: text('date').notNull(),
    downloadCount: integer('download_count'),
    voteAverageScore: integer('vote_average_score'),
    songInfo: text('song_info',{mode:"json"}).$type<{difficulties:Number,hasLua:Boolean}>(),
});

export const votes = sqliteTable('votes', {
    id: integer('id').primaryKey({autoIncrement:true}),
    contentId: integer('content_id').notNull(),
    userId: text('user_id').notNull(),
    name: text('name'),
    score: integer('score'),
    comment: text('comment'),
    like: integer('like'),
    date: text('date').notNull(),
});

export const likes = sqliteTable('likes', {
    userId: text('user_id').notNull(),
    voteId: integer('vote_id').notNull(),
});

export const accounts = sqliteTable('accounts', {
    accountId: text('account_id').primaryKey(),
    password: text('password').notNull(),
    token: text('token'),
    name: text('name'),
    icon: integer('icon'),
    banned: integer('banned').default(0),
});

export const ranking = sqliteTable('ranking', {
    songTitle: text('song_title').notNull(),
    difficulty: integer('difficulty').notNull(),
    chartHash: text('chart_hash').notNull(),
    accountId: text('account_id'),
    score: integer('score'),
    abCount: integer('ab_count'),
    date: text('date').notNull(),
});
