import { gunzipSync } from "node:zlib";
import { sheets } from "./library";
import { names, loadIcon } from "./catalog";

async function picture(name: string) {
  const draw = await loadIcon(name);
  return "data:image/svg+xml;base64," + Buffer.from(draw(1024)).toString("base64");
}

const result = await Bun.build({
  entrypoints: ["src/studio.ts"],
  target: "browser",
  format: "iife",
});
if (!result.success) throw new AggregateError(result.logs);
const script = await result.outputs[0].text();
const directory = "node_modules/@fontsource-variable/inter/";
const font = await Bun.file(directory + "files/inter-latin-wght-normal.woff2").arrayBuffer();
const license = await Bun.file(directory + "LICENSE").text();

const favicon =
  '<link rel="icon" href="data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="7" fill="#5741df"/><path fill="white" d="M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2"/></svg>',
  ) +
  '">';

async function page(name: string) {
  const css = (await Bun.file("src/" + name + ".css").text()).replace(
    "inter.woff2",
    "data:font/woff2;base64," + Buffer.from(font).toString("base64"),
  );
  const html = await Bun.file("src/" + name + ".html").text();
  return ("<!--" + license + "-->\n" + html)
    .replace("</head>", favicon + "</head>")
    .replace("/*styles*/", () => css);
}

const library: Record<string, unknown> = {};
for await (const sheet of sheets()) Object.assign(library, sheet);
const sorted = Object.entries(library).sort(
  ([a], [b]) =>
    Number(/^\d/.test(a)) - Number(/^\d/.test(b)) || a.localeCompare(b, "en", { numeric: true }),
);

const pairs: Record<string, string> = {};
for (const file of new Bun.Glob("proofs/*.json.gz").scanSync()) {
  Object.assign(pairs, JSON.parse(gunzipSync(await Bun.file(file).bytes()).toString()));
}
const previews: typeof sorted = sorted.map(([id]) => {
  if (!pairs[id]) throw new Error("Missing comparison for " + id);
  return [id, pairs[id]];
});
for (const name of names) previews.push([name, await picture(name)]);

const template = (await page("studio"))
  .replace("<!--gallery-->", await Bun.file("src/gallery.html").text())
  .replace("</style>", (await Bun.file("src/gallery.css").text()) + "</style>")
  .replace("<!--phone-->", await Bun.file("src/phone.html").text())
  .replace("</style>", (await Bun.file("src/phone.css").text()) + "</style>")
  .replace("/*client*/", () => script);

function data(entries: typeof sorted) {
  return JSON.stringify(Object.fromEntries(entries)).replaceAll("<", "\\u003c");
}

function withLibrary(entries: typeof sorted, images: typeof sorted) {
  return template
    .replace('id="library">', () => 'id="library">' + data(entries))
    .replace('id="previews">', () => 'id="previews">' + data(images));
}

await Bun.write("out/studio.html", withLibrary(sorted, previews));
const login = (await page("login"))
  .replace("left-icon", await picture("fold"))
  .replace("right-icon", await picture("sunrise"));

async function publish(entries: typeof sorted, folder: string) {
  const remote: typeof sorted = [];
  for (let i = 0; i < entries.length; i += 12) {
    const chunk = entries.slice(i, i + 12);
    const route = "/" + folder + "/" + i + ".json";
    await Bun.write("out/private" + route, JSON.stringify(Object.fromEntries(chunk)));
    for (const [id] of chunk) remote.push([id, route]);
  }
  return remote;
}

const studio = withLibrary(
  await publish(sorted, "drawings"),
  await publish(previews, "proofs"),
).replace(
  "</header>",
  '<form class="account" method="post" action="/logout"><button>Sign out</button></form></header>',
);
await Bun.write("out/login.html", login);
await Bun.write("out/pages.js", "export default " + JSON.stringify({ login, studio }));
console.log("Open out/studio.html");
