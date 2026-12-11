for (const button of document.querySelectorAll("[data-open]")) {
  button.addEventListener("click", () => document.getElementById(button.dataset.open).showModal());
}

const search = document.querySelector("#project-search");
const sort = document.querySelector("#project-sort");
const projectList = document.querySelector(".project-list");
const projects = [...projectList.children];
const projectCount = document.querySelector("#project-count");
function showProjects() {
  const terms = search.value.trim().toLowerCase().split(/\s+/);
  const alpha = (a, b) => a.dataset.name.localeCompare(b.dataset.name);
  const compare = {
    name: alpha,
    pushed: (a, b) => b.dataset.pushed.localeCompare(a.dataset.pushed) || alpha(a, b),
    featured: (a, b) => Number(b.dataset.featured) - Number(a.dataset.featured) || alpha(a, b),
  };
  let visible = 0;
  for (const row of projects.sort(compare[sort.value])) {
    const description = (row.dataset.name + " " + row.textContent).toLowerCase();
    row.hidden = !terms.every(term => description.includes(term));
    if (!row.hidden) visible++;
    projectList.append(row);
  }
  projectCount.textContent = `${visible} of ${projects.length} public repositories`;
}
search.addEventListener("input", showProjects);
sort.addEventListener("change", showProjects);
showProjects();

const gallery = document.querySelector("#inline-closet");
const canvasToggle = document.querySelector("[data-canvas-toggle]");
function setCanvasActive(active) {
  gallery.classList.toggle("engaged", active);
  gallery.tabIndex = active ? 0 : -1;
  canvasToggle.setAttribute("aria-pressed", String(active));
  canvasToggle.textContent = active ? "Release canvas" : "Explore canvas";
}
canvasToggle.onclick = () => setCanvasActive(!gallery.classList.contains("engaged"));
window.addEventListener("message", event => {
  if (event.source === gallery.contentWindow && event.origin === location.origin && event.data === "release-closet") {
    setCanvasActive(false);
    canvasToggle.focus();
  }
});
document.querySelector("[data-canvas-fullscreen]").onclick = async () => {
  try {
    await gallery.requestFullscreen();
    setCanvasActive(true);
  } catch {
    location.assign("closet/");
  }
};

const playlist = JSON.parse(document.querySelector("#site-playlist").textContent);
const nativeAudio = document.querySelector("#site-audio");
const record = document.querySelector("#site-record");
const sound = document.querySelector("#site-listening");
const play = document.querySelector("#player-play");
const mute = document.querySelector("#player-mute");
const volume = document.querySelector("#player-volume");
const title = document.querySelector("#player-title");
const official = document.querySelector("#site-record-link");
const playerFrame = document.querySelector("#site-record-embed");
const bar = document.querySelector(".player-bar");
let current = 0;
let volumeFade = 0;
function preference(key) {
  try { return localStorage.getItem("desk-" + key); } catch { return null; }
}
function store(key, value) {
  try { localStorage.setItem("desk-" + key, String(value)); } catch {}
}
volume.value = preference("volume") ?? ".08";
nativeAudio.volume = Number(volume.value);
nativeAudio.muted = preference("mute") === "true";
mute.setAttribute("aria-pressed", String(nativeAudio.muted));
record.replaceChildren(...playlist.map((track, i) => new Option(track.title + " / " + track.artist, i)));

function choose(index) {
  current = (index + playlist.length) % playlist.length;
  const track = playlist[current];
  const media = track.audio ? new URL("assets/" + track.audio, document.baseURI).href : null;
  if (media !== nativeAudio.getAttribute("src")) {
    nativeAudio.pause();
    if (media) nativeAudio.src = media;
    else nativeAudio.removeAttribute("src");
  }
  record.value = current;
  title.textContent = track.title;
  document.querySelector("#site-record-info").textContent = [track.artist, track.album].filter(Boolean).join(" · ");
  official.href = track.video ? "https://www.youtube.com/watch?v=" + track.video : (track.url || "#");
  official.hidden = !(track.video || track.url);
  playerFrame.replaceChildren();
  play.textContent = "▶";
  play.setAttribute("aria-label", "Play");
}

function startNative() {
  cancelAnimationFrame(volumeFade);
  const initial = Number(volume.value);
  nativeAudio.volume = 0;
  nativeAudio.play().then(() => {
    const start = performance.now();
    function fade(frame) {
      const fraction = Math.min(1, Math.max(0, (frame - start) / 580));
      nativeAudio.volume = initial * fraction;
      if (fraction < 1 && !nativeAudio.paused) volumeFade = requestAnimationFrame(fade);
    }
    volumeFade = requestAnimationFrame(fade);
  }).catch(() => { nativeAudio.volume = initial; });
}

