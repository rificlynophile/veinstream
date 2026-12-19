import { home, Home } from "@/catalog";
import App from "./App";
import Redis from "ioredis";
export const dynamic = "force-dynamic";
let redis: Redis | undefined;
async function load(): Promise<Home> {
  if (!process.env.REDIS_URL) return home();
  redis ??= new Redis(process.env.REDIS_URL, {
    maxRetriesPerRequest: 1,
    connectTimeout: 1200,
  });
  const hit = await redis.get("home").catch(() => null);
  if (hit) return JSON.parse(hit);
  const data = await home();
  await redis.set("home", JSON.stringify(data), "EX", 120).catch(() => {});
  return data;
}
export default async function Page() {
  return <App home={await load()} />;
}
