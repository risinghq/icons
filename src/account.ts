import { writeFile } from "node:fs/promises";
import { digest } from "./auth";

const [name, file] = Bun.argv.slice(2);
if (!name || !/^[a-z0-9_-]{1,64}$/.test(name) || !file)
  throw new Error("Usage: bun src/account.ts username password-file");

// Only machine-generated, high-entropy passwords can use the token verifier.
const password = crypto.getRandomValues(new Uint8Array(24)).toBase64({ alphabet: "base64url" });
await writeFile(file, password + "\n", { mode: 0o600, flag: "wx" });
console.log(
  `INSERT OR REPLACE INTO accounts(username,verifier) VALUES ('${name}','${await digest(password)}');`,
);
