import { gallery } from "./gallery";
import { mobile } from "./phone";
import {
  families,
  design,
  directions,
  variations,
  limits,
  readStudy,
  type Study,
  type Family,
} from "./study";
import { renderIcon } from "./svg";
import { finishes } from "./finish";
import { ico } from "./ico";
import { inspect, raster } from "./detail";

const find = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const nav = find("nav");
const sheet = find(".sheet");
const hero = find<HTMLImageElement>("#hero");
const variant = find<HTMLSelectElement>("#variant");
const finish = find<HTMLSelectElement>("#finish");
const auto = find<HTMLInputElement>("#auto");
const sizes = [16, 20, 24, 32, 48, 64];
const collection = new Map<Family, Study[]>();
const previous = new Map<Family, { sheet: Study[]; position: number }[]>();
function historyFor(name: Family) {
  if (!previous.has(name)) previous.set(name, []);
  return previous.get(name)!;
}
let family: Family = "Lunario";
let index = 0;
let revision = 0;

function active() {
  return collection.get(family)![index];
}

function url(study: Study, size: number) {
  return (
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(renderIcon(family, design(study), size))
  );
}

function number(i: number) {
  return String(i + 1).padStart(2, "0");
}

function label(study: Study, i: number) {
  return number(i) + " · " + families[study.family][study.variant];
}

function showFamily(next: Family, position = 0, initial = false) {
  if (!initial && location.hash === "#gallery")
    history.replaceState(null, "", location.pathname + location.search);
  find("main").hidden = false;
  find(".gallery").hidden = true;
  family = next;
  find("#title").textContent = family;
  find("#back").hidden = !historyFor(family).length;
  sheet.scrollLeft = 0;
  for (const tab of nav.querySelectorAll("button"))
    tab.setAttribute("aria-pressed", String(tab.textContent === family));
  variant.replaceChildren(...families[family].map((name) => new Option(name)));
  sheet.replaceChildren(
    ...collection.get(family)!.map((study, i) => {
      const button = document.createElement("button");
      const image = new Image();
      image.src = url(study, 128);
      image.alt = "";
      const caption = document.createElement("span");
      caption.textContent = label(study, i);
      button.append(image, caption);
      button.onclick = () => select(i);
      return button;
    }),
  );
  select(position);
  if (position) sheet.children[position].scrollIntoView({ block: "nearest", inline: "nearest" });
}

function select(i: number) {
  index = i;
  const study = active();
  variant.selectedIndex = study.variant;
  finish.value = study.finish;
  auto.checked = study.optical;

  find(".colors").replaceChildren(
    ...study.colors.map((color, k) => {
      const input = document.createElement("input");
      input.type = "color";
      input.value = color;
      input.oninput = () => {
        study.colors[k] = input.value;
        update();
      };

      const label = document.createElement("label");
      label.append(input, ["Base", "Light", "Mark"][k]);
      if (
        k === 1 &&
        study.finish === "Ink" &&
        !["Dialogue", "Stack"].includes(families[family][study.variant])
      )
        label.hidden = true;
      return label;
    }),
  );

  const rows = Object.entries(limits).map(([key, [min, max]]) => {
    const field = key as keyof typeof limits;
    const row = document.createElement("label");
    const range = document.createElement("input");
    const value = document.createElement("output");
    range.type = "range";
    range.min = String(min);
    range.max = String(max);
    value.textContent = range.value = String(study[field]);
    range.oninput = () => {
      study[field] = range.valueAsNumber;
      value.textContent = range.value;
      update();
    };

    const names: Record<string, string> = {
      x: "Offset X",
      y: "Offset Y",
      radius: "Corners",
      angle: "Rotation",
      count: family === "Flower" ? "Petals" : family === "Mascots" ? "Points" : "Bars",
    };
    row.append(names[key] ?? key, range, value);
    const motif = families[family][study.variant];
    row.hidden =
      (key === "count" && family !== "Flower" && motif !== "Wave" && motif !== "Flash") ||
      (key === "weight" && motif === "Playback");
    return row;
  });
  find(".sliders").replaceChildren(...rows);
  update();
}

