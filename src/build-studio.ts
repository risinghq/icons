import { loadIcon } from "./catalog";

async function picture(name: string) {
  const draw = await loadIcon(name);
  return "data:image/svg+xml;base64," + Buffer.from(draw(128)).toString("base64");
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

const offline = (await page("studio")).replace("/*client*/", () => script);
await Bun.write("out/studio.html", offline);
const login = (await page("login"))
  .replace("left-icon", await picture("fold"))
  .replace("right-icon", await picture("sunrise"));
const studio = offline.replace(
  "</header>",
  '<form class="account" method="post" action="/logout"><button>Sign out</button></form></header>',
);
await Bun.write("out/login.html", login);
await Bun.write("out/pages.js", "export default " + JSON.stringify({ login, studio }));
console.log("Open out/studio.html");
