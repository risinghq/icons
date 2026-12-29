export {};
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
const css = (await Bun.file("src/studio.css").text()).replace(
  "inter.woff2",
  "data:font/woff2;base64," + Buffer.from(font).toString("base64"),
);

const page = await Bun.file("src/studio.html").text();
await Bun.write(
  "out/studio.html",
  ("<!--" + license + "-->\n" + page)
    .replace("/*styles*/", () => css)
    .replace("/*client*/", () => script),
);
console.log("Open out/studio.html");