async function diagnostics(images: HTMLImageElement[], ink: string, id: number) {
  const report = find("#report");
  try {
    const [large, ...samples] = await Promise.all(
      [hero, ...images].map((image) => inspect(image, ink)),
    );
    if (id !== revision) return;
    const loss = sizes.filter(
      (_, i) => samples[i].islands < large.islands || samples[i].holes < large.holes,
    );
    report.textContent = !large.islands
      ? "Check mark contrast"
      : loss.length
        ? "Check lost detail at " + loss.join(", ") + " px"
        : "No lost gaps or shapes detected";
  } catch {
    if (id === revision) report.textContent = "Could not check details";
  }
}

function update() {
  const study = active();
  const name = label(study, index);
  find("#name").textContent = name;
  const button = sheet.children[index];
  sheet.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
  button.setAttribute("aria-pressed", "true");
  button.querySelector("img")!.src = url(study, 128);
  button.querySelector("span")!.textContent = name;

  hero.src = url(study, 140);
  const images = sizes.map((size) => {
    const image = new Image(size, size);
    image.src = url(study, size);
    image.alt = size + " px";
    return image;
  });
  find(".sizes").replaceChildren(
    ...images.map((image, i) => {
      const cell = document.createElement("div");
      cell.append(image, String(sizes[i]));
      return cell;
    }),
  );

  find(".tabs").replaceChildren(
    ...["Light", "Dark"].map((theme) => {
      const tab = document.createElement("div");
      tab.title = theme + " tab";
      tab.append(images[0].cloneNode(), family);
      return tab;
    }),
  );

  const file = family.toLowerCase() + "-" + number(index);
  const save = find<HTMLAnchorElement>("#save");
  save.href = url(study, 1024);
  save.download = file + ".svg";
  const recipe = find<HTMLAnchorElement>("#recipe");
  recipe.href = "data:application/json," + encodeURIComponent(JSON.stringify(study, null, 2));
  recipe.download = file + ".json";

  const id = ++revision;
  requestAnimationFrame(() => {
    if (revision === id) void diagnostics(images, study.colors[2], id);
  });
}

for (const name of Object.keys(families) as Family[]) {
  collection.set(name, directions(name));
  const button = document.createElement("button");
  button.textContent = name;
  button.onclick = () => showFamily(name);
  nav.append(button);
}
for (const name of finishes) finish.add(new Option(name));

variant.onchange = () => {
  active().variant = variant.selectedIndex;
  select(index);
};
finish.onchange = () => {
  active().finish = finishes[finish.selectedIndex];
  select(index);
};
auto.onchange = () => {
  active().optical = auto.checked;
  update();
};

find("#vary").onclick = () => {
  historyFor(family).push({ sheet: collection.get(family)!, position: index });
  collection.set(family, variations(active()));
  showFamily(family);
};
find("#back").onclick = () => {
  const parent = historyFor(family).pop()!;
  collection.set(family, parent.sheet);
  showFamily(family, parent.position);
};

find("#reset").onclick = () => {
  const parent = historyFor(family).at(-1);
  collection.get(family)![index] = (
    parent ? variations(parent.sheet[parent.position]) : directions(family)
  )[index];
  select(index);
};

async function saveFavicon() {
  const selected = Array.from(document.querySelectorAll<HTMLImageElement>(".sizes img"));
  const frames = new Map<number, Uint8Array>();
  for (const image of selected) {
    if (![16, 32, 48].includes(image.width)) continue;
    const canvas = await raster(image);
    const png = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject())),
    );
    frames.set(canvas.width, new Uint8Array(await png.arrayBuffer()));
  }

  const link = document.createElement("a");
  link.download = "favicon.ico";
  link.href = URL.createObjectURL(new Blob([ico(frames)], { type: "image/x-icon" }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

find("#favicon").onclick = () =>
  saveFavicon().catch(() => {
    find("#error").textContent = "Could not save the favicon.";
  });

const open = find<HTMLInputElement>("#open");
open.onchange = async () => {
  const file = open.files?.[0];
  if (!file) return;
  const error = find("#error");
  try {
    const study = readStudy(JSON.parse(await file.text()));
    collection.get(study.family)![index] = study;
    showFamily(study.family, index);
    error.textContent = "";
  } catch {
    error.textContent = "Choose a JSON recipe saved by this studio.";
  }
  open.value = "";
};
showFamily(family, 0, true);
gallery(location.hash === "#gallery", () => showFamily(family, index));

mobile(() => ({
  name: label(active(), index),
  url: url(active(), 1024),
  color: active().colors[0],
}));