function playSelection() {
  const track = playlist[current];
  if (track.audio) {
    if (nativeAudio.paused) startNative();
    else nativeAudio.pause();
  } else {
    if (!sound.open) sound.showModal();
    if (track.video && !playerFrame.firstChild) {
      const frame = document.createElement("iframe");
      frame.src = "https://www.youtube-nocookie.com/embed/" + track.video;
      frame.title = track.title + " official player";
      frame.allow = "encrypted-media; picture-in-picture; fullscreen";
      playerFrame.append(frame);
    }
  }
}
for (const button of document.querySelectorAll("[data-player-open]")) button.onclick = () => sound.showModal();
record.onchange = () => choose(Number(record.value));
play.onclick = playSelection;
document.querySelector("#player-next").onclick = () => choose(current + 1);
document.querySelector("#start-exploring").addEventListener("click", () => {
  if (current === 0 && nativeAudio.paused && !nativeAudio.muted) startNative();
}, {once:true});
volume.oninput = () => {
  cancelAnimationFrame(volumeFade);
  nativeAudio.volume = Number(volume.value);
  store("volume", volume.value);
};
mute.onclick = () => {
  nativeAudio.muted = !nativeAudio.muted;
  mute.setAttribute("aria-pressed", String(nativeAudio.muted));
  mute.setAttribute("aria-label", nativeAudio.muted ? "Unmute" : "Mute");
  store("mute", nativeAudio.muted);
};
for (const event of ["playing", "pause", "ended"]) nativeAudio.addEventListener(event, () => {
  const playing = !nativeAudio.paused && !nativeAudio.ended;
  bar.classList.toggle("playing", playing);
  play.textContent = playing ? "Ⅱ" : "▶";
  play.setAttribute("aria-label", playing ? "Pause" : "Play");
});
choose(0);
if (!nativeAudio.muted) startNative();
for (const dialog of document.querySelectorAll("dialog:not(.project-detail)")) {
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
      dialog.close();
    }
  });
}


const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
const canAnimate = () => !motionPreference.matches && typeof Element.prototype.animate === "function";
const panelEase = "cubic-bezier(.22,.72,.16,1)";

function playEntrance() {
  if (!canAnimate()) return;
  for (const [i, el] of [...document.querySelector(".intro").children].entries()) {
    el.animate([{ opacity: .15, transform: "translateY(18px)", filter: "blur(4px)" },
                { opacity: 1, transform: "none", filter: "none" }],
               { duration: 700, delay: i * 64, easing: panelEase, fill: "backwards" });
  }
  if (!("IntersectionObserver" in window)) return;
  const sections = document.querySelectorAll("#desk, #selected, #photography, #interests");
  const observer = new IntersectionObserver(items => {
    for (const item of items) {
      if (!item.isIntersecting) continue;
      observer.unobserve(item.target);
      if (!canAnimate()) continue;
      const [head, content] = item.target.children;
      head.animate([{ opacity: 0, transform: "translateY(20px)" }, { opacity: 1, transform: "none" }],
                   { duration: 510, easing: panelEase });
      content.animate([{ opacity: .6, clipPath: "inset(0 0 12% 0 round 9px)", transform: "translateY(18px)" },
                       { opacity: 1, clipPath: "inset(0 round 9px)", transform: "none" }],
                      { duration: 640, delay: 55, easing: panelEase, fill: "backwards" });
    }
  }, { rootMargin: "0px 0px -55px", threshold: .10 });
  for (const section of sections) observer.observe(section);
}
playEntrance();

function flipFrom(rect, final) {
  return {
    transformOrigin: "0 0",
    transform: "translate(" + (rect.x - final.x) + "px," + (rect.y - final.y) + "px) " +
      "scale(" + (rect.width / final.width) + "," + (rect.height / final.height) + ")"
  };
}

for (const card of document.querySelectorAll("[data-project-open]")) {
  const dialog = document.getElementById(card.dataset.projectOpen);
  const close = dialog.querySelector("form");
  let phase = "";
  const identity = { transformOrigin: "0 0", transform: "none" };

  async function animatePanel(opening, cardRect) {
    if (!canAnimate()) return;
    phase = opening ? "in" : "out";
    dialog.dataset.moving = phase;
    const inverse = flipFrom(cardRect, dialog.getBoundingClientRect());
    const animation = dialog.animate(opening ? [inverse, identity] : [identity, inverse],
      { duration: opening ? 460 : 390, easing: panelEase });
    try { await animation.finished; } catch {}
    delete dialog.dataset.moving;
    phase = "";
  }

  card.addEventListener("click", async () => {
    if (dialog.open) return;
    const start = card.getBoundingClientRect();
    const rail = card.parentElement;
    rail.dataset.returnScroll = rail.scrollLeft;
    dialog.showModal();
    dialog.scrollTop = 0;
    await animatePanel(true, start);
  });

  async function closeProject(event) {
    event.preventDefault();
    if (phase === "out" || !dialog.open) return;
    if (phase === "in") {
      for (const active of dialog.getAnimations()) active.finish();
      await Promise.resolve();
    }
    const rail = card.parentElement;
    rail.scrollLeft = Number(rail.dataset.returnScroll);
    if (!dialog.scrollTop) await animatePanel(false, card.getBoundingClientRect());
    else {
      dialog.scrollTop = 0;
      await animatePanel(false, card.getBoundingClientRect());
    }
    dialog.close();
    card.focus({preventScroll:true});
  }
  close.addEventListener("submit", closeProject);
  dialog.addEventListener("cancel", closeProject);
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) closeProject(event);
  });
}
