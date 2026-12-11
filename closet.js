const canvas = document.querySelector(".canvas");
const world = document.querySelector(".world");
const viewer = document.querySelector(".viewer");
const listening = document.querySelector(".listening");
const layout = document.querySelector("#layout");
const series = document.querySelector("#series");
const gesture = document.querySelector("#gesture");
const data = JSON.parse(document.querySelector("#scene-data").textContent);
const cards = new Map([...world.children].map(link => [link.dataset.frame, link]));
const pointers = new Map();
const gridTiles = new Map();
const pitch = { x: 365, y: 318 };
const gridActive = () => layout.value === "grid";
const gridIndex = (column, row) => {
  const slot = column + row * (Math.floor(Math.sqrt(visible.length)) + 1);
  return ((slot % visible.length) + visible.length) % visible.length;
};
let visible = [];
let bounds = [0, 0, 1, 1];
let view = { x: 0, y: 0, scale: 1 };
let dragged = false;
let origin = null;
let moving = null;
let owner = false;
let layer = 0;
let index = 0;
const embedded = window.parent !== window && ["localhost", "127.0.0.1"].includes(location.hostname);
const inline = new URLSearchParams(location.search).get("presentation") === "inline";
document.body.classList.toggle("inline-closet", inline);
if (inline) window.addEventListener("keydown", event => {
  if (event.key === "Escape" && !viewer.open && !listening.open) {
    window.parent.postMessage("release-closet", location.origin);
  }
});

function render() {
  world.style.transform = `translate(${view.x}px,${view.y}px) scale(${view.scale})`;
  if (gridActive()) renderGrid();
}

function renderGrid() {
  if (!visible.length) return;
  const startX = Math.floor(-view.x / (pitch.x * view.scale)) - 1;
  const startY = Math.floor(-view.y / (pitch.y * view.scale)) - 1;
  const endX = Math.ceil((canvas.clientWidth - view.x) / (pitch.x * view.scale));
  const endY = Math.ceil((canvas.clientHeight - view.y) / (pitch.y * view.scale));
  const retained = new Set();
  for (let row = startY; row <= endY; row++) {
    for (let column = startX; column <= endX; column++) {
      const key = `${column},${row}`;
      retained.add(key);
      if (gridTiles.has(key)) continue;
      const photo = visible[gridIndex(column, row)];
      const tile = cards.get(photo.frame).cloneNode(true);
      tile.hidden = false;
      tile.tabIndex = -1;
      tile.classList.add("grid-print");
      tile.style.cssText = `left:${column * pitch.x}px;top:${row * pitch.y}px`;
      gridTiles.set(key, tile);
      world.append(tile);
    }
  }
  for (const [key, tile] of gridTiles) {
    if (retained.has(key)) continue;
    tile.remove();
    gridTiles.delete(key);
  }
}

function zoom(factor, x = canvas.clientWidth / 2, y = canvas.clientHeight / 2) {
  const scale = Math.min(3.4, Math.max(gridActive() ? .5 : .14, view.scale * factor));
  const ratio = scale / view.scale;
  view = { x: x - (x - view.x) * ratio, y: y - (y - view.y) * ratio, scale };
  render();
}

function fit() {
  if (gridActive()) {
    const scale = canvas.clientWidth < 650 ? .78 : 1.15;
    view = {
      scale,
      x: (canvas.clientWidth - (pitch.x - 15) * scale) / 2,
      y: (canvas.clientHeight - (pitch.y - 15) * scale) / 2,
    };
    render();
    return;
  }
  const [left, top, right, bottom] = bounds;
  const width = right - left;
  const height = bottom - top;
  const scale = Math.min(1.35, (canvas.clientWidth - 34) / width, (canvas.clientHeight - 142) / height);
  view = {
    x: (canvas.clientWidth - width * scale) / 2 - left * scale,
    y: 44 + (canvas.clientHeight - 133 - height * scale) / 2 - top * scale,
    scale,
  };
  render();
}

