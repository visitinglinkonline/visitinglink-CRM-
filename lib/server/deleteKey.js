import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { database, APP_ID } from "./db.js";
import { verifyAdminPassword } from "./auth.js";
const key = { appId: APP_ID, key: "deletion-v1" };
export async function configure(user, op) {
  if (
    user.role !== "admin" ||
    typeof op.current !== "string" ||
    !(await verifyAdminPassword(op.current))
  )
    return false;
  if (
    typeof op.secret !== "string" ||
    op.secret.trim().length < 8 ||
    op.secret.length > 128 ||
    op.secret.trim() === op.current.trim()
  )
    return false;
  const salt = randomBytes(16).toString("hex");
  await (
    await database()
  ).auth.updateOne(
    key,
    {
      $set: {
        salt,
        digest: scryptSync(op.secret, salt, 32).toString("hex"),
        tries: 0,
      },
    },
    { upsert: true },
  );
  return true;
}
export async function approved(secret) {
  if (!secret || typeof secret !== "string" || secret.length > 128)
    return false;
  const { auth } = await database(),
    row = await auth.findOne(key);
  if (!row || (row.tries >= 5 && Date.now() - row.last < 300000)) return false;
  if (
    !timingSafeEqual(
      scryptSync(secret, row.salt, 32),
      Buffer.from(row.digest, "hex"),
    )
  ) {
    await auth.updateOne(key, {
      $inc: { tries: 1 },
      $set: { last: Date.now() },
    });
    return false;
  }
  await auth.updateOne(key, { $set: { tries: 0 } });
  return true;
}
