import type { Icon } from "./drawing";
import { renderIcon } from "./svg";

const apps = new Bun.Glob("*/icon.ts").scanSync({ cwd: import.meta.dir + "/../apps" });
export const names = Array.from(apps, (path) => path.split("/")[0]).sort();

export async function loadIcon(name: string) {
  if (!names.includes(name)) throw new Error("Unknown icon " + name);
  const recipe: Icon = (await import(`../apps/${name}/icon.ts`)).default;
  return (px: number, ink?: string) => renderIcon(name, recipe, px, ink);
}