function collections() {
  return [...new Set(data.prints.map(photo => photo.series))];
}

function updateSeries() {
  const previous = series.value;
  series.replaceChildren(new Option("First look", "showcase"), new Option("All photographs", ""),
    ...collections().map(group => new Option(group, group)));
  series.value = [...series.options].some(option => option.value === previous) ? previous : "showcase";
}

function arrange(reset = true) {
  visible = data.prints.filter(photo => {
    if (series.value === "showcase") return !photo.frame.startsWith("field-") && !photo.frame.startsWith("stock-");
    return !series.value || photo.series === series.value;
  });
  const active = new Set(visible.map(photo => photo.frame));
  const groups = [...new Set(visible.map(photo => photo.series))];
  gesture.textContent = gridActive()
    ? "Drag to explore · Scroll or pinch to zoom · Enter opens the centred photo"
    : "Drag the background to explore · Move a print in Canvas · Scroll or pinch to zoom";
  for (const tile of gridTiles.values()) tile.remove();
  gridTiles.clear();
  const tracks = [0, 0, 0];
  bounds = [Infinity, Infinity, -Infinity, -Infinity];
  canvas.style.setProperty("--paper", data.theme);
  for (const photo of data.prints) {
    const card = cards.get(photo.frame);
    card.hidden = gridActive() || !active.has(photo.frame);
    if (card.hidden) continue;

    let { x, y, size, angle } = photo;
    if (layout.value === "masonry") {
      const column = tracks.indexOf(Math.min(...tracks));
      size = 300;
      x = column * 329;
      y = tracks[column];
      angle = 0;
      tracks[column] += size * photo.height / photo.width + 53;
    }
    if (layout.value === "stacks") {
      const column = groups.indexOf(photo.series);
      const row = tracks[column] ?? 0;
      tracks[column] = row + 1;
      size = 220;
      x = column * 330 + row * 15;
      y = row * 115;
      angle = row % 2 ? 4 : -3;
    }
    card.style.left = `${x}px`;
    card.style.top = `${y}px`;
    card.style.width = `${size}px`;
    card.style.setProperty("--angle", `${angle}deg`);
    bounds = [
      Math.min(bounds[0], x - 10),
      Math.min(bounds[1], y - 10),
      Math.max(bounds[2], x + size + 10),
      Math.max(bounds[3], y + size * photo.height / photo.width + 34),
    ];
  }
  if (reset) fit();
  else if (gridActive()) renderGrid();
}

function show(nextIndex) {
  index = (nextIndex + visible.length) % visible.length;
  const photo = visible[index];
  const link = cards.get(photo.frame);
  const img = viewer.querySelector("img");
  img.src = link.href;
  img.alt = photo.alt;
  viewer.querySelector("#print-title").textContent = [photo.title, photo.camera, `${index + 1} / ${visible.length}`].filter(Boolean).join(" · ");
  if (!viewer.open) viewer.showModal();
}

function point(event) {
  return { x: event.clientX, y: event.clientY };
}

function midpoint() {
  const [a, b] = pointers.values();
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
}

canvas.addEventListener("pointerdown", event => {
  if (event.button !== 0) return;
  if (!pointers.size) {
    dragged = false;
    origin = point(event);
    const card = event.target.closest(".print");
    moving = card && layout.value === "canvas" && !event.shiftKey
      ? { card, frame: card.dataset.frame, x: parseFloat(card.style.left), y: parseFloat(card.style.top) }
      : null;
  } else {
    moving = null;
  }
  pointers.set(event.pointerId, point(event));
});
canvas.addEventListener("dragstart", event => event.preventDefault());

