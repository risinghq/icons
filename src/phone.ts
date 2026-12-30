import { artwork, type Layers } from "./layers";
import { renderIcon } from "./svg";

const dialog = document.querySelector<HTMLDialogElement>(".phone")!;
const scene = dialog.querySelector<HTMLElement>(".device")!;
const sample = dialog.querySelector<HTMLImageElement>(".installed-info img")!;
const backdrop = dialog.querySelector<HTMLInputElement>("input")!;
const vector = dialog.querySelector<HTMLAnchorElement>(".vector")!;
const json = dialog.querySelector<HTMLAnchorElement>(".layers")!;
const notice = dialog.querySelector("output")!;
const filter = dialog.querySelector("select")!;
const examples = dialog.querySelector<HTMLElement>(".examples")!;

function paint() {
  scene.style.setProperty("--backdrop", backdrop.value);
}
backdrop.oninput = paint;

function install(name: string, url: string, color: string, button?: HTMLButtonElement) {
  dialog.querySelector(".installed")!.setAttribute("href", url);
  sample.src = url;
  dialog.querySelector(".installed-name")!.textContent = button ? caption(name) : name;
  backdrop.value = color;
  paint();
  vector.href = url;
  vector.download = name + ".svg";
  json.hidden = !button;
  examples.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
  button?.setAttribute("aria-pressed", "true");
}

async function thumbnail(button: HTMLButtonElement, id: string, layers: Layers) {
  const drawing = artwork(layers);
  const source = renderIcon(id, () => drawing, 1024);
  const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(source);
  const image = button.querySelector("img")!;
  button.onclick = null;
  image.src = url;
  // Sample the tile interior. The first palette entry can be the sheet margin.
  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const context = canvas.getContext("2d")!;
  context.drawImage(image, 0, 0, 32, 32);
  const [r, g, b, a] = context.getImageData(15, 2, 1, 1).data;
  const color =
    layers.tile && a > 128
      ? "#" + [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")
      : "#5440cc";
  if (!layers.tile)
    image.style.background = layers.palette[0]?.toLowerCase() === "#ffffff" ? "#343442" : "#eeeeef";

  button.onclick = () => {
    install(id, url, color, button);
    json.href = "data:application/json," + encodeURIComponent(JSON.stringify(layers, null, 2));
    json.download = id + ".json";
    sample.style.background = image.style.background;
    dialog.querySelector(".paper")!.setAttribute("fill", image.style.background || "none");
  };
}

type Index = Record<string, Layers | string>;
const chunks = new Map<string, Promise<Record<string, Layers>>>();

async function load(button: HTMLButtonElement, entry: Layers | string) {
  const id = button.title;
  button.disabled = true;
  try {
    if (typeof entry !== "string") return await thumbnail(button, id, entry);
    if (!chunks.has(entry)) {
      chunks.set(
        entry,
        fetch(entry).then((response) => {
          if (response.status === 401)
            notice.textContent = "Session expired. Save your recipe and sign in again.";
          if (!response.ok) throw new Error("Cannot load drawings");
          return response.json();
        }),
      );
    }
    const data = await chunks.get(entry)!;
    await thumbnail(button, id, data[id]);
  } catch {
    if (typeof entry === "string") chunks.delete(entry);
    button.textContent = "Retry";
    button.onclick = () => {
      button.replaceChildren(new Image(), caption(id));
      void load(button, entry);
    };
  } finally {
    button.disabled = false;
  }
}

function caption(id: string) {
  return /^\d/.test(id) ? "R" + id : id.replace("app", "").replace("logo", "L");
}

function browse(library: Index) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        const button = target as HTMLButtonElement;
        void load(button, library[button.title]);
      }
    },
    { root: examples, rootMargin: "180px" },
  );

  function show() {
    observer.disconnect();
    examples.replaceChildren();
    examples.scrollTop = 0;
    for (const id of Object.keys(library)) {
      const group = /^\d/.test(id) ? "original" : id.startsWith("logo") ? "logo" : "app";
      if (filter.value && filter.value !== group) continue;

      const button = document.createElement("button");
      button.setAttribute("aria-pressed", "false");
      button.title = id;
      const image = new Image();
      image.alt = "";
      button.append(image, caption(id));
      examples.append(button);
      observer.observe(button);
    }
  }

  filter.onchange = show;
  show();
}

export function mobile(selected: () => { name: string; url: string; color: string }) {
  function current() {
    const { name, url, color } = selected();
    install(name, url, color);
    sample.style.background = "transparent";
    dialog.querySelector(".paper")!.setAttribute("fill", "none");
  }
  dialog.querySelector<HTMLButtonElement>(".current")!.onclick = current;
  dialog.querySelector<HTMLButtonElement>(".close-phone")!.onclick = () => dialog.close();
  document.querySelector<HTMLButtonElement>(".mobile")!.onclick = () => {
    current();
    dialog.showModal();
    if (!examples.childElementCount) {
      const library: Index = JSON.parse(document.querySelector("#library")!.textContent!);
      browse(library);
    }
  };
}
