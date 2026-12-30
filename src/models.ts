import {
  type Paint,
  tileOutline,
  ellipse,
  soften,
  fill,
  path,
  glow,
  group,
  linear,
  move,
  shadow,
  stroke,
  tile,
  clip,
} from "./drawing";
import { sparkle, sprite, softLight } from "./construction";
import { instant, graphite, sunset } from "./optics";

export function pixelFigure(rows: string[], unit: number, body: string, outline: string) {
  const silhouette = sprite(
    rows.map((row) => row.replaceAll("o", "#")),
    unit,
  );
  const face = sprite(
    rows.map((row) => row.replaceAll("#", ".").replaceAll("o", "#")),
    unit,
  );
  return group(fill(silhouette, outline), fill(face, body));
}

function spirit([top, bottom, blue, pink]: string[], scale: number, tilt: number, depth: number) {
  const body = ellipse(50, 50, 33.8, 34.2);
  const eyes = [-8.5, 8.5].map((x) => {
    const eye = ellipse(50 + x + 2.2, scale === 1 ? 36.7 : 37.8, 6.1, 8.35);
    return group(
      fill(eye, linear("#070015", "#210134")),
      stroke(eye, "#ffffffcc", { width: 0.54 }),
    );
  });
  const gloss = group(
    clip(
      group(
        fill(body, linear("#ffffff", "#f4dcff")),
        softLight([41, 48], [24, 29], "#9982ff"),
        softLight([78, 52], [31, 31], "#8ff5ff"),
        softLight([28, 59], [38, 25], pink),
        move(softLight([63, 61], [36, 21], blue), { pivot: [63, 61], angle: 17 }),
        fill(body, glow([0.5, 0.5], 0.5, [0, "#ffffff00"], [0.82, "#ffffff00"], [1, "#ffffff99"])),
      ),
      body,
    ),
    stroke(body, "#ffffffb0", { width: 0.65 }),
    move(group(...eyes), { angle: tilt }),
  );
  const ground =
    depth < 0
      ? group(
          fill(path("M22 0H78L100 75H0Z"), linear("#7725e833", "#48227900")),
          fill(ellipse(50, 86, 26, 3), "#270a4a"),
        )
      : group();
  return tile(
    group(
      ground,
      shadow(move(gloss, { scale, y: depth }), { blur: 4, dy: 5, opacity: 0.6 }),
      scale === 1 ? group() : stroke(tileOutline, "#5500b36e", { width: 2.5 }),
    ),
    { background: linear(top, bottom) },
  );
}

function squidTile(background: string, ink: string, offset: number) {
  const body = path(
    "M35 16.5H65V22.5H71.5V29H77.5V56.7H71.5V74H65.5V63H59V74H53V63H47V74H41V63H35V74H29V56.7H22.5V29H28.5V22.5H35Z",
  );
  const face = path("M35 22.5H65V29H71.5V56.7H28.5V29H35Z");
  const details = path(
    "M35.5 34H41.8V47H35.5ZM58.2 34H64.5V47H58.2ZM35 74H41V85H35ZM47 74H53V85H47ZM59 74H65V85H59Z",
  );
  return tile(
    move(group(fill(body, ink), fill(face, "#ffffff"), fill(details, ink)), {
      x: offset,
      y: offset / 3,
    }),
    { background },
  );
}

function gecko([top, bottom, body]: string[]) {
  const outline = path(
    "M62.5 10.8C58 22 34 21 22 29C3 41 5 64 25 72C32 75 39 76 48.5 80Q48 89 47 103H65L68 86L73 103H103V54L81 50C85 33 79 17 62.5 10.8Z",
  );
  const eye = ellipse(34.2, 55, 11.3);
  const freckles = [
    [64.5, 27.5, 3.5],
    [70.1, 35.1, 2.2],
    [60.3, 37.4, 3.1],
  ].map(([x, y, r]) => fill(ellipse(x, y, r), "#79c60988"));
  const head = group(
    fill(outline, body),
    clip(group(stroke(outline, "#529d00", { width: 9 }), ...freckles), outline),
  );
  return tile(
    group(
      move(fill(outline, "#00590099"), { y: 8 }),
      fill(outline, body),
      clip(
        group(
          soften(head, 4),
          ...freckles,
          fill(path("M37 78Q52 85 58 70Q49 76 47 100Z M69 87L67 77L78 103H73Z"), "#62b700"),
        ),
        outline,
      ),
      fill(eye, linear("#58ac02", "#8fe203")),
      fill(ellipse(34.2, 55.8, 8.1), linear("#131313", "#303030")),
      fill(ellipse(31.7, 53.1, 2.95), "#ffffff"),
      fill(ellipse(35.7, 58.2, 1.15), "#ffffff"),
    ),
    { background: linear(top, bottom) },
  );
}