canvas.addEventListener("pointermove", event => {
  const previous = pointers.get(event.pointerId);
  if (!previous) return;
  const current = point(event);
  const before = pointers.size === 2 ? midpoint() : null;
  pointers.set(event.pointerId, current);
  if (!dragged && !before && Math.hypot(current.x - origin.x, current.y - origin.y) < 5) return;
  dragged = true;
  if (!canvas.hasPointerCapture(event.pointerId)) canvas.setPointerCapture(event.pointerId);
  canvas.classList.add("dragging");
  if (before && before.distance > 0) {
    canvas.dataset.panning = "true";
    const now = midpoint();
    view.x += now.x - before.x;
    view.y += now.y - before.y;
    const rect = canvas.getBoundingClientRect();
    zoom(now.distance / before.distance, now.x - rect.left, now.y - rect.top);
  } else if (moving) {
    const x = moving.x + (current.x - origin.x) / view.scale;
    const y = moving.y + (current.y - origin.y) / view.scale;
    moving.card.style.left = `${x}px`;
    moving.card.style.top = `${y}px`;
    moving.card.style.zIndex = String(layer + 1);
  } else {
    const prior = canvas.dataset.panning ? previous : origin;
    canvas.dataset.panning = "true";
    view.x += current.x - prior.x;
    view.y += current.y - prior.y;
    render();
  }
});

for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  window.addEventListener(type, event => {
    pointers.delete(event.pointerId);
    if (!pointers.size) {
      canvas.classList.remove("dragging");
      delete canvas.dataset.panning;
      if (moving && dragged) {
        layer += 1;
        const x = Math.round(parseFloat(moving.card.style.left));
        const y = Math.round(parseFloat(moving.card.style.top));
        const photo = data.prints.find(photo => photo.frame === moving.frame);
        Object.assign(photo, {x, y});
        arrange(false);
        if (owner) parent.postMessage({type:"scene-move", frame:moving.frame, x, y}, location.origin);
      }
      moving = null;
    }
  });
}
canvas.addEventListener("click", event => {
  const card = event.target.closest(".print");
  if (!card || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  if (dragged && event.detail !== 0) return;
  if (owner && layout.value === "canvas") {
    parent.postMessage({type:"scene-select", frame:card.dataset.frame}, location.origin);
  } else {
    show(visible.findIndex(photo => photo.frame === card.dataset.frame));
  }
});
canvas.addEventListener("wheel", event => {
  event.preventDefault();
  const rect = canvas.getBoundingClientRect();
  zoom(Math.exp(-Math.max(-150, Math.min(150, event.deltaY)) * .002), event.clientX - rect.left, event.clientY - rect.top);
}, { passive: false });
canvas.addEventListener("keydown", event => {
  if (gridActive() && event.key === "Enter" && visible.length) {
    event.preventDefault();
    const column = Math.floor((canvas.clientWidth / 2 - view.x) / (pitch.x * view.scale));
    const row = Math.floor((canvas.clientHeight / 2 - view.y) / (pitch.y * view.scale));
    show(gridIndex(column, row));
  }
  const moves = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] };
  if (moves[event.key]) {
    event.preventDefault();
    view.x += moves[event.key][0];
    view.y += moves[event.key][1];
    render();
  }
  if (event.key === "+" || event.key === "=") zoom(1.22);
  if (event.key === "-") zoom(1 / 1.22);
  if (event.key === "0") fit();
});

document.querySelector("[data-zoom=in]").onclick = () => zoom(1.22);
document.querySelector("[data-zoom=out]").onclick = () => zoom(1 / 1.22);
document.querySelector("[data-reset]").onclick = fit;
layout.onchange = arrange;
series.onchange = arrange;
let lastSize = { width: canvas.clientWidth, height: canvas.clientHeight };
addEventListener("resize", () => {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  view.x += (width - lastSize.width) / 2;
  view.y += (height - lastSize.height) / 2;
  lastSize = { width, height };
  render();
});
viewer.querySelector(".previous").onclick = () => show(index - 1);
viewer.querySelector(".next").onclick = () => show(index + 1);
viewer.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft") show(index - 1);
  if (event.key === "ArrowRight") show(index + 1);
});
document.querySelector("[data-listening]").onclick = () => listening.showModal();
const playlist = JSON.parse(document.querySelector("#listening-data").textContent);
const recordPicker = listening.querySelector("#record");
const audio = listening.querySelector("audio");
const sourceLink = listening.querySelector("#record-source");
const frameBox = listening.querySelector("#record-preview");
const photoLink = listening.querySelector("#record-series");
const musicKey = "closet-listening";
let record = 0;
try { record = Number(sessionStorage.getItem(musicKey)) || 0; } catch {}
recordPicker.replaceChildren(...playlist.map((track, i) => new Option(track.title + " / " + track.artist, i)));

