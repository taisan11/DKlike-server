//公式クライアントが使用しないエンドポイントを定義します。/apiからアクセスできます。
import * as fs from "./fs/local";
import { Hono } from "hono";
import {db} from "./index"

const app = new Hono();
const apiKey = Bun.env.API_KEY || "DKlike";
app.use("*", async (c, next) => {
  c.req.header("Authorization") === apiKey ? await next() : c.json({ error: "Unauthorized" }, 401);
})
app.get("/",(c)=>{
  return c.text("hello api!!")
});

// app.post("/create-user",(c)=>{})
//
app.post("/register-content", async (c) => {

})

export default app;