export function strideMark(ink: Paint) {
  const sweep = path("M30 42.5H54.5C51 55 41 65 30 71");
  const drop = path("M58 58Q63 62 69 65C76 70 70 80 63 76Q53 70 58 58Z");
  return group(
    stroke(sweep, ink, { width: 11.8, cap: "round", join: "round" }),
    fill(drop, ink),
    fill(sparkle([68.8, 29.5], 11.2, 0.41), ink),
  );
}

const models = {
  stride: ([top, bottom, dark, light]: string[]) =>
    tile(
      group(
        strideMark(linear(light, dark)),
        stroke(tileOutline, linear("#ffffff50", "#ffffff12"), { width: 1.4 }),
      ),
      { background: linear(top, bottom) },
    ),
  gecko,
  sunset,
  graphite,
  instant: (colors: string[]) => instant(colors, false),
  insetNight: (colors: string[]) => move(instant(colors, true), { scale: 0.98, x: 2.6, y: 0 }),
  night: (colors: string[]) => instant(colors, true),
  squid: ([background, ink]: string[]) => squidTile(background, ink, 0),
  orangeSquid: ([background, ink]: string[]) => squidTile(background, ink, 3),
  space: ([background, ink]: string[]) =>
    tile(
      move(
        fill(
          sprite(
            [
              "..######..",
              ".########.",
              "##########",
              "##########",
              "##..##..##",
              "##.####.##",
              "##..##..##",
            ],
            6.25,
          ),
          ink,
        ),
        { x: 0.6, y: 11.5, scale: [1, 0.95] },
      ),
      { background },
    ),
  cloud: ([background, ink]: string[]) =>
    tile(
      move(
        pixelFigure(
          [
            "..#####..",
            ".##o#o##.",
            "##ooooo##",
            "#oo#o#oo#",
            "#ooooooo#",
            "#ooooooo#",
            "##ooooo##",
            ".##o#o##.",
            "..#####..",
          ],
          6.75,
          "#ffffff",
          ink,
        ),
        { x: 0.3, y: 0.35, scale: [1, 0.895] },
      ),
      { background },
    ),
  orb: (colors: string[]) => spirit(colors, 1, -10, 0),
  orbTile: (colors: string[]) => spirit(colors, 0.95, -10, 0),
  orbStage: (colors: string[]) => spirit(colors, 0.87, -9, -3),
};

export type Model = { model: "recipe"; tile: true; recipe: keyof typeof models; palette: string[] };
export function drawModel(data: Model, colors: readonly unknown[]) {
  if (
    !Object.hasOwn(models, data.recipe) ||
    colors.length !== paletteSizes.get(data.recipe) ||
    !colors.every((c) => typeof c === "string" && /^#[a-f0-9]{6}$/i.test(c))
  )
    throw new Error("Invalid design recipe");
  return models[data.recipe](colors as string[]);
}

const recipes = new Map<string, Model>();
const paletteSizes = new Map<Model["recipe"], number>();
function register(ids: string[], recipe: Model["recipe"], ...palette: string[]) {
  paletteSizes.set(recipe, palette.length);
  for (const id of ids) recipes.set(id, { model: "recipe", tile: true, recipe, palette });
}
register(["app11-1"], "gecko", "#05a901", "#0d7400", "#b3fa4f");
register(["app1-1", "3-5"], "sunset", "#fafafa", "#c4c3c0", "#ffad62", "#35557a");
register(["app1-2", "3-11"], "graphite", "#4f4f4f", "#191919", "#ff9c36");
register(["app1-3"], "instant", "#fafaff", "#bbbcc5", "#23232b");
register(["14-29"], "night", "#fafaff", "#bbbcc5", "#23232b");
register(["10-92"], "insetNight", "#fafaff", "#bbbcc5", "#23232b");
register(["app14-8"], "squid", "#b0ff21", "#242424");
register(["10-48"], "orangeSquid", "#fa6600", "#242424");
register(["10-67"], "stride", "#94db43", "#73c537", "#09080d", "#302d36");
register(["10-18"], "cloud", "#cb2af6", "#131313");
register(["10-19"], "space", "#ffffff", "#0018ed");
register(["app2-1"], "orb", "#1c0049", "#100525", "#3030ff", "#e831fa");
register(["app7-3"], "orbTile", "#320261", "#160526", "#5654fd", "#da62ff");
register(["9-8"], "orbStage", "#230450", "#100520", "#514dfd", "#d358ff");
export function recipeFor(id: string): Model | undefined {
  return recipes.get(id);
}