function pickRecord(next) {
  record = ((next % playlist.length) + playlist.length) % playlist.length;
  const track = playlist[record];
  recordPicker.value = String(record);
  try { sessionStorage.setItem(musicKey, String(record)); } catch {}
  listening.querySelector("#record-title").textContent = [track.artist, track.album].filter(Boolean).join(" · ");
  photoLink.hidden = !collections().includes(track.series);
  audio.hidden = !track.audio;
  if (!track.audio) audio.pause();
  frameBox.replaceChildren();
  const url = track.video ? `https://www.youtube.com/watch?v=${track.video}` : track.url;
  sourceLink.hidden = !url;
  sourceLink.href = url || "#";
  sourceLink.textContent = track.video ? "Watch on the artist’s channel ↗" : "Official release ↗";
  if (track.video) {
    const play = document.createElement("button");
    play.textContent = "Load official player";
    play.onclick = () => {
      const player = document.createElement("iframe");
      player.title = track.title + " · Official music video";
      player.allow = "encrypted-media; picture-in-picture; fullscreen";
      player.allowFullscreen = true;
      player.src = `https://www.youtube-nocookie.com/embed/${track.video}`;
      frameBox.replaceChildren(player);
    };
    frameBox.append(play);
  }
}
audio.addEventListener("playing", () => listening.classList.add("playing"));
for (const event of ["pause", "ended"]) audio.addEventListener(event, () => listening.classList.remove("playing"));
recordPicker.onchange = () => pickRecord(Number(recordPicker.value));
for (const button of listening.querySelectorAll("[data-record-step]")) {
  button.onclick = () => pickRecord(record + Number(button.dataset.recordStep));
}
photoLink.onclick = () => {
  series.value = playlist[record].series;
  arrange();
  listening.close();
};
pickRecord(record);
function openListening() {
  if (location.hash === "#listening" && !listening.open) listening.showModal();
}
addEventListener("hashchange", openListening);
listening.addEventListener("close", () => {
  if (location.hash === "#listening") history.replaceState(null, "", location.pathname + location.search);
});

if (embedded) {
  addEventListener("message", event => {
    if (event.origin !== location.origin || event.source !== window.parent || event.data?.type !== "scene-preview") return;
    const scene = event.data.scene;
    owner = true;
    canvas.dataset.owner = "true";
    data.theme = scene.theme;
    for (const photo of data.prints) {
      Object.assign(photo, scene.prints[photo.frame]);
      const entry = event.data.photos?.find(item => item[0] === photo.frame);
      if (entry) {
        [, photo.title, photo.alt] = entry;
        const card = cards.get(photo.frame);
        card.querySelector("img").alt = photo.alt;
        card.querySelector("span").textContent = photo.title;
      }
    }
    if (event.data.photos) {
      const byFrame = new Map(data.prints.map(photo => [photo.frame, photo]));
      const ordered = event.data.photos.map(([id]) => byFrame.get(id)).filter(Boolean);
      if (ordered.length === data.prints.length && ordered.some((photo, i) => photo !== data.prints[i])) {
        data.prints = ordered;
        for (const photo of ordered) {
          const card = cards.get(photo.frame);
          card.style.zIndex = "";
          world.append(card);
        }
      }
    }
    updateSeries();
    arrange(false);
  });
}

updateSeries();
arrange();
if (canvas.clientWidth < 650) zoom(1.85, canvas.clientWidth * .43, canvas.clientHeight * .47);
openListening();

