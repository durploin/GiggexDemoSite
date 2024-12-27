import { db } from "@db";
import { users } from "@db/schema";
import { scrypt, randomBytes } from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function createDemoUser() {
  const hashedPassword = await hashPassword("1234");
  
  await db.insert(users).values({
    username: "demo",
    password: hashedPassword,
  });
  
  console.log("Demo user created successfully");
}

createDemoUser().catch(console.error);
